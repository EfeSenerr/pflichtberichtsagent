# Pflichtberichtsagent – Business Value One-Pager

## Problem

- Bürokratie kostet Österreichs **Unternehmen** rund **20 Mrd € pro Jahr** (EcoAustria für BMEIA, Jul 2026) – ~7 % der Personalkapazität fließen in Administration.
- Rund **15.000** Melde- und Dokumentationspflichten auf Bundesebene (NEOS unter Berufung auf BKA, Jun 2026); Unternehmen wissen oft nicht, *welche* gelten – über **5.000 Meldungen** an den SEDA-Servicepoint belegen den Druck.
- Behörden prüfen unvollständige Einreichungen, stellen Rückfragen und verlieren Wissen: **44 %** der Bundesbediensteten gehen in den nächsten 13 Jahren in Pension (BKA).
- Budgetrahmen ist eng: Defizit 2026 **4,1 % des BIP (BMF)** bzw. **4,0 % (Fiskalrat)** – Entlastung muss messbar in € wirken.

## Lösung

Ein **KI-Agent, der staatlich kuratiertes Wissen nutzt**: Unternehmen fragen „Was muss ich dem Staat melden?“ – der Agent nennt die anwendbaren Pflichten mit Rechtsgrundlage (RIS / EUR-Lex), befüllt Meldungen aus Registern (Firmenbuch, WiEReG, Finanzamt, ÖGK – **once-only**, dadeX) und hochgeladenen Dokumenten vor, fragt nur Fehlendes nach und reicht validiert ein. Auf Behördenseite prüft ein **Prüfagent** Plausibilität, Register, Sanktionen/PEP und Vollständigkeit und liefert Risikoscore + Befunde – **die Entscheidung trifft der Mensch**. Ein **Deregulierungs-Dashboard** macht die Belastung je Pflicht in € sichtbar.
Technik: Azure AI Foundry (EU Data Zone), Behördenseite produktiv im BRZ; komplementär zu GovGPT und BRZ „LLM as a Service“. Details: [architecture.md](architecture.md).

## Nutzen für Unternehmen

- Klarheit: individuelle Pflichtenliste mit Fristen und Paragraf statt Recherche.
- Zeit & Geld: Einreichung in Minuten statt Stunden; weniger Steuerberatungs-/Anwaltskosten; weniger Rückfragen.
- Standortargument: niedrigere Compliance-Last hält Gründer:innen in Österreich – statt Gründung z. B. in Zypern.
- Modell-Wert bei Rollout (50.000 Firmen, 15 Pflichten, Volllast): **≈ 97 Mio € Entlastung pro Jahr** (≈ 0,5 % der 20 Mrd €).

## Nutzen für den Staat – direkte ROI-Hebel

| Hebel | Wirkung | Modell (Rollout, Volllast) |
|---|---|---|
| Prüfzeit je Fall | KI-Vorprüfung, Befundliste, Registerabgleich (30 → 15 min, Annahme) | ≈ 9,8 Mio € / Jahr |
| Weniger Rückfragen | Prefill + Validierung vor Einreichung (25 % → 10 %, Annahme) | ≈ 4,4 Mio € / Jahr |
| Katalog als Deregulierungsinstrument | Belastung € je Pflicht, Doppelabfragen → Streichliste für die Agenda (113 Maßnahmen, 45 bis Aug 2026 umgesetzt) | strategisch |
| Datenbasis für ~15.000 Pflichten | Strukturierter, versionierter Katalog statt verstreuter Normtexte | strategisch |
| Wissenssicherung | Rechts- und Prüfwissen im Katalog/Prüfagent statt in Köpfen – Antwort auf die Pensionierungswelle | strategisch |
| Fiskal-Brücke (grob indikativ) | ~50 % Staatseinnahmenquote (Fiskalrat 2027: 50,8 % des BIP) → ~0,5 € Budgetrückfluss je € BIP-wirksamer Entlastung | ≈ 186 Mio € über 5 J. (nicht im ROI) |

## Kosten (Zusammenfassung)

Quelle: [Kostenmodell_Pflichtberichtsagent.xlsx](Kostenmodell_Pflichtberichtsagent.xlsx) – Azure-Listenpreise (Retail Prices API, EUR, Sweden Central), alle Annahmen editierbar.

| | Pilot (1.000 Firmen, 3 Pflichten) | Rollout (50.000 Firmen, 15 Pflichten) |
|---|---|---|
| Azure pro Monat | ≈ 1,2 Tsd. € | ≈ 20,6 Tsd. € |
| KI-Kosten je Einreichung | ≈ 0,24 € | ≈ 0,24 € |
| Jurist:innen Katalogpflege | 2 FTE | 4 FTE |
| Implementierung (einmalig, Annahme) | 0,4 Mio € | 2,5 Mio € |
| NPV 5 J. @ 3 % – Staat | ≈ −1,5 Mio € (Lerninvestition) | **≈ +40 Mio €** |
| NPV 5 J. @ 3 % – gesamtwirtschaftlich | ≈ +1,1 Mio € | **≈ +371 Mio €** |
| Amortisation Staat | > 5 J. | **< 1 Jahr** |

*Azure ist nicht der Kostentreiber: Personal (Jurist:innen) und Implementierung dominieren. gpt-6.x-Preise sind als Proxy (gpt-5.6 Data Zone) angesetzt.*

## Risiken & Gegenmaßnahmen

| Risiko | Gegenmaßnahme |
|---|---|
| **AI Act** – Prüfagent ggf. Hochrisiko-System | KI empfiehlt nur; menschliche Entscheidung, Protokollierung, Erklärbarkeit (Befund + Quelle); Einstufung + Konformitätsbewertung im Pilot klären |
| **Datensouveränität** | Data Zone EU; Behördenseite im BRZ / souverän; Modell austauschbar (BRZ „LLM as a Service“) |
| **Haftung** für falsche Auskünfte | Menschliche Freigabe auf Behördenseite; Firma bestätigt Einreichung; Auskunft referenziert verbindlichen Katalog + Rechtsgrundlage |
| **Rechtliche Richtigkeit** | Nur juristisch geprüfter Katalog als Wissensbasis; Versionierung; Änderungsmonitoring RIS/EUR-Lex |
| **Akzeptanz Verwaltung** | Ergänzt GovGPT/BRZ, keine Parallelstruktur; Start mit einer Pflicht und einem Team |
| **Politische Wahrnehmung** | Neutrale Kommunikation; Wirkung in € und mit Quellen |

## Nächste Schritte – Pilot (3 Monate)

1. **Monat 1:** Scope mit BMF (Register der wirtschaftlichen Eigentümer, WiEReG) und Firmenbuch; 3 Pflichten auswählen; Datenzugänge (APIM, Testdaten); AI-Act-Ersteinschätzung; Betriebsmodell mit BRZ.
2. **Monat 2:** Katalog für 3 Pflichten mit Jurist:innen; Prüfagent auf historischen (pseudonymisierten) Fällen evaluieren; Baseline messen (Prüfminuten, Rückfragequote).
3. **Monat 3:** Pilot mit ~1.000 Firmen (über WKO/Steuerberatung), Messung gegen Baseline, Go/No-Go für Rollout und Dashboard-Integration in die Deregulierungsagenda.
