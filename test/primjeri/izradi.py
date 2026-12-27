"""Izradjuje primjere za test/citanje.test.ts od izmisljenog teksta.
Treba LibreOffice, pdftoppm, pypdf i reportlab. Pokrece se rucno: python3 izradi.py <mapa>"""
import subprocess, sys
from pathlib import Path
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas

M = Path(sys.argv[1])
I = "Građani srednje velikih gradova sve rjeđe koriste autobus za svakodnevne odlaske na posao"
J = "Vlaga i hrđa na površini uzrokuju poroznost zavara te bitno smanjuju njegovu ukupnu čvrstoću"
PUNI = ["Razgovarali smo s dvanaest putnika na tri različita stajališta tijekom jednog kišnog tjedna.",
        "Većina je rekla da bi radije hodala nego čekala, ako je put kraći od pola sata.",
        "Stariji putnici spominjali su klupe, a mlađi mobilnu aplikaciju koja često kasni."]

def bilj(n, t):
    return (f'<text:note text:id="f{n}" text:note-class="footnote"><text:note-citation>{n}</text:note-citation>'
            f'<text:note-body><text:p text:style-name="Bilj">{t}</text:p></text:note-body></text:note>')
def p(t, s="Std"): return f'<text:p text:style-name="{s}">{t}</text:p>'

tijelo = [p("Uvod", "Nas"), *[p(x) for x in PUNI],
  p(f"Jedan izvor navodi: „{I}.”{bilj(1, 'Horvat, A., Promet u gradovima, Zagreb, 2020, str. 12.')} Slažemo se samo djelomično."),
  *[p(PUNI[i % 3]) for i in range(26)],
  p(f"{J} (Perić, 2011: 4).", "Blok"),
  *[p(PUNI[i % 3]) for i in range(24)],
  p(f"{I}."),
  p(f"Bilješka s komentarom stoji ovdje.{bilj(2, 'Ovo je samo komentar autora rada o vremenu i raspoloženju ispitanih putnika.')}"),
  p("Vidljivo.<text:span text:style-name=\"Bijelo\"> bijeli umetak</text:span>"),
  p("Literatura", "Nas"), p("Horvat, A. (2020). Promet u gradovima. Zagreb."), p("Perić, B. (2011). Zavarivanje. Split.")]
fodt = f'''<?xml version="1.0" encoding="UTF-8"?>
<office:document xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2" office:mimetype="application/vnd.oasis.opendocument.text">
<office:styles>
<style:style style:name="Std" style:family="paragraph"><style:paragraph-properties fo:margin-bottom="0.3cm" fo:line-height="150%" fo:text-align="justify"/><style:text-properties style:font-name="Liberation Serif" fo:font-family="Liberation Serif" fo:font-size="12pt" fo:language="hr" fo:country="HR"/></style:style>
<style:style style:name="Nas" style:family="paragraph" style:parent-style-name="Std"><style:text-properties fo:font-size="16pt" fo:font-weight="bold"/></style:style>
<style:style style:name="Blok" style:family="paragraph" style:parent-style-name="Std"><style:paragraph-properties fo:margin-left="1.5cm" fo:margin-right="1.5cm"/></style:style>
<style:style style:name="Bilj" style:family="paragraph" style:parent-style-name="Std"><style:paragraph-properties fo:line-height="100%"/><style:text-properties fo:font-size="10pt"/></style:style>
<style:style style:name="Zag" style:family="paragraph" style:parent-style-name="Std"><style:text-properties fo:font-size="10pt"/></style:style></office:styles>
<office:automatic-styles><style:style style:name="Bijelo" style:family="text"><style:text-properties fo:color="#ffffff"/></style:style>
<style:page-layout style:name="L"><style:page-layout-properties fo:page-width="21cm" fo:page-height="29.7cm" fo:margin="2.5cm"/><style:header-style/><style:footer-style/></style:page-layout></office:automatic-styles>
<office:master-styles><style:master-page style:name="Standard" style:page-layout-name="L"><style:header>{p("Izmišljeni rad o prometu", "Zag")}</style:header><style:footer><text:p text:style-name="Zag"><text:page-number/></text:p></style:footer></style:master-page></office:master-styles>
<office:body><office:text>{"".join(tijelo)}</office:text></office:body></office:document>'''
(M / "rad.fodt").write_text(fodt, encoding="utf-8")
for f in ("docx", "pdf"):
    subprocess.run(["soffice", "--headless", "--convert-to", f, "--outdir", str(M), str(M / "rad.fodt")], check=True, capture_output=True)
subprocess.run(["pdftoppm", "-r", "40", "-gray", "-f", "1", "-l", "1", "-singlefile", "-jpeg", str(M / "rad.pdf"), str(M / "str")], check=True)
c = canvas.Canvas(str(M / "sken.pdf"), pagesize=(595, 842), invariant=1)
c.drawImage(str(M / "str.jpg"), 0, 0, 595, 842); c.showPage(); c.save()
w = PdfWriter()
for s in PdfReader(str(M / "rad.pdf")).pages: w.add_page(s)
w.add_page(PdfReader(str(M / "sken.pdf")).pages[0])
w.add_blank_page(595, 842)
w.write(str(M / "djelomicno.pdf"))
w = PdfWriter(clone_from=str(M / "sken.pdf")); w.encrypt("tajna"); w.write(str(M / "lozinka.pdf"))

# Sken koji se moze procitati: slova su slika, bez tekstnog sloja.
import textwrap
from PIL import Image, ImageDraw, ImageFont
slova = ImageFont.truetype("/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", 34)
slika = Image.new("1", (1240, 900), 1); y = 90
for o in ["Pčelari s otoka bilježe datume cvatnje kadulje u male bilježnice koje se nasljeđuju s koljena na koljeno i čuvaju u kuhinjskim ladicama. Svaka bilježnica ima svoj redoslijed, a prvi zapis nastao je u godini velike suše.",
          "Čamci u luci stoje vezani od listopada do travnja jer vlasnici nemaju gdje popraviti motore prije prvih proljetnih izleta. Žene s rive prodaju med, sušene smokve i lavandu, a djeca nakon škole pomažu slagati staklenke na drvene police."]:
    for red in textwrap.wrap(o, 68): ImageDraw.Draw(slika).text((110, y), red, font=slova, fill=0); y += 50
    y += 40
slika.save(M / "sken-tekst.pdf", resolution=150)

# PDF izvora iz demoa kojem je dodana bezopasna skripta.
w = PdfWriter(clone_from=str(Path(__file__).parents[2] / "demo/izvori/promet-1.pdf"))
w.add_js("app.beep(0);")
w.write(M / "skripta.pdf")
