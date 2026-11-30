"""Generator für docs/Kostenmodell_Pflichtberichtsagent.xlsx.

Ausführen (aus dem Ordner docs/scripts):
  uv run --no-project --with openpyxl python build_cost_model.py

Alle Ergebnisse sind Excel-Formeln, die auf das Blatt "Annahmen" verweisen.
Preise: Azure Retail Prices API (EUR, swedencentral), Abruf 26.11.2026.
"""
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

OUT = Path(__file__).resolve().parent.parent / "Kostenmodell_Pflichtberichtsagent.xlsx"

NAVY, RED, PURPLE = "1F3A5F", "C8102E", "6D4AD9"
F_HEAD = PatternFill("solid", fgColor=NAVY)
F_SEC = PatternFill("solid", fgColor="E6EDF5")
F_KPI = PatternFill("solid", fgColor="FDECEE")
F_INPUT = PatternFill("solid", fgColor="FFFBE6")
WHITE_B = Font(bold=True, color="FFFFFF")
BOLD = Font(bold=True)
BLUE = Font(color="0000FF")
GREY = Font(color="808080", italic=True)
THIN = Side(style="thin", color="D0D0D0")
BOX = Border(top=THIN, bottom=THIN, left=THIN, right=THIN)

EUR = '#,##0 "€";[Red]-#,##0 "€"'
EUR2 = '#,##0.00 "€";[Red]-#,##0.00 "€"'
EUR4 = '#,##0.0000 "€"'
NUM = "#,##0"
NUM1 = "#,##0.0"
NUM2 = "#,##0.00"
PCT = "0.0%"

API = "Azure Retail Prices API, EUR, swedencentral (26.11.2026)"
PROXY = ("ANNAHME: gpt-6.x nicht in Retail API gelistet – Proxy = {} (API, Data Zone Standard, "
         "ShortContext); vor Angebot mit Preisrechner verifizieren")

SCEN = ["Demo", "Pilot", "Rollout"]
SC = {"Demo": "B", "Pilot": "C", "Rollout": "D"}

wb = Workbook()
ws = wb.active
ws.title = "Annahmen"
P = {}  # key -> row in Annahmen


def header(sheet, row, labels, widths=None):
    for i, lab in enumerate(labels, start=1):
        c = sheet.cell(row=row, column=i, value=lab)
        c.fill, c.font, c.border = F_HEAD, WHITE_B, BOX
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    if widths:
        for i, w in enumerate(widths, start=1):
            sheet.column_dimensions[get_column_letter(i)].width = w


def section(sheet, row, text, ncols):
    for col in range(1, ncols + 1):
        sheet.cell(row=row, column=col).fill = F_SEC
    sheet.cell(row=row, column=1, value=text).font = Font(bold=True, color=NAVY)


# ---------------------------------------------------------------- Annahmen
ws["A1"] = "Pflichtberichtsagent – Annahmen (blaue Schrift = editierbare Eingabe)"
ws["A1"].font = Font(bold=True, size=14, color=NAVY)
ws["A2"] = ("Globale Werte werden in Spalte B erfasst und nach Pilot/Rollout übernommen. "
            "Alle Kosten netto in EUR, Listenpreise ohne Rabatte/MACC.")
ws["A2"].font = GREY
header(ws, 4, ["Parameter", "Demo", "Pilot", "Rollout", "Einheit", "Quelle / Hinweis"],
       [52, 14, 14, 14, 16, 90])
r = 5


def sec(text):
    global r
    section(ws, r, text, 6)
    r += 1


def par(key, label, vals, unit, src, fmt=NUM):
    """vals: scalar (global) or 3-tuple (Demo, Pilot, Rollout)."""
    global r
    ws.cell(row=r, column=1, value=label)
    if isinstance(vals, (list, tuple)):
        for i, v in enumerate(vals):
            c = ws.cell(row=r, column=2 + i, value=v)
            c.font, c.fill = BLUE, F_INPUT
    else:
        c = ws.cell(row=r, column=2, value=vals)
        c.font, c.fill = BLUE, F_INPUT
        for col in (3, 4):
            ws.cell(row=r, column=col, value=f"=$B{r}").font = Font(color="606060")
    for col in (2, 3, 4):
        ws.cell(row=r, column=col).number_format = fmt
        ws.cell(row=r, column=col).border = BOX
    ws.cell(row=r, column=5, value=unit)
    ws.cell(row=r, column=6, value=src).alignment = Alignment(wrap_text=False)
    P[key] = r
    r += 1


sec("1 · Mengengerüst je Szenario")
par("firms", "Teilnehmende Unternehmen", (5, 1000, 50000), "Firmen",
    "Vorgabe: Pilot 1.000 Firmen / 3 Pflichten, Rollout 50.000 Firmen / 15 Pflichten; Demo = Probebetrieb")
par("duties_cat", "Digitalisierte Pflichten im Katalog", (3, 3, 15), "Pflichten",
    "Vorgabe; Gesamtbestand ~15.000 Bundes-Melde-/Dokumentationspflichten (NEOS unter Berufung auf BKA, Jun 2026)")
par("duties_app", "Ø anwendbare (digitalisierte) Pflichten je Firma", (2, 2, 8), "Pflichten",
    "ANNAHME: Anteil der Katalogpflichten, die eine typische Firma trifft")
par("freq", "Ø Einreichungen je Pflicht und Jahr", (24, 1, 1.5), "pro Jahr",
    "ANNAHME (Demo: Probedurchläufe); z. B. WiEReG jährliche Bestätigung + Änderungsmeldungen", NUM1)
par("sessions", "Auskunftssitzungen je Firma und Jahr (ohne Einreichung)", (120, 4, 4), "pro Jahr",
    "ANNAHME: 'Was muss ich melden?'-Dialoge, Fristen-Abfragen")
par("prod", "Produktivkomponenten aktiv (1 = ja, 0 = Demo-In-Process)", (0, 1, 1), "Flag",
    "Demo: JSON-Store / In-Process statt Cosmos DB, Service Bus, Doc Intelligence, Content Safety")

sec("2 · Token-Verbrauch (je Vorgang)")
par("luna_in_s", "gpt-6-luna Input je Auskunftssitzung", 25000, "Tokens", "ANNAHME: Chat inkl. System-Prompt, Profil, RAG-Ausschnitte")
par("luna_out_s", "gpt-6-luna Output je Auskunftssitzung", 2500, "Tokens", "ANNAHME")
par("sol_in_s", "gpt-6.1-sol Input je Auskunftssitzung (Anwendbarkeitsprüfung)", 40000, "Tokens", "ANNAHME: Profil + Katalogauszüge + Rechtstexte")
par("sol_out_s", "gpt-6.1-sol Output je Auskunftssitzung (inkl. Reasoning)", 4000, "Tokens", "ANNAHME")
par("luna_in_f", "gpt-6-luna Input je Einreichung (Dialog + Prefill)", 30000, "Tokens", "ANNAHME: inkl. extrahierter PDF-Text")
par("luna_out_f", "gpt-6-luna Output je Einreichung", 3000, "Tokens", "ANNAHME")
par("sol_in_val", "gpt-6.1-sol Input je Einreichung (Validierung Firmenseite)", 10000, "Tokens", "ANNAHME")
par("sol_out_val", "gpt-6.1-sol Output je Einreichung (Validierung)", 1500, "Tokens", "ANNAHME")
par("sol_in_rev", "gpt-6.1-sol Input je Fall (Prüfagent Behörde)", 30000, "Tokens", "ANNAHME: Antrag + Registerauszüge + Screening-Treffer + Rechtsgrundlage")
par("sol_out_rev", "gpt-6.1-sol Output je Fall (Risikoscore + Befunde)", 5000, "Tokens", "ANNAHME")
par("emb_f", "Embedding-Tokens je Vorgang (Query-Embeddings)", 3000, "Tokens", "ANNAHME")
par("cat_sol_in", "Katalogpflege: gpt-6.1-sol Input je Monat (RIS-Änderungen)", (0, 5_000_000, 20_000_000), "Tokens/Monat", "ANNAHME: Extraktion neuer/geänderter Normen via RIS OGD API + EUR-Lex")
par("cat_sol_out", "Katalogpflege: gpt-6.1-sol Output je Monat", (0, 500_000, 2_000_000), "Tokens/Monat", "ANNAHME")
par("cat_emb", "Katalogpflege: Re-Index Embedding-Tokens je Monat", (0, 2_000_000, 20_000_000), "Tokens/Monat", "ANNAHME")
par("cache", "Anteil gecachter Input-Tokens", 0.4, "%", "ANNAHME: Prompt Caching für System-Prompt/Katalog", PCT)

sec("3 · Infrastruktur-Mengen je Szenario")
par("srch_basic", "Azure AI Search Basic – Einheiten", (0, 1, 0), "SU", "Demo: Keyword-Suche In-App; Pilot Basic; Rollout S1")
par("srch_s1", "Azure AI Search S1 – Einheiten (Replikas × Partitionen)", (0, 0, 3), "SU", "Rollout: 3 Replikas für SLA 99,9 % Lesen/Schreiben")
par("sem_q", "Semantic-Ranker-Abfragen je Vorgang", 3, "Abfragen", "ANNAHME")
par("ru_f", "Cosmos DB RU je Einreichung (Entwurf, Fall, Status)", 3000, "RU", "ANNAHME")
par("ru_s", "Cosmos DB RU je Auskunftssitzung", 500, "RU", "ANNAHME")
par("cosmos_gb", "Cosmos DB Speicher", (0, 5, 200), "GB", "ANNAHME")
par("sb_ns", "Service Bus Standard – Namespaces", (0, 1, 1), "Anzahl", "")
par("sb_ops", "Service-Bus-Operationen je Einreichung", 20, "Ops", "ANNAHME: Senden, Empfangen, Status-Events")
par("aca_vcpu", "Container Apps (Dedicated) – vCPU dauerhaft", (0, 2, 8), "vCPU", "Demo: Consumption-Plan im Free Grant (≈ 0 €)")
par("aca_gib", "Container Apps (Dedicated) – GiB RAM dauerhaft", (0, 8, 32), "GiB", "")
par("aca_env", "Container Apps – Plan-Management-Stunden je Monat", (0, 730, 730), "h", "Dedicated Plan Management")
par("aca_req", "HTTP-Requests je Vorgang", 200, "Requests", "ANNAHME")
par("fn_exec", "Function-Ausführungen je Einreichung (Workflow)", 50, "Ausführungen", "ANNAHME: Durable-Functions-Orchestrierung")
par("fn_gbs", "GB-Sekunden je Ausführung", 1, "GB-s", "ANNAHME (2 GB × 0,5 s)", NUM1)
par("di_pages", "Dokumentseiten je Einreichung (Ø inkl. ohne Upload)", 4, "Seiten", "ANNAHME: Gesellschaftsvertrag ~12 Seiten bei ~1/3 der Einreichungen")
par("log_gb", "Log Analytics / App Insights Ingestion", (1, 10, 150), "GB/Monat", "ANNAHME")
par("apim_units", "API Management Standard v2 – Einheiten", (0, 1, 2), "Units", "Anbindung Register / USP / Behörden-APIs")
par("kv_ops", "Key-Vault-Operationen je Vorgang", 5, "Ops", "ANNAHME (Managed Identity, Token-Caching)")
par("cs_rec", "Content-Safety-Textdatensätze je Vorgang", 10, "Datensätze", "ANNAHME (Prompt + Antwort-Shields)")
par("hours", "Stunden je Monat", 730, "h", "Azure-Abrechnungskonvention")

sec("4 · Azure-Preise (Listenpreise EUR)")
par("p_luna_in", "gpt-6-luna Input", 0.1975, "€ / 1 Mio Tokens", PROXY.format("'5.6 luna ShortCo Inp Std DZ'"), EUR4)
par("p_luna_cin", "gpt-6-luna Cached Input", 0.0197, "€ / 1 Mio Tokens", PROXY.format("'5.6 luna ShortCo Cd Inp Std DZ'"), EUR4)
par("p_luna_out", "gpt-6-luna Output", 1.185, "€ / 1 Mio Tokens", PROXY.format("'5.6 luna ShortCo Opt Std DZ'"), EUR4)
par("p_sol_in", "gpt-6.1-sol Input", 3.9499, "€ / 1 Mio Tokens", PROXY.format("'5.6 sol ShortCo Inp Std DZ'"), EUR4)
par("p_sol_cin", "gpt-6.1-sol Cached Input", 0.395, "€ / 1 Mio Tokens", PROXY.format("'5.6 sol ShortCo Cd Inp Std DZ'"), EUR4)
par("p_sol_out", "gpt-6.1-sol Output", 19.7495, "€ / 1 Mio Tokens", PROXY.format("'5.6 sol ShortCo Opt Std DZ'"), EUR4)
par("p_emb", "text-embedding-3-large", 0.12, "€ / 1 Mio Tokens", "ANNAHME: API zeigt '0,0001 €/1K' (gerundet) → ~0,12 €/1 Mio", EUR4)
par("p_srch_basic", "Azure AI Search Basic", 0.0907, "€ / SU-Stunde", API + " – 'Basic Unit'", EUR4)
par("p_srch_s1", "Azure AI Search Standard S1", 0.3016, "€ / SU-Stunde", API + " – 'Standard S1 Unit'", EUR4)
par("p_sem", "Azure AI Search Semantic Ranker", 0.8977, "€ / 1.000 Abfragen", API + " – 'Semantic Ranker queries' (1.000/Monat frei, ignoriert)", EUR4)
par("p_ru", "Cosmos DB serverless", 0.2738, "€ / 1 Mio RU", API + " – 'Azure Cosmos DB serverless 1M RUs'", EUR4)
par("p_cgb", "Cosmos DB Speicher", 0.2244, "€ / GB-Monat", API + " – 'Data Stored'", EUR4)
par("p_sb_base", "Service Bus Standard Basiseinheit", 0.0121, "€ / Stunde", API + " – 'Standard Base Unit'", EUR4)
par("p_sb_ops", "Service Bus Standard Operationen", 0.7182, "€ / 1 Mio Ops", API + " – Staffel 13–100 Mio (konservativ; erste 13 Mio frei)", EUR4)
par("p_aca_vcpu", "Container Apps Dedicated vCPU", 0.0512, "€ / vCPU-Stunde", API + " – 'Dedicated vCPU Usage'", EUR4)
par("p_aca_gib", "Container Apps Dedicated Memory", 0.0045, "€ / GiB-Stunde", API + " – 'Dedicated Memory Usage'", EUR4)
par("p_aca_env", "Container Apps Dedicated Plan Management", 0.0898, "€ / Stunde", API + " – 'Dedicated Plan Management'", EUR4)
par("p_aca_req", "Container Apps Requests", 0.3591, "€ / 1 Mio", API + " – 'Standard Requests'", EUR4)
par("p_fn_exec", "Functions Flex Consumption Ausführungen", 0.36, "€ / 1 Mio", "ANNAHME: API liefert nur Free-Grant-Zeilen (0 €); USD-Liste 0,40 $ umgerechnet", EUR4)
par("p_fn_gbs", "Functions Flex Consumption Ausführungszeit", 0.0000234, "€ / GB-s", "ANNAHME: USD-Liste 0,000026 $ umgerechnet", '0.0000000 "€"')
par("p_di", "Document Intelligence Layout / Pre-built", 8.9771, "€ / 1.000 Seiten", API + " – 'S0 Pre-built Pages'", EUR4)
par("p_log", "Log Analytics (Analytics Logs) Ingestion", 2.6841, "€ / GB", API + " – 'Analytics Logs Data Ingestion'", EUR4)
par("p_apim", "API Management Standard v2", 1.1221, "€ / Unit-Stunde", API + " – 'Standard v2 Unit'", EUR4)
par("p_kv", "Key Vault Standard Operationen", 0.0269, "€ / 10.000 Ops", API + " – 'Operations'", EUR4)
par("p_cs", "Content Safety Text", 0.3366, "€ / 1.000 Datensätze", API + " – 'Standard Text Records'", EUR4)

sec("5 · Nutzen-Annahmen")
par("h_manual", "Zeitaufwand Firma je Einreichung heute", 3.0, "h", "ANNAHME: Recherche, Daten zusammensuchen, Formular, Nachweise", NUM1)
par("h_agent", "Zeitaufwand Firma je Einreichung mit Agent", 1.0, "h", "ANNAHME: Prüfen, Ergänzen, Senden", NUM1)
par("h_research", "Eingesparte Recherchezeit je Firma und Jahr ('Was muss ich melden?')", 6.0, "h", "ANNAHME", NUM1)
par("eur_firm", "Interner Stundensatz Unternehmen (Vollkosten)", 50, "€ / h", "ANNAHME; Orientierung: Arbeitskosten je Stunde in AT (Statistik Austria / Eurostat) zzgl. Overhead", EUR)
par("advisor", "Vermiedene externe Beratungskosten je Einreichung (Ø)", 30, "€", "ANNAHME: ~20 % der Fälle über Steuerberatung/Anwalt à ~150 €", EUR)
par("min_manual", "Prüfzeit Sachbearbeitung je Fall heute", 30, "min", "ANNAHME – im Pilot mit BMF messen")
par("min_agent", "Prüfzeit Sachbearbeitung je Fall mit Prüfagent", 15, "min", "ANNAHME: Vorprüfung, Abgleich, Befundliste durch KI; Entscheidung bleibt beim Menschen")
par("eur_state", "Stundensatz öffentlicher Dienst (Vollkosten)", 65, "€ / h", "ANNAHME: Personal- + Arbeitsplatzkosten; mit BMKÖS-Richtwerten abgleichen", EUR)
par("rq_before", "Rückfragequote heute", 0.25, "%", "ANNAHME", PCT)
par("rq_after", "Rückfragequote mit Prefill + Validierung", 0.10, "%", "ANNAHME", PCT)
par("h_rq_state", "Behördenaufwand je Rückfrage", 0.75, "h", "ANNAHME", NUM2)
par("h_rq_firm", "Firmenaufwand je Rückfrage", 1.0, "h", "ANNAHME", NUM2)

sec("6 · Kosten außerhalb Azure (Staat)")
par("fte_law", "Jurist:innen Katalogpflege", (0, 2, 4), "FTE", "Vorgabe 2–4 Jurist:innen; Review der KI-extrahierten Pflichten")
par("eur_fte", "Vollkosten je Jurist:in und Jahr", 95000, "€ / FTE", "ANNAHME (A1/v1, inkl. Dienstgeberanteile + Arbeitsplatz)", EUR)
par("impl", "Einmalige Implementierung (Jahr 0)", (0, 400000, 2500000), "€", "ANNAHME: Integration Register/USP, Security, AI-Act-Konformität, Change Mgmt", EUR)
par("run_pct", "Betrieb & Weiterentwicklung p. a. (in % der Implementierung)", 0.20, "%", "ANNAHME", PCT)
par("rate", "Diskontsatz", 0.03, "%", "Vorgabe", PCT)

sec("7 · Adoption (Anteil des Mengengerüsts je Jahr)")
for y, vals in enumerate([(1, 1, 0.3), (1, 1, 0.6), (1, 1, 0.85), (1, 1, 1), (1, 1, 1)], start=1):
    par(f"ad{y}", f"Adoption Jahr {y}", vals, "%", "ANNAHME: Rollout-Hochlauf" if y == 1 else "", PCT)

sec("8 · Makro-Kontext (nur Einordnung, nicht in ROI)")
par("redtape", "Bürokratiekosten der österreichischen Unternehmen", 20_000_000_000, "€ / Jahr", "EcoAustria für BMEIA, Jul 2026 (~20 Mrd €; Kosten der Firmen, nicht des Staates)", EUR)
par("rev_share", "Staatseinnahmenquote", 0.508, "% des BIP", "Fiskalrat, Prognose 2027: 50,8 % des BIP", PCT)
par("gdp_conv", "Anteil der Entlastung, der BIP-wirksam wird", 1.0, "%", "ANNAHME, grob indikativ: 1 € Entlastung → 1 € Wertschöpfung", PCT)
par("deficit_bmf", "Defizit 2026 (BMF)", 0.041, "% des BIP", "BMF", PCT)
par("deficit_fr", "Defizit 2026 (Fiskalrat)", 0.040, "% des BIP", "Fiskalrat", PCT)

ws.freeze_panes = "B5"


def A(key, col):
    return f"Annahmen!${col}${P[key]}"


# ---------------------------------------------------------------- Azure-Kosten
az = wb.create_sheet("Azure-Kosten")
az["A1"] = "Azure-Kosten je Szenario (Formeln auf Annahmen)"
az["A1"].font = Font(bold=True, size=14, color=NAVY)
az["A2"] = "Listenpreise EUR, Sweden Central, Data Zone Standard (EU). Behördenseite produktiv im BRZ/souverän – Modellkosten dann ggf. über BRZ 'LLM as a Service'."
az["A2"].font = GREY
header(az, 4, ["Position", "Demo / Monat", "Pilot / Monat", "Rollout / Monat",
               "Demo / Jahr", "Pilot / Jahr", "Rollout / Jahr", "Typ"],
       [58, 16, 16, 18, 16, 16, 18, 10])
AZ = {}
ar = 5


def asec(text):
    global ar
    section(az, ar, text, 8)
    ar += 1


def aline(key, label, fn, fmt=EUR, typ="", annual=True):
    """fn(col) -> formula body (without '='), col in B/C/D for Annahmen + this sheet."""
    global ar
    az.cell(row=ar, column=1, value=label)
    for i, col in enumerate("BCD"):
        c = az.cell(row=ar, column=2 + i, value="=" + fn(col))
        c.number_format, c.border = fmt, BOX
        if annual:
            y = az.cell(row=ar, column=5 + i, value=f"={col}{ar}*12")
            y.number_format, y.border = fmt, BOX
    az.cell(row=ar, column=8, value=typ)
    AZ[key] = ar
    ar += 1


def Z(key, col):
    return f"{col}{AZ[key]}"


asec("Mengen je Monat")
aline("filings", "Einreichungen", lambda c: f"{A('firms', c)}*{A('duties_app', c)}*{A('freq', c)}/12", NUM)
aline("sess", "Auskunftssitzungen", lambda c: f"{A('firms', c)}*{A('sessions', c)}/12", NUM)
aline("ops", "Vorgänge gesamt", lambda c: f"{Z('filings', c)}+{Z('sess', c)}", NUM)
aline("t_luna_in", "gpt-6-luna Input (Mio Tokens)",
      lambda c: f"({Z('sess', c)}*{A('luna_in_s', c)}+{Z('filings', c)}*{A('luna_in_f', c)})/1e6", NUM2)
aline("t_luna_out", "gpt-6-luna Output (Mio Tokens)",
      lambda c: f"({Z('sess', c)}*{A('luna_out_s', c)}+{Z('filings', c)}*{A('luna_out_f', c)})/1e6", NUM2)
aline("t_sol_in", "gpt-6.1-sol Input (Mio Tokens)",
      lambda c: (f"({Z('sess', c)}*{A('sol_in_s', c)}+{Z('filings', c)}*({A('sol_in_val', c)}+{A('sol_in_rev', c)})"
                 f"+{A('cat_sol_in', c)})/1e6"), NUM2)
aline("t_sol_out", "gpt-6.1-sol Output (Mio Tokens)",
      lambda c: (f"({Z('sess', c)}*{A('sol_out_s', c)}+{Z('filings', c)}*({A('sol_out_val', c)}+{A('sol_out_rev', c)})"
                 f"+{A('cat_sol_out', c)})/1e6"), NUM2)
aline("t_emb", "Embeddings (Mio Tokens)", lambda c: f"({Z('ops', c)}*{A('emb_f', c)}+{A('cat_emb', c)})/1e6", NUM2)

asec("KI-Modelle (Azure AI Foundry)")
aline("c_luna", "gpt-6-luna (Chat, Prefill)",
      lambda c: (f"{Z('t_luna_in', c)}*((1-{A('cache', c)})*{A('p_luna_in', c)}+{A('cache', c)}*{A('p_luna_cin', c)})"
                 f"+{Z('t_luna_out', c)}*{A('p_luna_out', c)}"), EUR2, "Variabel")
aline("c_sol", "gpt-6.1-sol (Anwendbarkeit, Validierung, Prüfagent, Katalog)",
      lambda c: (f"{Z('t_sol_in', c)}*((1-{A('cache', c)})*{A('p_sol_in', c)}+{A('cache', c)}*{A('p_sol_cin', c)})"
                 f"+{Z('t_sol_out', c)}*{A('p_sol_out', c)}"), EUR2, "Variabel")
aline("c_emb", "text-embedding-3-large", lambda c: f"{Z('t_emb', c)}*{A('p_emb', c)}", EUR2, "Variabel")
aline("c_cs", "Content Safety",
      lambda c: f"{Z('ops', c)}*{A('cs_rec', c)}/1000*{A('p_cs', c)}*{A('prod', c)}", EUR2, "Variabel")
aline("c_di", "Document Intelligence (PDF-Extraktion)",
      lambda c: f"{Z('filings', c)}*{A('di_pages', c)}/1000*{A('p_di', c)}*{A('prod', c)}", EUR2, "Variabel")

asec("Plattform & Daten")
aline("c_srch", "Azure AI Search (Basic / S1)",
      lambda c: f"({A('srch_basic', c)}*{A('p_srch_basic', c)}+{A('srch_s1', c)}*{A('p_srch_s1', c)})*{A('hours', c)}", EUR2, "Fix")
aline("c_sem", "AI Search Semantic Ranker",
      lambda c: f"{Z('ops', c)}*{A('sem_q', c)}/1000*{A('p_sem', c)}*{A('prod', c)}", EUR2, "Variabel")
aline("c_cosmos_ru", "Cosmos DB serverless – Request Units",
      lambda c: f"({Z('filings', c)}*{A('ru_f', c)}+{Z('sess', c)}*{A('ru_s', c)})/1e6*{A('p_ru', c)}*{A('prod', c)}", EUR2, "Variabel")
aline("c_cosmos_gb", "Cosmos DB – Speicher", lambda c: f"{A('cosmos_gb', c)}*{A('p_cgb', c)}", EUR2, "Fix")
aline("c_sb_base", "Service Bus Standard – Basis", lambda c: f"{A('sb_ns', c)}*{A('p_sb_base', c)}*{A('hours', c)}", EUR2, "Fix")
aline("c_sb_ops", "Service Bus – Operationen",
      lambda c: f"{Z('filings', c)}*{A('sb_ops', c)}/1e6*{A('p_sb_ops', c)}*{A('prod', c)}", EUR2, "Variabel")
aline("c_aca", "Container Apps – vCPU, RAM, Plan-Management",
      lambda c: (f"({A('aca_vcpu', c)}*{A('p_aca_vcpu', c)}+{A('aca_gib', c)}*{A('p_aca_gib', c)})*{A('hours', c)}"
                 f"+{A('aca_env', c)}*{A('p_aca_env', c)}"), EUR2, "Fix")
aline("c_aca_req", "Container Apps – Requests",
      lambda c: f"{Z('ops', c)}*{A('aca_req', c)}/1e6*{A('p_aca_req', c)}", EUR2, "Variabel")
aline("c_fn", "Durable Functions (Flex Consumption)",
      lambda c: (f"{Z('filings', c)}*{A('fn_exec', c)}*({A('p_fn_exec', c)}/1e6+{A('fn_gbs', c)}*{A('p_fn_gbs', c)})"
                 f"*{A('prod', c)}"), EUR2, "Variabel")
aline("c_apim", "API Management Standard v2", lambda c: f"{A('apim_units', c)}*{A('p_apim', c)}*{A('hours', c)}", EUR2, "Fix")
aline("c_kv", "Key Vault", lambda c: f"{Z('ops', c)}*{A('kv_ops', c)}/10000*{A('p_kv', c)}", EUR2, "Variabel")
aline("c_log", "Monitor / App Insights (Log Analytics)", lambda c: f"{A('log_gb', c)}*{A('p_log', c)}", EUR2, "Fix")

asec("Summen")
cost_keys = [k for k in AZ if k.startswith("c_")]
fix_keys = [k for k in cost_keys if az.cell(row=AZ[k], column=8).value == "Fix"]
aline("total", "Azure gesamt", lambda c: "+".join(Z(k, c) for k in cost_keys), EUR, "")
aline("fix", "davon fix", lambda c: "+".join(Z(k, c) for k in fix_keys), EUR, "Fix")
aline("var", "davon variabel (skaliert mit Nutzung)", lambda c: f"{Z('total', c)}-{Z('fix', c)}", EUR, "Variabel")
aline("ai_share", "Anteil KI-Modelle an Azure gesamt",
      lambda c: f"IFERROR(({Z('c_luna', c)}+{Z('c_sol', c)}+{Z('c_emb', c)})/{Z('total', c)},0)", PCT, "", annual=False)
aline("per_filing", "Ø Azure-Kosten je Einreichung (gesamt / Einreichungen)",
      lambda c: f"IFERROR({Z('total', c)}/{Z('filings', c)},0)", EUR2, "", annual=False)
aline("var_per_op", "Ø variable KI-Kosten je Einreichung (Firma + Behörde)",
      lambda c: (f"(({A('luna_in_f', c)}*((1-{A('cache', c)})*{A('p_luna_in', c)}+{A('cache', c)}*{A('p_luna_cin', c)})"
                 f"+{A('luna_out_f', c)}*{A('p_luna_out', c)}"
                 f"+({A('sol_in_val', c)}+{A('sol_in_rev', c)})*((1-{A('cache', c)})*{A('p_sol_in', c)}+{A('cache', c)}*{A('p_sol_cin', c)})"
                 f"+({A('sol_out_val', c)}+{A('sol_out_rev', c)})*{A('p_sol_out', c)})/1e6)"), EUR4, "", annual=False)
for k in ("total",):
    for col in range(1, 8):
        az.cell(row=AZ[k], column=col).font = BOLD
        az.cell(row=AZ[k], column=col).fill = F_KPI
az.freeze_panes = "B5"

# ---------------------------------------------------------------- Nutzen & ROI
roi = wb.create_sheet("Nutzen & ROI")
roi["A1"] = "Nutzen & ROI – 5 Jahre, Barwert bei Diskontsatz lt. Annahmen"
roi["A1"].font = Font(bold=True, size=14, color=NAVY)
roi["A2"] = ("Gesamtwirtschaftlich = Nutzen Firmen + Nutzen Staat − Kosten Staat. "
             "Staatssicht = nur Nutzen Staat − Kosten Staat. Werte in € pro Jahr.")
roi["A2"].font = GREY
roi.column_dimensions["A"].width = 62
for col in "BCDEFG":
    roi.column_dimensions[col].width = 16
roi.column_dimensions["H"].width = 18

R = {}
YC = "BCDEFG"  # Jahr 0..5
rr = 4
for scen in ("Pilot", "Rollout"):
    s = SC[scen]
    R[scen] = {}
    header(roi, rr, [f"Szenario {scen}" + (" (1.000 Firmen, 3 Pflichten – fortgeführt)" if scen == "Pilot" else " (50.000 Firmen, 15 Pflichten)"),
                     "Jahr 0", "Jahr 1", "Jahr 2", "Jahr 3", "Jahr 4", "Jahr 5", "Summe"])
    rr += 1

    def rline(key, label, fn, fmt=EUR, bold=False, total=True):
        global rr
        roi.cell(row=rr, column=1, value=label).font = BOLD if bold else Font()
        for y, col in enumerate(YC):
            v = fn(y, col)
            c = roi.cell(row=rr, column=2 + y, value=v if v is None or not isinstance(v, str) else "=" + v)
            c.number_format, c.border = fmt, BOX
            if bold:
                c.font = BOLD
        if total:
            t = roi.cell(row=rr, column=8, value=f"=SUM(B{rr}:G{rr})")
            t.number_format, t.border, t.font = fmt, BOX, BOLD
        R[scen][key] = rr
        rr += 1

    def X(key, col):
        return f"{col}{R[scen][key]}"

    def AN(key):
        return A(key, s)

    rline("ad", "Adoption", lambda y, c: 0 if y == 0 else AN(f"ad{y}"), PCT, total=False)
    rline("fil", "Einreichungen p. a.",
          lambda y, c: f"{AN('firms')}*{AN('duties_app')}*{AN('freq')}*{X('ad', c)}", NUM)
    section(roi, rr, "Nutzen Unternehmen", 8); rr += 1
    rline("b_time", "Zeitersparnis Einreichung (h × €/h)",
          lambda y, c: f"{X('fil', c)}*({AN('h_manual')}-{AN('h_agent')})*{AN('eur_firm')}")
    rline("b_res", "Zeitersparnis Recherche 'Was muss ich melden?'",
          lambda y, c: f"{AN('firms')}*{X('ad', c)}*{AN('h_research')}*{AN('eur_firm')}")
    rline("b_adv", "Vermiedene Beratungskosten", lambda y, c: f"{X('fil', c)}*{AN('advisor')}")
    rline("b_rqf", "Weniger Rückfragen (Firmenaufwand)",
          lambda y, c: f"{X('fil', c)}*({AN('rq_before')}-{AN('rq_after')})*{AN('h_rq_firm')}*{AN('eur_firm')}")
    rline("b_firm", "Summe Nutzen Unternehmen",
          lambda y, c: f"SUM({c}{rr-4}:{c}{rr-1})", bold=True)
    section(roi, rr, "Nutzen Staat", 8); rr += 1
    rline("b_rev", "Prüfzeit Sachbearbeitung (min gespart × €/h)",
          lambda y, c: f"{X('fil', c)}*({AN('min_manual')}-{AN('min_agent')})/60*{AN('eur_state')}")
    rline("b_rqs", "Weniger Rückfragen (Behördenaufwand)",
          lambda y, c: f"{X('fil', c)}*({AN('rq_before')}-{AN('rq_after')})*{AN('h_rq_state')}*{AN('eur_state')}")
    rline("b_state", "Summe Nutzen Staat", lambda y, c: f"{X('b_rev', c)}+{X('b_rqs', c)}", bold=True)
    section(roi, rr, "Kosten Staat", 8); rr += 1
    rline("k_impl", "Implementierung (einmalig)", lambda y, c: AN("impl") if y == 0 else "0")
    rline("k_run", "Betrieb & Weiterentwicklung", lambda y, c: "0" if y == 0 else f"{AN('impl')}*{AN('run_pct')}")
    rline("k_azure", "Azure (fix + variabel × Adoption)",
          lambda y, c: "0" if y == 0 else f"'Azure-Kosten'!{'EFG'['BCD'.index(s)]}{AZ['fix']}+'Azure-Kosten'!{'EFG'['BCD'.index(s)]}{AZ['var']}*{X('ad', c)}")
    rline("k_law", "Jurist:innen Katalogpflege", lambda y, c: "0" if y == 0 else f"{AN('fte_law')}*{AN('eur_fte')}")
    rline("k_tot", "Summe Kosten", lambda y, c: f"SUM({c}{rr-4}:{c}{rr-1})", bold=True)
    section(roi, rr, "Cashflow & Barwert", 8); rr += 1
    rline("net_g", "Netto gesamtwirtschaftlich", lambda y, c: f"{X('b_firm', c)}+{X('b_state', c)}-{X('k_tot', c)}", bold=True)
    rline("net_s", "Netto Staat", lambda y, c: f"{X('b_state', c)}-{X('k_tot', c)}", bold=True)
    rline("df", "Diskontfaktor", lambda y, c: f"1/(1+{AN('rate')})^{y}", "0.0000", total=False)
    rline("pv_g", "Barwert netto gesamtwirtschaftlich", lambda y, c: f"{X('net_g', c)}*{X('df', c)}")
    rline("pv_s", "Barwert netto Staat", lambda y, c: f"{X('net_s', c)}*{X('df', c)}")
    rline("pv_ben_g", "Barwert Nutzen gesamt", lambda y, c: f"({X('b_firm', c)}+{X('b_state', c)})*{X('df', c)}")
    rline("pv_ben_s", "Barwert Nutzen Staat", lambda y, c: f"{X('b_state', c)}*{X('df', c)}")
    rline("pv_cost", "Barwert Kosten", lambda y, c: f"{X('k_tot', c)}*{X('df', c)}")
    rline("cum_g", "Kumuliert netto gesamtwirtschaftlich (nominal)",
          lambda y, c: X('net_g', c) if y == 0 else f"{YC[y-1]}{rr}+{X('net_g', c)}", total=False)
    rline("cum_s", "Kumuliert netto Staat (nominal)",
          lambda y, c: X('net_s', c) if y == 0 else f"{YC[y-1]}{rr}+{X('net_s', c)}", total=False)

    section(roi, rr, f"Kennzahlen {scen}", 8); rr += 1

    def kpi(key, label, formula, fmt):
        global rr
        roi.cell(row=rr, column=1, value=label).font = BOLD
        c = roi.cell(row=rr, column=2, value="=" + formula)
        c.number_format, c.font, c.fill, c.border = fmt, BOLD, F_KPI, BOX
        R[scen][key] = rr
        rr += 1

    def payback(cum, net):
        n = f"COUNTIF(B{R[scen][cum]}:G{R[scen][cum]},\"<0\")"
        return (f"IF({n}=0,0,IF({n}>5,\"> 5 Jahre\",({n}-1)-INDEX(B{R[scen][cum]}:G{R[scen][cum]},{n})"
                f"/INDEX(B{R[scen][net]}:G{R[scen][net]},{n}+1)))")

    kpi("npv_g", "NPV gesamtwirtschaftlich (5 J.)", f"H{R[scen]['pv_g']}", EUR)
    kpi("npv_s", "NPV Staat (5 J.)", f"H{R[scen]['pv_s']}", EUR)
    kpi("roi_g", "ROI gesamtwirtschaftlich (BW Nutzen / BW Kosten − 1)", f"H{R[scen]['pv_ben_g']}/H{R[scen]['pv_cost']}-1", PCT)
    kpi("roi_s", "ROI Staat", f"H{R[scen]['pv_ben_s']}/H{R[scen]['pv_cost']}-1", PCT)
    kpi("pb_g", "Amortisation gesamtwirtschaftlich (Jahre)", payback("cum_g", "net_g"), NUM1)
    kpi("pb_s", "Amortisation Staat (Jahre)", payback("cum_s", "net_s"), NUM1)
    kpi("fisc", "Fiskal-Brücke: Rückfluss an Budget aus Firmenentlastung, 5 J. (grob indikativ, nicht im ROI)",
        f"H{R[scen]['b_firm']}*{AN('gdp_conv')}*{AN('rev_share')}", EUR)
    kpi("share", "Firmenentlastung p. a. (Jahr 5) in % der 20 Mrd € Bürokratiekosten",
        f"G{R[scen]['b_firm']}/{AN('redtape')}", "0.000%")
    rr += 2

roi.freeze_panes = "B4"

# ---------------------------------------------------------------- Übersicht (vorne)
ov = wb.create_sheet("Übersicht", 0)
ov["A1"] = "Pflichtberichtsagent – Kosten & Nutzen auf einen Blick"
ov["A1"].font = Font(bold=True, size=16, color=NAVY)
ov["A2"] = "Alle Werte verlinkt; Eingaben ausschließlich im Blatt 'Annahmen' (blaue Schrift)."
ov["A2"].font = GREY
header(ov, 4, ["Kennzahl", "Demo", "Pilot", "Rollout"], [70, 18, 18, 20])
rows = [
    ("Azure-Kosten pro Monat (Volllast)", lambda c: f"='Azure-Kosten'!{c}{AZ['total']}", EUR),
    ("Azure-Kosten pro Jahr (Volllast)", lambda c: f"='Azure-Kosten'!{'EFG'['BCD'.index(c)]}{AZ['total']}", EUR),
    ("Einreichungen pro Monat", lambda c: f"='Azure-Kosten'!{c}{AZ['filings']}", NUM),
    ("Ø KI-Kosten je Einreichung (Firma + Prüfagent)", lambda c: f"='Azure-Kosten'!{c}{AZ['var_per_op']}", EUR4),
    ("Ø Azure-Kosten je Einreichung inkl. Fixkosten", lambda c: f"='Azure-Kosten'!{c}{AZ['per_filing']}", EUR2),
]
for scen in ("Pilot", "Rollout"):
    pass
kpis = [("NPV gesamtwirtschaftlich (5 J., 3 %)", "npv_g", EUR), ("NPV Staat (5 J., 3 %)", "npv_s", EUR),
        ("ROI gesamtwirtschaftlich", "roi_g", PCT), ("ROI Staat", "roi_s", PCT),
        ("Amortisation gesamtwirtschaftlich (Jahre)", "pb_g", NUM1), ("Amortisation Staat (Jahre)", "pb_s", NUM1),
        ("Fiskal-Brücke 5 J. (grob indikativ)", "fisc", EUR)]
orow = 5
for label, fn, fmt in rows:
    ov.cell(row=orow, column=1, value=label)
    for i, c in enumerate("BCD"):
        x = ov.cell(row=orow, column=2 + i, value=fn(c))
        x.number_format, x.border = fmt, BOX
    orow += 1
for label, key, fmt in kpis:
    ov.cell(row=orow, column=1, value=label).font = BOLD
    ov.cell(row=orow, column=2, value="n/a").font = GREY
    for i, scen in enumerate(("Pilot", "Rollout")):
        x = ov.cell(row=orow, column=3 + i, value=f"='Nutzen & ROI'!B{R[scen][key]}")
        x.number_format, x.border, x.font, x.fill = fmt, BOX, BOLD, F_KPI
    orow += 1
orow += 1
notes = [
    "Quellen Kontext: Bürokratiekosten der Unternehmen ~20 Mrd €/Jahr (EcoAustria für BMEIA, Jul 2026); ~15.000 Bundes-Melde-/Dokumentationspflichten (NEOS unter Berufung auf BKA, Jun 2026).",
    "Fiskal-Brücke: Staatseinnahmenquote 50,8 % des BIP (Fiskalrat, Prognose 2027) – grob indikativ, nicht additiv zum ROI (sonst Doppelzählung).",
    "gpt-6.x-Preise sind in der Retail Prices API (Abruf 26.11.2026) nicht gelistet → Proxy gpt-5.6 luna/sol Data Zone Standard; als ANNAHME gekennzeichnet.",
    "Pilot-Szenario wird für die 5-Jahres-Betrachtung als fortgeführter Betrieb in Pilotgröße gerechnet (konservativ).",
]
for n in notes:
    ov.cell(row=orow, column=1, value=n).font = GREY
    orow += 1

wb.save(OUT)
print(f"saved {OUT}")
print("ROW_MAP", {s: {k: v for k, v in R[s].items() if k in ('npv_g', 'npv_s', 'roi_g', 'roi_s', 'pb_g', 'pb_s', 'fisc', 'share')} for s in R})
print("AZ_TOTAL_ROW", AZ["total"], "PER_FILING", AZ["var_per_op"])
