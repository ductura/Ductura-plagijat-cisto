"""Izradjuje promet-1.pdf za demo i testove. Tekst, autori i casopis su izmisljeni.
Treba reportlab i pismo DejaVu Serif. Pokrece se rucno: python3 izradi.py"""
from pathlib import Path
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate

F = "/usr/share/fonts/truetype/dejavu/DejaVuSerif"
pdfmetrics.registerFont(TTFont("S", F + ".ttf")); pdfmetrics.registerFont(TTFont("B", F + "-Bold.ttf"))
O = ParagraphStyle("o", fontName="S", fontSize=10.5, leading=17, spaceAfter=10)
N = ParagraphStyle("n", fontName="B", fontSize=17, leading=23, spaceAfter=10)
P = ParagraphStyle("p", fontName="B", fontSize=12, leading=18, spaceBefore=8, spaceAfter=6)
p = lambda t, s=O: Paragraph(t, s)
SimpleDocTemplate(str(Path(__file__).with_name("promet-1.pdf")), pagesize=(595, 842), leftMargin=80, rightMargin=80, topMargin=80, bottomMargin=80,
                  title="Javni prijevoz i navike građana u srednje velikim gradovima", author="Horvatić, Lada; Perković, Niko", invariant=1).build([
  p("Javni prijevoz i navike građana u srednje velikim gradovima", N), p("Lada Horvatić i Niko Perković"),
  p("Sažetak", P), p("Članak opisuje kako stanovnici triju izmišljenih gradova biraju prijevozno sredstvo i što im je pri tom izboru najvažnije. Podaci su prikupljeni razgovorima na stajalištima tijekom proljeća."),
  p("Uvod", P), p("Odluka o tome hoće li netko krenuti pješice, automobilom ili tramvajem donosi se brzo i najčešće iz navike. Istraživači su stoga pratili iste kućanske putove kroz nekoliko tjedana."),
  p("Prvi razgovori pokazali su da sugovornici rijetko znaju koliko ih putovanje stoji. Znaju, međutim, koliko su puta zakasnili."),
  PageBreak(), p("Rezultati", P),
  p("Građani srednje velikih gradova sve rjeđe koriste autobus za svakodnevne odlaske na posao, a najčešći razlog koji navode jest nepouzdan vozni red. U gradovima u kojima je razmak između dvaju polazaka kraći od petnaest minuta udio putnika raste i do trećine."),
  p("Cijena karte pritom ima manju ulogu nego što se obično pretpostavlja. Ispitanici su spremni platiti skuplju kartu ako znaju da će stići na vrijeme, dok besplatan prijevoz bez pouzdanog rasporeda ne mijenja njihove navike."),
  p("Rasprava", P), p("Nalazi vrijede za tri promatrana mjesta i ne mogu se prenijeti na velike metropole. Sljedeći korak bio bi usporediti radne dane i vikende."),
])
