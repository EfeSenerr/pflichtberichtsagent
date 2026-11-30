"""Erzeugt Beispiel-PDFs für die Demo (Mock-Daten, frei erfunden).

Aufruf (aus app\\):
  uv run --no-project --with reportlab python scripts\\make-samples.py

Konsistent mit src/data/companies.ts und src/data/registers.ts:
- Firmenbuchauszug: Registerstand VOR der Abtretung (Maria 40 %, Thomas 25 %, Steiner Beteiligungs GmbH 35 %), offener Antrag vom 04.11.2026.
- Gesellschaftsvertrag + Nachtrag (Abtretungsvertrag 30.10.2026): Maria tritt 5 % an Thomas ab → 35 / 30 / 35.
  Liefert die Angaben, die die Register-Vorbefüllung offen lässt: Stichtag, neue Anteile, Thomas' Staatsangehörigkeit,
  Geburtsort, Wohnsitz (München) und Reisepassnummer.
"""

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

OUT = Path(__file__).resolve().parent.parent / "public" / "samples"
OUT.mkdir(parents=True, exist_ok=True)

ss = getSampleStyleSheet()
BODY = ParagraphStyle("body", parent=ss["Normal"], fontName="Times-Roman", fontSize=10.5, leading=14.5, spaceAfter=5)
SMALL = ParagraphStyle("small", parent=BODY, fontSize=8.5, leading=11, textColor=colors.grey)
H1 = ParagraphStyle("h1", parent=BODY, fontName="Times-Bold", fontSize=15, leading=19, alignment=TA_CENTER, spaceAfter=4)
H2 = ParagraphStyle("h2", parent=BODY, fontName="Times-Bold", fontSize=11.5, leading=15, spaceBefore=7, spaceAfter=3)
CENTER = ParagraphStyle("center", parent=BODY, alignment=TA_CENTER)
MONO = ParagraphStyle("mono", parent=BODY, fontName="Helvetica", fontSize=9, leading=12, spaceAfter=2)
MONO_B = ParagraphStyle("monob", parent=MONO, fontName="Helvetica-Bold")


def footer(text):
    def draw(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(colors.grey)
        canvas.drawString(20 * mm, 12 * mm, text)
        canvas.drawRightString(190 * mm, 12 * mm, f"Seite {doc.page}")
        canvas.restoreState()

    return draw


def table(rows, widths, header=True, font="Times-Roman", size=10):
    t = Table(rows, colWidths=widths)
    style = [
        ("FONT", (0, 0), (-1, -1), font, size),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#999999")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]
    if header:
        style += [("FONT", (0, 0), (-1, 0), font.replace("Roman", "Bold") if "Roman" in font else font + "-Bold", size),
                  ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eeeeee"))]
    t.setStyle(TableStyle(style))
    return t


def gesellschaftsvertrag():
    path = OUT / "Gesellschaftsvertrag_Alpenholz_Moebel_GmbH.pdf"
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=22 * mm, rightMargin=22 * mm, topMargin=18 * mm, bottomMargin=20 * mm,
                            title="Gesellschaftsvertrag Alpenholz Möbel GmbH (Auszug) mit Nachtrag vom 30.10.2026", author="Mock-Daten für Demo")
    s = []
    s.append(Paragraph("Dr. Elisabeth Raffler · Öffentliche Notarin · Herrengasse 16 · 8010 Graz", SMALL))
    s.append(Paragraph("GZ 1874/2026", SMALL))
    s.append(Spacer(1, 6))
    s.append(Paragraph("NOTARIATSAKT", H1))
    s.append(Paragraph("Gesellschaftsvertrag der <b>Alpenholz Möbel GmbH</b><br/>(Auszug – konsolidierte Fassung, Stand vor Nachtrag vom 30. Oktober 2026)", CENTER))
    s.append(Spacer(1, 8))

    paras = [
        ("§ 1 Firma und Sitz", "Die Firma der Gesellschaft lautet <b>Alpenholz Möbel GmbH</b>. Sitz der Gesellschaft ist Graz. "
         "Die Gesellschaft ist im Firmenbuch des Landesgerichts für ZRS Graz unter <b>FN 287413 g</b> eingetragen. Geschäftsanschrift: Puchstraße 112, 8020 Graz."),
        ("§ 2 Gegenstand des Unternehmens", "Gegenstand des Unternehmens ist die Herstellung und der Vertrieb von Möbeln, insbesondere aus Massivholz, "
         "der Handel mit Holz und Holzerzeugnissen sowie alle damit zusammenhängenden Geschäfte."),
        ("§ 3 Stammkapital", "Das Stammkapital der Gesellschaft beträgt <b>EUR 100.000,– (Euro einhunderttausend)</b> und ist zur Gänze bar einbezahlt."),
    ]
    for h, t in paras:
        s.append(Paragraph(h, H2))
        s.append(Paragraph(t, BODY))

    s.append(Paragraph("§ 4 Gesellschafter und Stammeinlagen", H2))
    s.append(Paragraph("Am Stammkapital sind beteiligt (Stand laut Nachtrag vom 17. Mai 2019):", BODY))
    s.append(table([
        ["Gesellschafter", "Geburtsdatum / FN", "Stammeinlage", "Anteil"],
        ["Maria Steiner", "21.06.1979", "EUR 40.000,–", "40 %"],
        ["Thomas Steiner", "12.03.1988", "EUR 25.000,–", "25 %"],
        ["Steiner Beteiligungs GmbH, Graz", "FN 401118 m", "EUR 35.000,–", "35 %"],
        ["Summe", "", "EUR 100.000,–", "100 %"],
    ], [62 * mm, 38 * mm, 34 * mm, 22 * mm]))
    s.append(Spacer(1, 4))
    s.append(Paragraph("Die Stimmrechte entsprechen den übernommenen Stammeinlagen. Syndikats- oder Treuhandvereinbarungen bestehen nicht.", BODY))

    more = [
        ("§ 5 Geschäftsführung und Vertretung", "Die Gesellschaft hat einen oder mehrere Geschäftsführer. Ist nur ein Geschäftsführer bestellt, vertritt er die Gesellschaft "
         "selbständig. Sind mehrere bestellt, vertreten je zwei gemeinsam; die Generalversammlung kann einzelnen Geschäftsführern selbständige Vertretungsbefugnis erteilen. "
         "Geschäftsführer sind derzeit Maria Steiner (selbständig vertretungsbefugt) und Thomas Steiner."),
        ("§ 6 Übertragung von Geschäftsanteilen", "Die Abtretung von Geschäftsanteilen oder Teilen davon bedarf zu ihrer Wirksamkeit der Zustimmung der Generalversammlung. "
         "Den übrigen Gesellschaftern steht ein Aufgriffsrecht im Verhältnis ihrer Beteiligung zu. Abtretungen bedürfen der Form eines Notariatsaktes (§ 76 Abs. 2 GmbHG)."),
        ("§ 7 Geschäftsjahr und Jahresabschluss", "Das Geschäftsjahr entspricht dem Kalenderjahr. Der Jahresabschluss ist innerhalb von fünf Monaten nach Ende des Geschäftsjahres "
         "aufzustellen und nach den Bestimmungen des UGB offenzulegen."),
    ]
    for h, t in more:
        s.append(Paragraph(h, H2))
        s.append(Paragraph(t, BODY))

    s.append(PageBreak())

    # Seite 2 – Nachtrag
    s.append(Paragraph("Dr. Elisabeth Raffler · Öffentliche Notarin · Herrengasse 16 · 8010 Graz", SMALL))
    s.append(Paragraph("GZ 1903/2026", SMALL))
    s.append(Spacer(1, 6))
    s.append(Paragraph("NACHTRAG – ABTRETUNGSVERTRAG", H1))
    s.append(Paragraph("errichtet in Form eines Notariatsaktes am <b>30. Oktober 2026</b> in Graz", CENTER))
    s.append(Spacer(1, 8))
    s.append(Paragraph("Vor mir, Dr. Elisabeth Raffler, öffentliche Notarin mit dem Amtssitz in Graz, sind heute erschienen:", BODY))
    s.append(Paragraph("1. <b>Frau Maria Steiner</b>, geboren am 21.06.1979, wohnhaft Ragnitzstraße 20, 8047 Graz, als <i>abtretende Gesellschafterin</i>;", BODY))
    s.append(Paragraph("2. <b>Herr Thomas Steiner</b>, geboren am 12.03.1988 in Graz, <b>Staatsangehörigkeit: Österreich</b>, wohnhaft "
                       "<b>Leopoldstraße 58, 80802 München, Deutschland</b>, ausgewiesen durch <b>Reisepass der Republik Österreich Nr. P 4718293</b> "
                       "(ausgestellt am 15.05.2021, gültig bis 14.05.2031), als <i>übernehmender Gesellschafter</i>;", BODY))
    s.append(Paragraph("3. die <b>Steiner Beteiligungs GmbH</b>, FN 401118 m, vertreten durch ihren selbständig vertretungsbefugten Geschäftsführer Josef Steiner, geboren am 02.09.1951.", BODY))

    s.append(Paragraph("Erstens – Abtretung", H2))
    s.append(Paragraph("Frau Maria Steiner tritt von ihrem Geschäftsanteil an der Alpenholz Möbel GmbH (FN 287413 g), der einer zur Gänze einbezahlten "
                       "Stammeinlage von EUR 40.000,– entspricht, einen Teilgeschäftsanteil entsprechend einer <b>Stammeinlage von EUR 5.000,– (5 %)</b> "
                       "an Herrn Thomas Steiner ab, und dieser nimmt die Abtretung an. Der Abtretungspreis beträgt EUR 180.000,–.", BODY))
    s.append(Paragraph("Zweitens – Zustimmung", H2))
    s.append(Paragraph("Sämtliche Gesellschafter erteilen hiermit gemäß § 6 des Gesellschaftsvertrages ihre Zustimmung zur Abtretung und verzichten auf ihr Aufgriffsrecht. "
                       "Die Abtretung wird mit Unterfertigung dieses Notariatsaktes, sohin am <b>30.10.2026</b>, wirksam.", BODY))
    s.append(Paragraph("Drittens – Beteiligungsverhältnisse nach der Abtretung", H2))
    s.append(table([
        ["Gesellschafter", "Stammeinlage", "Anteil / Stimmrechte"],
        ["Maria Steiner", "EUR 35.000,–", "35 %"],
        ["Thomas Steiner", "EUR 30.000,–", "30 %"],
        ["Steiner Beteiligungs GmbH (FN 401118 m)", "EUR 35.000,–", "35 %"],
        ["Summe", "EUR 100.000,–", "100 %"],
    ], [80 * mm, 38 * mm, 40 * mm]))
    s.append(Spacer(1, 4))
    s.append(Paragraph("Viertens – Firmenbuch und Hinweise", H2))
    s.append(Paragraph("Die Geschäftsführung wird die Eintragung der geänderten Gesellschafterverhältnisse beim Firmenbuch beantragen. "
                       "Die Notarin hat die Parteien darauf hingewiesen, dass Änderungen der wirtschaftlichen Eigentümer binnen vier Wochen ab Kenntnis "
                       "an das Register der wirtschaftlichen Eigentümer zu melden sind (§ 5 Abs. 1 WiEReG). Treuhand- oder Syndikatsvereinbarungen bestehen nicht.", BODY))
    s.append(Spacer(1, 14))
    sig = Table([["Maria Steiner e.h.", "Thomas Steiner e.h.", "Josef Steiner e.h.\nfür Steiner Beteiligungs GmbH"],
                 ["", "", ""],
                 ["Dr. Elisabeth Raffler e.h., öffentliche Notarin", "", "L.S."]], colWidths=[56 * mm, 50 * mm, 56 * mm])
    sig.setStyle(TableStyle([("FONT", (0, 0), (-1, -1), "Times-Italic", 9.5), ("LINEABOVE", (0, 0), (-1, 0), 0.4, colors.black), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
    s.append(sig)

    doc.build(s, onFirstPage=footer("Muster – fiktive Daten für Demozwecke (Pflichtbericht-Demo)"),
              onLaterPages=footer("Muster – fiktive Daten für Demozwecke (Pflichtbericht-Demo)"))
    return path


def firmenbuchauszug():
    path = OUT / "Firmenbuchauszug_Alpenholz.pdf"
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=18 * mm, bottomMargin=20 * mm,
                            title="Firmenbuchauszug FN 287413 g (Muster)", author="Mock-Daten für Demo")
    s = []
    s.append(Paragraph("REPUBLIK ÖSTERREICH – FIRMENBUCH", MONO_B))
    s.append(Paragraph("Auszug mit aktuellen Daten · Stichtag 16.11.2026 · Abfragezeitpunkt 16.11.2026 08:14", MONO))
    s.append(Spacer(1, 6))
    rows = [
        ["FN 287413 g", ""],
        ["Firmenbuchgericht", "Landesgericht für ZRS Graz"],
        ["Erste Eintragung", "14.03.2006"],
        ["Letzte Eintragung", "09.07.2024 (Eintragung Geschäftsführer Thomas Steiner)"],
        ["Firma", "Alpenholz Möbel GmbH"],
        ["Rechtsform", "Gesellschaft mit beschränkter Haftung"],
        ["Sitz", "politische Gemeinde Graz"],
        ["Geschäftsanschrift", "Puchstraße 112, 8020 Graz"],
        ["Geschäftszweig", "Herstellung von Möbeln"],
        ["Stammkapital", "EUR 100.000"],
        ["Bilanzstichtag", "31. Dezember"],
        ["Jahresabschluss", "zum 31.12.2025 eingereicht am 25.09.2026"],
    ]
    t = table(rows, [48 * mm, 122 * mm], header=False, font="Helvetica", size=9)
    t.setStyle(TableStyle([("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 10)]))
    s.append(t)

    s.append(Spacer(1, 8))
    s.append(Paragraph("GESCHÄFTSFÜHRER/IN (handelsrechtlich)", MONO_B))
    s.append(table([
        ["Name", "Geburtsdatum", "Vertretung"],
        ["Maria Steiner", "21.06.1979", "vertritt seit 01.01.2015 selbständig"],
        ["Thomas Steiner", "12.03.1988", "vertritt seit 01.07.2024 gemeinsam mit einem\nweiteren Geschäftsführer"],
    ], [48 * mm, 30 * mm, 92 * mm], font="Helvetica", size=9))

    s.append(Spacer(1, 8))
    s.append(Paragraph("GESELLSCHAFTER/IN", MONO_B))
    s.append(table([
        ["Name", "Geburtsdatum / FN", "Stammeinlage", "geleistet"],
        ["Maria Steiner", "21.06.1979", "EUR 40.000", "EUR 40.000"],
        ["Thomas Steiner", "12.03.1988", "EUR 25.000", "EUR 25.000"],
        ["Steiner Beteiligungs GmbH", "FN 401118 m", "EUR 35.000", "EUR 35.000"],
    ], [60 * mm, 40 * mm, 35 * mm, 35 * mm], font="Helvetica", size=9))

    s.append(Spacer(1, 8))
    s.append(Paragraph("ANHÄNGIGE ANTRÄGE", MONO_B))
    s.append(Paragraph("Eingelangt 04.11.2026: Antrag auf Eintragung der Abtretung eines Geschäftsanteils (Stammeinlage EUR 5.000) "
                       "Maria Steiner → Thomas Steiner, Notariatsakt vom 30.10.2026 – noch nicht vollzogen.", MONO))

    s.append(Spacer(1, 8))
    s.append(Paragraph("URKUNDENSAMMLUNG (Auswahl)", MONO_B))
    s.append(table([
        ["Datum", "Urkunde"],
        ["20.02.2006", "Gesellschaftsvertrag (Errichtungserklärung)"],
        ["17.05.2019", "Nachtrag zum Gesellschaftsvertrag – Einbringung Steiner Beteiligungs GmbH"],
        ["25.09.2026", "Jahresabschluss zum 31.12.2025"],
    ], [30 * mm, 140 * mm], font="Helvetica", size=9))

    s.append(Spacer(1, 10))
    s.append(Paragraph("Hinweis: Die Daten der wirtschaftlichen Eigentümer sind nicht Teil des Firmenbuchs; "
                       "sie sind im Register der wirtschaftlichen Eigentümer (WiEReG) erfasst.", SMALL))
    doc.build(s, onFirstPage=footer("Muster – fiktive Daten für Demozwecke (Pflichtbericht-Demo) – kein amtlicher Auszug"),
              onLaterPages=footer("Muster – fiktive Daten für Demozwecke (Pflichtbericht-Demo) – kein amtlicher Auszug"))
    return path


if __name__ == "__main__":
    for p in (gesellschaftsvertrag(), firmenbuchauszug()):
        print("geschrieben:", p)
