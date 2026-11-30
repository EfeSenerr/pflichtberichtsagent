# Pflichtberichtsagent – Architektur / Architecture

> Farbcode: **Rot** = Unternehmensseite · **Navy** = Staat/Behörde · **Lila** = KI (Azure AI Foundry)

## Leitprinzipien

| Prinzip | Umsetzung |
|---|---|
| **Once-only** (Reformpartnerschaft) | Unternehmensprofil aus Firmenbuch, WiEReG-Register, Finanzamt, ÖGK – via API Management / dadeX; Firma ergänzt nur fehlende Felder |
| **Staatlich kuratierter Pflichtenkatalog** | Pflichten aus RIS (OGD API) + EUR-Lex extrahiert, von Ministeriums-Jurist:innen geprüft und freigegeben; KI antwortet nur auf Katalogbasis mit Rechtszitat |
| **Human-in-the-loop** (AI Act) | Prüfagent liefert Risikoscore + Befunde als *Empfehlung*; Entscheidung (Freigabe / Rückfrage / Ablehnung) immer durch Sachbearbeiter:in |
| **Souveränität** | Demo: Azure AI Foundry, Sweden Central, Data Zone Standard (EU), keyless Entra ID. Produktion Behördenseite: Betrieb im BRZ / souveränen Setting; Modell austauschbar gegen BRZ „LLM as a Service“ |
| **Ergänzen statt ersetzen** | Komplementär zu GovGPT (~20k Nutzer:innen, intern) und BRZ-LLM-Plattform – der Agent ist ein fachlicher Dienst für Unternehmen + Fachbehörden, kein neues Chat-Tool für die Verwaltung |

## Modelle

| Deployment | Rolle | Begründung |
|---|---|---|
| `gpt-6-luna` | Chat, Rückfragen, Formular-Prefill | schnell, günstig, hohe Interaktionsrate |
| `gpt-6.1-sol` | Anwendbarkeitsprüfung, Validierung, Prüfagent (Behörde), Katalog-Extraktion | Reasoning über Rechtsnormen, Begründung mit Zitat |
| `text-embedding-3-large` | Vektorsuche Katalog + Rechtstexte | Mehrsprachig, deutsch-tauglich |

---

## (A) Unternehmensseite – Company App

![Unternehmensseite](diagrams/A_unternehmensseite.png)

```mermaid
flowchart LR
  user(["👤 Unternehmen<br/>Geschäftsführung / Buchhaltung"]):::company

  subgraph ID["Identität"]
    idaut["ID Austria / USP<br/>(föderiert)"]:::state
    entra["Microsoft Entra ID<br/>External ID"]:::azure
  end

  subgraph APP["Unternehmens-App · Azure Container Apps"]
    ui["Next.js Web-App<br/>Chat · Pflichtenliste · Formular"]:::company
    api["API / Orchestrierung<br/>(BFF)"]:::company
  end

  subgraph AI["Azure AI Foundry · Sweden Central · Data Zone EU"]
    agent["Foundry Agent Service<br/>Pflichtberichtsagent"]:::ai
    luna["gpt-6-luna<br/>Chat · Prefill"]:::ai
    sol["gpt-6.1-sol<br/>Anwendbarkeit · Validierung"]:::ai
    safety["Content Safety"]:::ai
    docint["Document Intelligence /<br/>Content Understanding<br/>(Gesellschaftsvertrag-PDF)"]:::ai
  end

  subgraph DATA["Daten"]
    search[("Azure AI Search<br/>Pflichtenkatalog + RIS/EUR-Lex RAG")]:::azure
    cosmos[("Cosmos DB<br/>Profile · Entwürfe")]:::azure
    blob[("Blob Storage<br/>Uploads")]:::azure
  end

  subgraph GW["Integration · Once-only"]
    apim["API Management"]:::azure
    reg["Register: Firmenbuch · WiEReG ·<br/>Finanzamt · ÖGK (dadeX)"]:::state
    sb[["Service Bus<br/>Einreichungen → Behörde"]]:::azure
  end

  subgraph OPS["Sicherheit & Betrieb"]
    kv["Key Vault"]:::azure
    mon["Monitor / App Insights"]:::azure
    pur["Purview · Defender"]:::azure
  end

  user --> ui
  ui -. Login .-> entra
  entra -. Federation .-> idaut
  ui --> api --> agent
  agent --> luna
  agent --> sol
  agent --> safety
  agent -- Retrieval --> search
  api --> docint
  api --> blob
  api --> cosmos
  api --> apim --> reg
  api -- "An Behörde senden" --> sb

  classDef company fill:#fdecee,stroke:#c8102e,stroke-width:2px,color:#1a1a1a;
  classDef state fill:#e6edf5,stroke:#1f3a5f,stroke-width:2px,color:#1a1a1a;
  classDef ai fill:#efeafd,stroke:#6d4ad9,stroke-width:2px,color:#1a1a1a;
  classDef azure fill:#ffffff,stroke:#8a8a8a,stroke-width:1px,color:#1a1a1a;
```

**Ablauf Unternehmensseite**
1. Login über ID Austria / USP (föderiert in Entra ID External ID) → Firmenidentität (FN-Nummer) bekannt.
2. Profil wird aus Registern geladen (once-only) – Branche, Größe, Gesellschafter, Import/Export-Merkmale.
3. Agent (`gpt-6.1-sol`) gleicht Profil gegen den Pflichtenkatalog (AI Search, hybrid + semantic) ab → Liste anwendbarer Pflichten mit Rechtsgrundlage (RIS-Link) und Fristen. Beispiel Alpenholz: WiEReG-Meldung, UVA, Intrastat, EUDR-Sorgfaltserklärung (Holzimport u. a. aus Brasilien), Lohnzettel/ÖGK, Abfallbilanz.
4. Prefill (`gpt-6-luna`): Registerdaten + extrahierter Gesellschaftsvertrag (Document Intelligence) → Formular, nur fehlende Felder offen.
5. Validierung (`gpt-6.1-sol` + Regeln) → „An Behörde senden“ → Service Bus.

## (B) Behördenseite – State Review Workflow, Katalogpflege, Dashboard

![Behördenseite](diagrams/B_behoerdenseite.png)

```mermaid
flowchart LR
  sb[["Service Bus<br/>Einreichungen"]]:::azure

  subgraph SOV["Behördenseite · Betrieb im BRZ / souveräne Cloud"]
    direction LR
    subgraph WF["Prüf-Workflow"]
      orch["Durable Functions /<br/>Logic Apps<br/>Fall-Orchestrierung"]:::state
      review["Prüfagent<br/>gpt-6.1-sol<br/>(tauschbar: BRZ LLM as a Service)"]:::ai
      checks["Prüfungen<br/>Firmenbuch · WiEReG-Register ·<br/>Sanktionen/PEP · Vollständigkeit ·<br/>Rechtsgrundlage"]:::state
    end
    subgraph HITL["Human-in-the-loop (AI Act)"]
      queue["Sachbearbeitungs-Queue<br/>Risikoscore + Befunde"]:::state
      officer(["👤 Sachbearbeiter:in<br/>Freigabe · Rückfrage · Ablehnung"]):::state
    end
    subgraph CAT["Pflichtenkatalog-Pflege"]
      ris["RIS OGD API ·<br/>EUR-Lex"]:::state
      extract["Extraktionsagent<br/>gpt-6.1-sol"]:::ai
      lawyers(["👤 Ministeriums-Jurist:innen<br/>Review & Freigabe"]):::state
      search[("Azure AI Search<br/>Katalog-Index")]:::azure
    end
    subgraph DASH["Deregulierungs-Dashboard"]
      dash["Belastung € je Pflicht ·<br/>Doppelabfragen · Trends"]:::state
      fabric[("Cosmos DB Fälle →<br/>Analytics / Power BI")]:::azure
    end
  end

  apim["API Management"]:::azure
  reg["Register & Behörden-APIs<br/>(USP · dadeX)"]:::state
  status["Status an Unternehmen"]:::company
  sts(["Staatssekretariat<br/>Deregulierung"]):::state

  sb --> orch --> review
  review --> checks --> apim --> reg
  review --> queue --> officer
  officer -- Entscheidung --> orch --> status
  ris --> extract --> lawyers --> search
  orch --> fabric --> dash --> sts

  classDef company fill:#fdecee,stroke:#c8102e,stroke-width:2px,color:#1a1a1a;
  classDef state fill:#e6edf5,stroke:#1f3a5f,stroke-width:2px,color:#1a1a1a;
  classDef ai fill:#efeafd,stroke:#6d4ad9,stroke-width:2px,color:#1a1a1a;
  classDef azure fill:#ffffff,stroke:#8a8a8a,stroke-width:1px,color:#1a1a1a;
```

**Drei Bausteine**
- **Prüf-Workflow:** Durable Functions (oder Logic Apps) orchestriert je Einreichung: Prüfagent → Registerabgleich (Firmenbuch, WiEReG-Register), Sanktions-/PEP-Screening, Vollständigkeit, Rechtsgrundlage → Risikoscore + nachvollziehbare Befunde → Queue. Sachbearbeiter:in entscheidet; jede Entscheidung inkl. KI-Empfehlung wird protokolliert (Audit-Trail, Monitor/Purview).
- **Pflichtenkatalog-Pflege:** Änderungen in RIS/EUR-Lex werden erkannt, `gpt-6.1-sol` extrahiert Pflicht, Adressatenkreis, Frist, Datenfelder, Rechtsgrundlage; **Freigabe nur durch Jurist:innen** (2–4 FTE). Gleichzeitig Wissenssicherung angesichts der Pensionierungswelle (44 % der Bundesbediensteten in 13 Jahren, BKA).
- **Deregulierungs-Dashboard:** Belastung in € je Pflicht (Fälle × Zeit × Stundensatz), Doppelabfragen derselben Datenfelder über Pflichten/Behörden hinweg, Rückfragequoten → Input für die Deregulierungsagenda (113 Maßnahmen, davon 45 bis Aug 2026 umgesetzt) und den SEDA-Servicepoint (5.000+ Meldungen).

## (C) End-to-End-Sequenz der Demo

![Sequenz Demo](diagrams/C_sequenz_demo.png)

```mermaid
sequenceDiagram
  autonumber
  box rgb(253,236,238) Unternehmen
    actor M as Maria Steiner<br/>Alpenholz Möbel GmbH
    participant App as Unternehmens-App
  end
  box rgb(239,234,253) Azure AI Foundry
    participant AG as Pflichtberichtsagent<br/>(gpt-6-luna / gpt-6.1-sol)
  end
  box rgb(230,237,245) Staat
    participant KAT as Pflichtenkatalog<br/>(AI Search)
    participant REG as Register<br/>(Firmenbuch, WiEReG)
    participant WF as Prüf-Workflow
    participant PA as Prüfagent<br/>(gpt-6.1-sol)
    actor B as Mag. Lukas Berger<br/>BMF
  end

  M->>App: „Was müssen wir dem Staat melden?“
  App->>REG: Unternehmensprofil laden (once-only)
  App->>AG: Frage + Profil
  AG->>KAT: Pflichten suchen (RAG)
  AG-->>App: Anwendbare Pflichten + Rechtsgrundlage (RIS)
  M->>App: „Bitte WiEReG-Meldung vorbereiten“ + Gesellschaftsvertrag.pdf
  App->>AG: PDF-Extraktion + Registerdaten
  AG-->>App: Vorbefülltes Formular, nur fehlende Felder offen
  M->>App: Ergänzen, Validierung OK → „An Behörde senden“
  App->>WF: Einreichung (Service Bus)
  WF->>PA: Fall prüfen
  PA->>REG: Abgleich Firmenbuch / Register / Sanktionen-PEP
  PA-->>WF: Risikoscore + Befunde (Empfehlung)
  WF->>B: Fall in Queue
  Note over B: Mensch entscheidet (AI Act)<br/>KI empfiehlt nur
  B->>WF: Freigabe / Rückfrage / Ablehnung
  WF-->>App: Status an Unternehmen
  App-->>M: „Eingegangen – freigegeben“
```

---

## Demo vs. Produktion

| Baustein | Demo | Produktion (Zielbild) |
|---|---|---|
| Hosting | Next.js lokal bzw. Azure Container Apps (Consumption) | Container Apps (Dedicated, VNet, Private Endpoints); Behördenseite im BRZ |
| Modelle | Azure AI Foundry, `gpt-6-luna` / `gpt-6.1-sol`, Sweden Central, Data Zone Standard EU, keyless Entra ID | Foundry Agent Service; Behördenseite optional BRZ „LLM as a Service“ (Modell austauschbar) |
| Pflichtenkatalog-Suche | Keyword-Suche In-Process über JSON-Katalog + Rechtsauszüge | Azure AI Search (hybrid + semantic ranker), Index aus RIS OGD API + EUR-Lex |
| Katalogpflege | Statischer, händisch kuratierter Demo-Katalog | Extraktionsagent + Jurist:innen-Review-Workflow, Versionierung |
| Datenspeicher | JSON-File-Store | Cosmos DB (Profile, Entwürfe, Fälle), Blob Storage (Uploads) |
| Einreichung / Workflow | In-Process-Aufruf | Service Bus + Durable Functions / Logic Apps |
| Registerdaten | Mock-Daten (Firmenbuch, WiEReG, Finanzamt, ÖGK) | API Management → Register-APIs / USP / dadeX |
| Sanktions-/PEP-Screening | Mock-Liste (inkl. „Near-Match“ für Donau Handels GmbH) | EU-Sanktionslisten / kommerzieller Screening-Dienst über APIM |
| PDF-Extraktion | LLM-Extraktion bzw. vorbereitete Extraktion | Document Intelligence / Content Understanding |
| Login | Gemockter Login (Persona-Auswahl) | Entra ID External ID föderiert mit ID Austria / USP |
| Sicherheit & Betrieb | Basis-Logging | Key Vault, Monitor/App Insights, Purview, Defender for Cloud, Content Safety |
| Ausfallsicherheit | `DEMO_MOCK=1` – vordefinierte Antworten ohne Modellaufruf | Multi-Region / BRZ-Betriebskonzept, SLA |

## Sicherheit, Compliance, Betrieb (Produktion)

- **Identität:** keyless (Managed Identity) zu allen Azure-Diensten; Endnutzer über ID Austria / USP; Rollen für Firma, Steuerberatung (Vertretung), Sachbearbeitung, Jurist:innen.
- **Datenresidenz:** Data Zone Standard EU; Behördendaten im BRZ / souverän; keine Nutzung von Kundendaten für Modelltraining.
- **AI Act:** Prüfagent als Entscheidungs*unterstützung* mit menschlicher Aufsicht, Protokollierung, Erklärbarkeit (Befund + Rechtsgrundlage). Einstufung (ggf. Hochrisiko) im Pilot rechtlich klären.
- **Nachvollziehbarkeit:** Jede Antwort mit Katalog-ID + RIS-Zitat; Katalogversion wird mit Fall gespeichert.
- **Kosten:** siehe [Kostenmodell_Pflichtberichtsagent.xlsx](Kostenmodell_Pflichtberichtsagent.xlsx).

Diagramme neu rendern: `docs\diagrams\*.mmd` → `npx -y @mermaid-js/mermaid-cli -p puppeteer-config.json -i X.mmd -o X.svg -b white` (Edge als Browser, siehe `puppeteer-config.json`).
