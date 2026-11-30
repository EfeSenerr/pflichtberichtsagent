# Demo-Skript „Pflichtberichtsagent“ (8–10 Minuten)

> Botschaft in einem Satz: **„Der Staat weiß bereits, was er von Unternehmen braucht – der Pflichtberichtsagent sagt es ihnen, füllt es vor und gibt der Behörde eine geprüfte Akte zurück.“**

## Storyline (3 Akte)

| Akt | Dauer | Inhalt | Kernaussage |
|---|---|---|---|
| 0 · Hook | 0:45 | Problem in € | Bürokratie kostet Österreichs **Unternehmen** rund **20 Mrd € pro Jahr** (EcoAustria für BMEIA, Jul 2026); ~15.000 Melde-/Dokumentationspflichten des Bundes (NEOS unter Berufung auf BKA, Jun 2026) |
| 1 · Unternehmen | 4:00 | Maria Steiner, Alpenholz Möbel GmbH | Von „Was muss ich melden?“ zur geprüften Einreichung in Minuten – once-only |
| 2 · Behörde | 3:00 | Mag. Lukas Berger, BMF (Register der wirtschaftlichen Eigentümer) | KI prüft vor, **der Mensch entscheidet** |
| 3 · Deregulierung | 1:30 | Dashboard + Business Value | Jede Meldung wird zur Datenquelle für die Deregulierungsagenda |

## Personas

- **Maria Steiner**, Geschäftsführerin, **Alpenholz Möbel GmbH**, Graz – 85 Mitarbeitende, Massivholzmöbel, importiert Holz (u. a. aus Brasilien → EUDR), exportiert nach DE / IT / CH. Hat im Oktober Gesellschaftsanteile übertragen.
- **Mag. Lukas Berger**, Sachbearbeiter, BMF – Register der wirtschaftlichen Eigentümer (WiEReG).
- Kontrastfall: **Donau Handels GmbH** – Holding auf Zypern, Treuhandverhältnis, Sanktionslisten-Near-Match.

## Vorbereitung (T-30 min)

- [ ] `az login --tenant <tenant-id>` (Demo-Tenant), dann `cd app; npm run dev` und http://localhost:3000 öffnen.
- [ ] **Demo zurücksetzen**: Im Behördenportal oben rechts auf „Demo zurücksetzen“ klicken (oder `POST /api/behoerde/reset`). Danach liegen 6 Seed-Fälle im Eingangskorb, darunter **WE-2026-000104 Donau Handels GmbH** (nicht plausibel, Risiko ≈ 88).
- [ ] Zwei Browser-Tabs öffnen: **Tab 1** `/unternehmen` (Maria Steiner), **Tab 2** `/behoerde` (Eingangskorb). Zoom auf 100–110 %, Fenster 1920×1080.
- [ ] Fallback-Tab: **Tab 3** `/unternehmen?mock=1`. Das ist derselbe Klickpfad mit aufgezeichneten Antworten, ohne Modellaufruf. Alternativ im Chat-Header den Schalter „Live · gpt-6-luna“ auf „Demo-Wiedergabe“ umstellen.
- [ ] Die Beispiel-PDF ist eingebaut (Button „Beispiel: Gesellschaftsvertrag.pdf“). Kein Datei-Dialog nötig. Original: `app/public/samples/Gesellschaftsvertrag_Alpenholz_Moebel_GmbH.pdf`.
- [ ] Benachrichtigungen aus (Teams, Outlook, Windows „Nicht stören“).

**Antwortzeiten live:** Chat 5–13 s, PDF ≈ 16 s, KI-Vorprüfung der Behörde 17–26 s (gpt-6.1-sol). Für diese Pausen ist Talk Track vorgesehen.

---

## Ablauf mit Klickpfad, Prompts und Talk Track

### Akt 0 – Hook (0:00–0:45)

**Talk Track**
- „Österreichs Unternehmen tragen rund 20 Milliarden Euro Bürokratiekosten pro Jahr. Das sind Kosten der Firmen, nicht des Staates.“
- „Der Bund kennt rund 15.000 Melde- und Dokumentationspflichten.“
- „Heute zeigen wir, wie es sich anfühlt, wenn der Staat selbst sagt, was zu tun ist, und es vorbereitet.“

### Akt 1 – Unternehmensseite `/unternehmen` (0:45–4:45)

**Einstieg:** Landingpage → Karte „Unternehmen“. Links steht das Firmenprofil der Alpenholz Möbel GmbH. Jeder Wert trägt eine Quellen-Plakette (Firmenbuch, Finanzamt, ÖGK, Statistik Austria).
- Talk Track: „Login über ID Austria (gemockt). Maria tippt nichts ab, was der Staat schon weiß. Das ist once-only.“

**Schritt 1 – Vorschlags-Chip „Was muss ich dem Staat melden?“**
- Erwartung: Der Agent zeigt seine Schritte und listet die zutreffenden Pflichten mit RIS-Zitat-Chips (§ … ↗). Links füllt sich „Meine Pflichten“ mit Status, Frist und €/Jahr. CSRD und CSDDD stehen unter „trifft nicht zu“.
- ⭐ **Wow 1:** Die EUDR-Sorgfaltserklärung wird wegen des Holzimports erkannt, obwohl Maria ihn nie erwähnt hat. Lieferkettengesetz/CSDDD wird begründet ausgeschlossen.

**Schritt 2 – Chip „Was ist diesen Monat fällig?“**
- Erwartung: Die WiEReG-Änderungsmeldung mit **Frist 27.11.2026 · morgen** steht ganz oben (Anteilsabtretung am 30.10.2026, § 5 WiEReG).

**Schritt 3 – Chip „Bereite die Meldung der wirtschaftlichen Eigentümer vor“**
- Erwartung: Rechts erscheint das Formular „Meldung wirtschaftliche Eigentümer“, vorbefüllt aus Firmenbuch und WiEReG-Register. Die Felder leuchten kurz auf. Fehlende Angaben sind rot markiert („fehlt – ergänzen“). Der Agent fragt gezielt nach dem Rest.
- Talk Track: „Der Agent hat den offenen Firmenbuchantrag gesehen und deshalb eine Änderungsmeldung angelegt.“

**Schritt 4 – Button „Beispiel: Gesellschaftsvertrag.pdf“**
- Erwartung: „Lese Gesellschaftsvertrag.pdf – 3 Gesellschafter, Stichtag 30.10.2026“. 10 Felder werden übernommen und mit der Quelle „Gesellschaftsvertrag“ markiert. Neue Verteilung 35/30/35. Thomas Steiner (30 %) wird neu wirtschaftlicher Eigentümer. Weil er in München wohnt, wird die Reisepassnummer angegeben.
- ⭐ **Wow 2:** „Aus dem Notariatsakt wurden die Eigentümer extrahiert und gegen das Firmenbuch abgeglichen. Offen ist nur noch die E-Mail-Adresse.“

**Schritt 5 – E-Mail eintippen:**
```
maria.steiner@alpenholz.at
```
- Erwartung: Fortschritt **100 % vollständig**, Hinweis „Vollständig und plausibel – bereit zur Einreichung“.
- Talk Track: „Der Agent fragt **nur**, was fehlt. Das ist der Unterschied zu einem Formular.“

**Schritt 6 – „An Behörde senden“**
- Es öffnet sich ein Bestätigungsdialog mit Empfänger, Eigentümern, zwei Erklärungen und dem Hinweis auf § 15 WiEReG. Nach dem Bestätigen erscheint die Einreichungsnummer (WE-2026-0001xx) mit einer Status-Timeline.
- Talk Track: „Nichts wird ohne Marias Bestätigung eingereicht. Von der Frage bis zur Einreichung vergehen Minuten statt Stunden.“

### Akt 2 – Behördenportal `/behoerde` (4:45–7:45)

**Klick:** Tab 2 → **Eingangskorb**. Die neue Alpenholz-Einreichung erscheint live mit dem Badge „Neu“ und dem Shimmer „KI prüft…“. Nach etwa 20 s steht dort „Plausibel“ mit Risiko ≈ 8.
- Talk Track (während die Prüfung läuft): „Diese Komponente kann souverän im BRZ laufen, und das Modell ist austauschbar, etwa gegen BRZ-‚LLM as a Service‘. Wir ergänzen GovGPT und BRZ, wir ersetzen sie nicht.“

1. **Fall Alpenholz öffnen** → „KI-Vorprüfung“ rechts: nur Hinweise, jeweils mit Beleg (Firmenbuch-Antrag vom 04.11.2026, Frist gewahrt). Links steht der Vergleich „Gemeldet vs. Register“.
   - **Klick:** Entscheidung „Genehmigen“ → „Genehmigen …“ bestätigen.
2. **Fall WE-2026-000104 Donau Handels GmbH öffnen** → **Nicht plausibel, 88/100**. Kritisch sind die verschwiegene Treuhand laut Urkundensammlung und der Sanktionslisten-Treffer „Andreas Keßler“ (Ähnlichkeit 92 %, Geburtsdatum nahe). Dazu kommen Warnungen (abweichende Anschrift, falsche Registernummer der Zypern-Holding, Nominee Shareholder).
   - ⭐ **Wow 3:** Jeder Befund verweist auf eine Quelle (Register, Liste oder Paragraf). Ein Klick auf einen Befund springt zum betroffenen Feld.
   - Talk Track: „Die KI empfiehlt nur. Entscheiden muss der Mensch, so verlangen es AI Act und Rechtsstaat.“
   - **Klick:** „Rückfrage“ → „Rückfrage-Text vorschlagen“ (gpt-6-luna entwirft ein Schreiben) → Text prüfen → „Rückfrage …“ bestätigen.
3. **Tab 1 (Unternehmen) → „Meine Einreichungen“**: Alpenholz steht jetzt auf **Genehmigt**, die Pflicht ist erledigt. Der Kreis schließt sich.
   - Variante: Wird statt Alpenholz eine Rückfrage gezeigt, erscheint im Unternehmens-Tab ein Badge mit dem Text der Behörde und dem Button „Mit Agent beantworten“.

**Notfall:** Falls der Chat-Flow live ausfällt, legt `POST /api/behoerde/demo-einreichung` die Alpenholz-Einreichung direkt an.
### Akt 3 – Deregulierungs-Dashboard & Business Value (7:45–9:15)

**Klick:** Tab 2 → „Deregulierungs-Dashboard“.

- Belastung **in € je Pflicht** (Fälle × Zeit × Stundensatz), Top-Treiber, **Doppelabfragen** (z. B. Gesellschafterdaten in mehreren Pflichten gleichzeitig abgefragt).
- ⭐ **Wow 4:** „Dieselben Daten werden von mehreren Stellen abgefragt – das ist eine konkrete Streichliste für die Deregulierungsagenda.“
- Business Value (aus dem Kostenmodell, Annahmen editierbar):
  - KI-Kosten **≈ 0,24 € je Einreichung** (Firmen-Agent + Prüfagent; Listenpreise, Proxy für gpt-6.x).
  - Rollout (50.000 Firmen, 15 Pflichten): Azure **≈ 21 Tsd. € / Monat**; Entlastung der Firmen **≈ 97 Mio € / Jahr** bei Volllast, Staat **≈ 14 Mio € / Jahr** (Prüfzeit, weniger Rückfragen).
  - NPV Staat (5 J., 3 %) **≈ 40 Mio €**, Amortisation aus Staatssicht **< 1 Jahr**.
  - Grob indikativ: ~50 % Staatseinnahmenquote (Fiskalrat 2027: 50,8 % des BIP) → jeder Euro Entlastung, der zu Wertschöpfung wird, bringt dem Budget rund 50 Cent zurück – relevant bei einem Defizit 2026 von 4,1 % des BIP (BMF) bzw. 4,0 % (Fiskalrat).
- **Schluss-Satz:** „Weniger Bürokratie hält Gründerinnen und Gründer in Österreich – statt dass sie in Zypern gründen. Vorschlag: 3-Monats-Pilot mit BMF (WiEReG) und Firmenbuch.“

---

## Wow-Momente (Übersicht)

1. EUDR-Pflicht automatisch erkannt (Holzimport Brasilien) – mit Rechtsgrundlage.
2. PDF-Gesellschaftsvertrag → vorbefülltes WiEReG-Formular, nur fehlende Felder offen.
3. Prüfagent: verdächtiger Fall (Zypern-Holding, Treuhand, Sanktions-Near-Match) mit Befundliste und Quellen – Mensch entscheidet.
4. Dashboard: Belastung in € je Pflicht + Doppelabfragen als Deregulierungs-Input.

## Hinweise zu Zahlen

- Werte in **€**, nicht in Stunden. „~20 Mrd €“ – **nie „bis zu“**; immer „Kosten der Unternehmen“.
- Defizit-Zahlen immer **mit Quelle** (BMF 4,1 % / Fiskalrat 4,0 %).
- GovGPT / BRZ: **ergänzen, nicht ersetzen**.

## Fallback-Plan

| Problem | Reaktion |
|---|---|
| Modell langsam / Timeout | Talk Track weiter. Bei einem Fehler schaltet die App automatisch auf Mock („Fallback aktiv“). Sonst Tab 3 (`/unternehmen?mock=1`) mit identischem Klickpfad nutzen |
| Netzwerk / Tenant down | App lokal mit `DEMO_MOCK=1` starten (`$env:DEMO_MOCK="1"; npm run dev`) |
| UI-Fehler / App crasht | Aufgezeichnetes Video (lokal, nicht gestreamt) ab passendem Kapitel abspielen |
| Unerwartete KI-Antwort | Nicht diskutieren: „Genau deshalb entscheidet am Ende der Mensch“ → nächster Prompt |
| Zeitdruck | Prompt 2 und 5 auslassen; Akt 3 auf 3 Zahlen kürzen |

## Aufnahme-Checkliste (Backup-Video)

- [ ] Tool: **OBS Studio** (Display Capture) oder **Clipchamp** Bildschirmaufnahme.
- [ ] **1080p (1920×1080), 30 fps**, MP4; Systemsound aus, Mikrofon separat oder Voice-over später.
- [ ] Browser-Zoom **110 %**, Vollbild (F11), Lesezeichenleiste ausblenden, nur Demo-Tabs offen.
- [ ] Mauszeiger-Hervorhebung an; langsam klicken; Prompts per Copy-Paste (kein Tippfehler).
- [ ] Demo-Reset vor jeder Aufnahme; Live-Modus (nicht Mock) aufnehmen, Mock als zweite Variante.
- [ ] Keine echten personenbezogenen Daten, keine Tenant-IDs/Keys im Bild; Benachrichtigungen aus.
- [ ] Kapitelmarken: 0:00 Hook · 0:45 Unternehmen · 4:45 Behörde · 7:45 Dashboard.
- [ ] Datei lokal + OneDrive ablegen; Abspielen offline testen.
