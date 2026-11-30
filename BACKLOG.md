# Backlog – Pflichtberichtsagent Demo

Open items to resolve later. Sections are appended by the individual workstreams.

## Infra
- Azure: RG `rg-pflichtbericht-demo`, Foundry `aif-pflichtbericht-<suffix>` (Sweden Central, Data Zone), project `pflichtbericht`, deployments gpt-6.1-sol, gpt-6-luna, text-embedding-3-large. Tenant `<tenant-id>`, subscription `<subscription-id>` (see `.env.example`).
- Not yet provisioned (demo uses in-process substitutes): Azure AI Search (catalogue + law RAG; demo uses keyword search), Cosmos DB (demo: `app/.data/submissions.json`), Service Bus (demo: direct call), Container Apps hosting (demo runs locally), Foundry Agent Service agents (demo: Responses API + function tools in Next.js API routes).
- Local auth disabled on the Foundry resource → app uses `DefaultAzureCredential` (az login). For hosting: managed identity + role "Cognitive Services OpenAI User".

## Deliverables

- [ ] gpt-6.1-sol / gpt-6-luna sind in der Azure Retail Prices API (Abruf 26.11.2026) nicht gelistet – Kostenmodell nutzt Proxy gpt-5.6 sol/luna (Data Zone Standard, ShortContext). Vor produktiver Kalkulation mit dem Azure-Preisrechner verifizieren.
- [ ] Container Apps Consumption und Functions Flex: API liefert nur Free-Grant-Zeilen (0 €) – Functions-Preise als Annahme (USD-Liste umgerechnet), Container Apps mit Dedicated-Preisen gerechnet.
- [ ] Nutzen-Annahmen (Zeit je Einreichung 3 h → 1 h, Prüfzeit 30 → 15 min, Rückfragequote 25 % → 10 %, Stundensätze 50 €/65 €, Implementierung 0,4/2,5 Mio €) sind nicht validiert – im Pilot mit BMF messen.
- [x] Erledigt: demo-script.md auf echte Routen, Button-Labels, Demo-Reset und `?mock=1` aktualisiert.
- [x] Erledigt: Demo-Assets vorhanden (PDF unter app/public/samples, Donau-Seed WE-2026-000104, Sanktions-Mock).
- [ ] WiEReG-Frist für Änderungsmeldungen (§ 5 WiEReG) und EUDR-Anwendbarkeit für KMU-Importeure juristisch bestätigen, bevor sie in der Demo als Fakt genannt werden.
- [ ] AI-Act-Einstufung des Prüfagenten (ggf. Hochrisiko) ist offen – im Pilot klären.
- [ ] Stundensatz Statistik Austria/Eurostat und Vollkosten öffentlicher Dienst (BMKÖS) als Quelle konkretisieren.

## Data

- WiEReG wird durch BGBl. I 94/2026 aufgehoben; WiEReG 2027 gilt ab 10.07.2027. Die Demo nutzt weiter die aktuelle WiEReG-Rechtslage (§§ 2, 3, 5, 6). Vor dem Termin prüfen.
- Die Rechtsgrundlage der ZM ist Art. 21 Abs. 3 UStG (Binnenmarkt-Anhang), nicht § 21 UStG. Im Code entsprechend umgesetzt.
- EUDR (VO 2025/2650): Ab 30.12.2026 für große und mittlere Marktteilnehmer, ab 30.06.2027 für Klein- und Kleinstunternehmen. Die zuständige österreichische Behörde und das Durchführungsgesetz sind unsicher.
- CSDDD: Die Umsetzungsfrist 26.07.2028 ist eine Annahme; die Anwendung ab 26.07.2029 entspricht dem Briefing. CSRD-Schwellen (>1000 AN, >450 Mio. €) wie im Post-Omnibus-Briefing.
- Einkommensbericht § 11a GlBG: USP sagt „mindestens 150“. Implementiert ist >150 laut Briefing; das wäre ggf. auf ≥150 zu ändern.
- estMinutes sind Schätzungen. Die Kosten beruhen auf der Annahme 55 €/h.
- Die WiEReG-Frist 27.11.2026 (4 Wochen nach der Abtretung am 30.10.2026) passt nur zu einem Demo-Datum im November 2026.
- KöSt-Erklärung: Rechtsgrundlage als § 24 Abs. 3 KStG iVm BAO angegeben. Prüfen.
- Die Schwellen der Konjunkturerhebung und von Intrastat 2026 (Versendungen 1,2 Mio. € / Eingänge 5 Mio. €) bitte bei Statistik Austria verifizieren.
- Der Behördenname für die Verpackungs-Lizenzierung (BMLUK) ist eine Mock-Annahme.
- § 21 UStG: Wortlautänderungen ab 2027 sind nicht berücksichtigt.
- Kessler (Donau-Fall): Staatsangehörigkeit, Wohnsitz und der Sanktionstreffer sind fiktive Mock-Daten.
- Der Jahresabschluss-Prefill nimmt an, dass das Geschäftsjahr am Monatsende endet, und zielt auf GJ 2026 (Offenlegungsfrist 30.09.2027).
- Die Seed-Submissions sind noch nicht im Store (store.ts) verdrahtet; das erledigt der Store- bzw. UI-Agent.
- Unabhängiger, vorbestehender tsc-Fehler: src/app/layout.tsx(13,50) „Cannot find name 'LayoutProps'“ (generierte Next-Typen fehlen bis zum ersten `next build`/`next dev`).

## State portal
- Erledigt: Seed-Submissions in store.ts verdrahtet (Seeding, wenn .data/submissions.json fehlt; `rresetStore()` bzw. `POST /api/behoerde/reset` stellt sie wieder her).
resetStore() und POST /api/behoerde/reset stellen die Seeds wieder her).
- Das Unternehmensportal soll nach dem Einreichen POST /api/behoerde/review/{id} als Fire-and-forget aufrufen. Als Fallback stößt GET /api/behoerde/submissions offene, ungeprüfte Fälle nach etwa 4 s selbst an. POST /api/behoerde/demo-einreichung erzeugt die Alpenholz-Änderungsmeldung, falls der Chat-Flow live ausfällt.
- Eine KI-Vorprüfung dauert mit gpt-6.1-sol 17–26 s. Für die Demo die Shimmer-Phase einplanen oder `reasoning.effort` auf „low“ senken.
easoning.effort auf „low“ senken.
- [x] Erledigt (Integration): `screenPerson` liefert `matchScore` = Namensähnlichkeit × Geburtsdatumsfaktor (nahe = 0,92). Keßler/Kessler zeigt jetzt 92 %.
- [x] Erledigt (Integration): Technische Feldpfade (z. B. `eigentuemer[0].geburtsort`) werden in AiReviewPanel als „Eigentümer 1 › Geburtsort“ angezeigt. Besser wäre, im Prompt lesbare Namen zu verlangen.
- Die Beträge in den Vereinfachungsvorschlägen sind Modellrechnungen (Anteil × Belastung je Pflicht). Gecacht in .data/dereg-proposals.json; „Neu erstellen“ dauert etwa 60 s.
- Das Mengengerüst FILINGS_PER_YEAR (behoerde/_lib/dereg.ts) sind gerundete Demo-Annahmen und vor dem Termin zu plausibilisieren. Die Quellenangaben EcoAustria/BKA ohne genaue Titel/URLs sind zu ergänzen.
- „€ 114“ (Intl, exakt) und „198 Mio. €“ (kompakt) verwenden unterschiedliche Währungsstellungen; vereinheitlichen.
- Die Fallansicht der entschiedenen Rückfrage zeigt den ganzen Brief; ggf. einklappbar machen.
- Fehlende Funktionen: Mobile-/Tablet-Layout nicht optimiert (Desktop-Demo), keine Zuweisung an mehrere Sachbearbeiter, keine Wiedervorlage nach Ablauf der Rückfragefrist.
- Impeccable: Es gibt keine PRODUCT.md/DESIGN.md (/impeccable init nachholen). Skill-Update v4.3.1 verfügbar.

## Company app
- [ ] Vor jeder Demo `POST /api/behoerde/reset` ausführen (Seed-Stand). Sonst zeigt die Pflichtenliste alte Test-Einreichungen als „eingereicht“ an.
- [ ] Uploads liegen nur im Speicher bzw. unter `.data` → für die Produktion Azure Blob Storage und Document Intelligence (Layout/Key-Value) statt Responses-`input_file`.
- [ ] PDF-Extraktion mit unbekannten PDFs dauert etwa 30 s (gpt-6-luna `input_file`). Die Beispiel-PDF nutzt gecachte Fakten (etwa 16 s pro Turn); für Fremd-PDFs ist ein Fortschrittsindikator oder Streaming der Teilergebnisse sinnvoll.
- [ ] Die Bestätigung „Unterzeichnet als … · ID Austria“ ist ein Mock → echte ID-Austria- bzw. USP-Signatur anbinden.
- [ ] Responsive/mobile Layout: Der 3-Zonen-Arbeitsbereich ist für ≥ 1280 px optimiert (getestet bei 1440×900 und 1920×1080). Unter 1280 px gibt es noch kein Tablet- oder Mobile-Layout.
- [ ] Der Chatverlauf ist nicht persistent: Er liegt nur client-seitig und geht beim Neuladen verloren. Für die Demo ist das bewusst so; später sessionStorage oder Server.
- [ ] Nur das WiEReG-Formular ist voll gestaltet. Andere Pflichten (z. B. Jahresabschluss) werden nur generisch gerendert, „Vorbereiten“ ist für sie eingeschränkt.
- [ ] „Mit Agent beantworten“ bei einer Rückfrage: Nachreichen eines Dokuments als Ergänzung zur bestehenden Einreichung (statt einer neuen Einreichung) ist noch nicht modelliert.
- [x] Erledigt (Integration): Der Arbeitsbereich ist jetzt maximal 1680 px breit; auf 2xl-Screens werden die Spalten breiter (330/520 px).

## Integration / nächste Schritte
- [ ] Backup-Video aufnehmen (Checkliste in docs/demo-script.md). Der Next.js-Dev-Indicator ist ausgeblendet (`devIndicators: false`).
- [ ] Hosting auf Container Apps mit Managed Identity statt lokalem `az login`, damit die Demo nicht vom Laptop abhängt.
- [ ] Zielbild-Komponenten anbinden (siehe docs/architecture.md, Zielbild vs. Demo): Azure AI Search für Pflichtenkatalog und RIS-RAG, Cosmos DB statt JSON-Store, Service Bus zwischen Unternehmens- und Behördenseite, Foundry Agent Service.
- [ ] Produktions-Build (`next build`) ist noch nicht gelaufen; geprüft sind bisher nur dev, tsc und eslint.
- [ ] Optional: impeccable `init` (PRODUCT.md/DESIGN.md) und ein finaler Design-Audit.
- [ ] Rechtliche Checks aus „Data“ und „Deliverables“ erledigen (WiEReG 2027, EUDR-Behörde, Schwellenwerte).


## Prod-Richtung – Stand (pausiert)

### Demo (eingefroren, nicht anfassen)
- Git-Tag `demo-v1`, Worktree `demo-v1/` → **http://localhost:3001** (JSON-Store, BM25-Suche).
- Start: `cd demo-v1; $env:NODE_OPTIONS="--dns-result-order=ipv4first"; npx next dev -p 3001`
- ⚠️ Ohne `ipv4first` laufen Node-Calls zu Azure auf diesem Netz in Timeouts (IPv6 nicht geroutet) → Fallback auf Mock (~80 s).
- Vor jeder Vorführung: „Demo zurücksetzen“ bzw. `POST /api/behoerde/reset`.

### Prod-Entwicklung in `app/` (localhost:3000, gleicher Start-Befehl mit `-p 3000`)
Erledigt:
- [x] Azure AI Search `srch-pflichtbericht-<suffix>` (Basic, Entra-Auth, Semantic Ranker free); Rollen Search Index Data Contributor + Search Service Contributor für admin
- [x] Index `rechtswissen` angelegt: 29 Docs (13 RIS-Auszüge + 16 Pflichten), Vektoren text-embedding-3-large (3072), Analyzer de.microsoft
- [x] `src/lib/search.ts`: `SEARCH_BACKEND=aisearch` → hybride Suche (BM25 + Vektor + semantic), Fallback BM25. Lokal verifiziert (Chat „§ 5 WiEReG“ → Treffer „· AI Search“)
- [x] `/api/admin/reindex` (in prod mit Header `x-admin-token` = `ADMIN_TOKEN`), `/api/health` (zeigt aktive Backends)
- [x] Cosmos DB `cosmos-pflichtbericht-<suffix>` (serverless), DB `pflichtbericht`, Container `submissions` (/id); SQL-Datenrolle „Built-in Data Contributor“ für admin
- [x] `src/lib/store-cosmos.ts` + `store.ts`: `DATA_BACKEND=cosmos`, gleiche API wie JSON-Store
- [x] `output: "standalone"`, `Dockerfile` (node:22-alpine, npm aus registry.npmjs.org), `.dockerignore`
- [x] Image gebaut: `acrpflichtbericht<suffix>.azurecr.io/pflichtbericht:v1` (ACR-Run dt1, Succeeded)
- [x] tsc + eslint grün

Erkenntnisse:
- **Tenant-Policy (Modify) erzwingt `publicNetworkAccess=Disabled` auf Cosmos** → lokal nicht erreichbar; in `.env.local` ist `DATA_BACKEND=cosmos` deshalb auskommentiert. Lösung: Private Endpoint + VNet-integrierte ACA-Umgebung (siehe unten). Policy nicht umgehen.
- Lokales `next build` scheitert nur am Google-Fonts-Abruf auf diesem Netz; in ACR klappt es. Optional: Geist per `next/font/local` selbst hosten.
- `az acr build` Log-Streaming crasht unter Windows-cp1252 (Unicode „▲“) – Build läuft trotzdem; Status via `az acr task list-runs -r acrpflichtbericht<suffix> --top 1`. Besser: `$env:PYTHONIOENCODING="utf-8"` setzen oder `--no-logs`.

Offen (Netzwerk-Skript brach wegen DNS-Ausfall ab – Zustand jeweils prüfen, ggf. neu ausführen):
- [ ] Alte ACA-Umgebung `cae-pflichtbericht-<suffix>` (ohne VNet) gelöscht? → prüfen
- [ ] VNet `vnet-pflichtbericht` 10.40.0.0/16: `snet-aca` 10.40.0.0/23 (delegiert Microsoft.App/environments), `snet-pe` 10.40.2.0/24
- [ ] Private Endpoint `pe-cosmos-pflichtbericht` (group Sql) + Private DNS Zone `privatelink.documents.azure.com` + VNet-Link + DNS-Zone-Group
- [ ] ACA-Umgebung neu mit `--infrastructure-subnet-resource-id <snet-aca>` + Log Analytics `log-pflichtbericht-<suffix>`
- [ ] Container App `ca-pflichtbericht` (Image v1, Port 3000, external ingress, 0.5 vCPU/1 GiB, min 1 Replica, system-assigned MI, Registry via MI)
- [ ] Rollen für MI: AcrPull (ACR), Cognitive Services OpenAI User (Foundry), Search Index Data Reader (Search; Contributor falls Reindex aus ACA), Cosmos SQL-Rolle 00000000-0000-0000-0000-000000000002
- [ ] Env-Vars: `SEARCH_BACKEND=aisearch`, `AZURE_SEARCH_ENDPOINT=https://srch-pflichtbericht-<suffix>.search.windows.net`, `DATA_BACKEND=cosmos`, `COSMOS_ENDPOINT=https://cosmos-pflichtbericht-<suffix>.documents.azure.com:443/`, `AZURE_CLIENT_ID` nicht nötig (system MI), `ADMIN_TOKEN` als Secret, `APP_VERSION=v1`
- [ ] Prüfen: `/api/health` → data=cosmos, search=aisearch; `POST /api/behoerde/reset`; E2E (Chat → Formular → Senden → Behörden-Review → Entscheidung), auch `?mock=1`
- [ ] Hinweis: `.data/uploads` (PDF-Uploads) + `dereg-proposals.json` liegen im Container-Dateisystem (flüchtig) → später Blob Storage (ebenfalls Private Endpoint falls Policy)
- [ ] Optional: Service Bus statt fire-and-forget-Review, Foundry Agent Service, Easy Auth/Entra-Login
- [ ] Doku: `docs/architecture.md` (VNet/PE/ACA ergänzen), Kostenmodell (Search Basic ~70 €/Mon., Cosmos serverless, ACA, PE ~7 €/Mon.), `docs/demo-script.md` mit gehosteter URL
