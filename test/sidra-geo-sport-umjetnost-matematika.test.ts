import { test } from "node:test";
import assert from "node:assert/strict";
import { domenskaSidra, domenskaSlicnost } from "../src/sidra-domene.ts";

const jaka = (t: string) => domenskaSidra(t).jaka;

test("geografija: km2, hektari, gustoća, nadmorska visina, milja", () => {
  assert.ok(jaka("površina 3.626 km2").has("3626 km2"));
  assert.ok(jaka("prostire se na 3626 četvornih kilometara").has("3626 km2"));
  assert.ok(jaka("šume pokrivaju 2,5 milijuna hektara").has("25000 km2"));
  assert.ok(!jaka("šume pokrivaju 2,5 milijuna hektara").has("2.5 mil"));
  assert.ok(jaka("68 stanovnika po četvornom kilometru").has("gustoca 68"));
  assert.ok(jaka("naseljenost 68 st./km2").has("gustoca 68"));
  assert.ok(jaka("vrh na 1.831 metar nadmorske visine").has("nadmorska 1831 m"));
  assert.ok(jaka("nadmorska visina vrha 1831 m").has("nadmorska 1831 m"));
  assert.ok(jaka("udaljeno 100 milja").has("161 km"));
  assert.ok(jaka("udaljenost 161 kilometar").has("161 km"));
  assert.ok(!jaka("2,5 milijuna hektara").has("4 km"));
});

test("geografija: protok, oborine, širina i dužina, promil, otoci", () => {
  assert.ok(jaka("protok 1.700 m3/s").has("protok 1700 m3/s"));
  assert.ok(jaka("protječe 1700 kubičnih metara u sekundi").has("protok 1700 m3/s"));
  assert.ok(jaka("oborina 1.200 mm").has("oborine 1200 mm"));
  assert.ok(!jaka("oborina 1.200 mm").has("1.2 m"));
  assert.ok(jaka("padne 1200 litara oborina po četvornom metru").has("oborine 1200 mm"));
  assert.ok(jaka("45,8° sjeverne širine").has("sirina 45.8"));
  assert.ok(jaka("širina je 45.8 stupnjeva sjeverno").has("sirina 45.8"));
  assert.ok(jaka("16,0° istočne dužine").has("duzina 16"));
  assert.ok(jaka("dužina je 16 stupnjeva istočno").has("duzina 16"));
  assert.ok(!jaka("dužina je 16 stupnjeva istočno").has("16 c"));
  assert.ok(jaka("prirast -2,3 promila").has("-2.3 promil"));
  assert.ok(jaka("prirast minus 2.3‰").has("-2.3 promil"));
  assert.ok(jaka("718 otoka").has("718 otok"));
  assert.ok(jaka("broj otoka i otočića u arhipelagu iznosi 718").has("718 otok"));
  assert.ok(jaka("dubina jezera 74 m").has("74 m"));
});

test("kineziologija: VO2max, tempo, trajanje, 1RM, HRmax, BMI", () => {
  assert.ok(jaka("primitak kisika 52 ml/kg/min").has("vo2max 52"));
  assert.ok(jaka("VO2max je 52").has("vo2max 52"));
  assert.ok(jaka("52 mililitra po kilogramu u minuti").has("vo2max 52"));
  assert.ok(jaka("tempo 4:30 po kilometru").has("tempo 270 s/km"));
  assert.ok(jaka("četiri minute i trideset sekundi po kilometru").has("tempo 270 s/km"));
  assert.ok(!jaka("četiri minute i trideset sekundi po kilometru").has("4 minuta"));
  assert.ok(jaka("maraton za 2:15:30").has("trajanje 8130 s"));
  assert.ok(jaka("2 sata, 15 minuta i 30 sekundi").has("trajanje 8130 s"));
  assert.ok(jaka("85 posto maksimalnog opterećenja (1RM)").has("1rm 85 posto"));
  assert.ok(jaka("85% od jednog maksimalnog ponavljanja").has("1rm 85 posto"));
  assert.ok(jaka("75 posto maksimalne srčane frekvencije").has("hrmax 75 posto"));
  assert.ok(jaka("75% HRmax").has("hrmax 75 posto"));
  assert.ok(jaka("indeks tjelesne mase 23,4 kg/m2").has("bmi 23.4"));
  assert.ok(jaka("BMI je 23.4").has("bmi 23.4"));
  assert.ok(!jaka("BMI je 23.4").has("datum 23.4"));
});

test("kineziologija: serije, rezultat, golovi, kcal, koraci, mast", () => {
  assert.ok(jaka("4 serije po 12 ponavljanja").has("serije 4x12"));
  assert.ok(jaka("propisano 4x12 ponavljanja").has("serije 4x12"));
  assert.ok(jaka("rezultatom 27:24").has("rezultat 27:24"));
  assert.ok(jaka("rezultat je bio 27 prema 24").has("rezultat 27:24"));
  assert.ok(!jaka("rezultat je bio 27 prema 24").has("tlak 27/24"));
  assert.ok(jaka("3 gola i 2 asistencije").has("3 gol"));
  assert.ok(jaka("tri pogotka i dvije asistencije").has("2 asistencija"));
  assert.ok(jaka("potroši 850 kcal").has("850 kcal"));
  assert.ok(jaka("potrošnja 850 kilokalorija").has("850 kcal"));
  assert.ok(jaka("broj koraka dnevno iznosi 12 tisuća").has("12000 korak"));
  assert.ok(!jaka("udio tjelesne masti 12,5 posto").has("udio trzista 12.5 posto"));
  // "Traje 25 minuta" zadržava sidro minuta za parafrazu bez traje.
  assert.ok(jaka("pažnja traje oko 25 minuta").has("25 minuta"));
  assert.ok(jaka("pažnja traje oko 25 minuta").has("trajanje 1500 s"));
});

test("umjetnost: inč, metronom, trajanje filma, posjetitelji, mjera", () => {
  assert.ok(jaka("platno široko 48 inča").has("122 cm"));
  assert.ok(jaka("širina platna 122 cm").has("122 cm"));
  assert.ok(jaka("132 udarca u minuti").has("132 bpm"));
  assert.ok(jaka("tempo 132 BPM").has("132 bpm"));
  assert.ok(jaka("film traje 142 minute").has("trajanje 8520 s"));
  assert.ok(jaka("trajanje 2 sata i 22 minute").has("trajanje 8520 s"));
  assert.ok(jaka("trajanje 2 sata i 22 minute").has("142 minuta"));
  assert.ok(jaka("broj posjetitelja izložbe iznosio je 45 tisuća").has("45000 posjetitelj"));
  assert.ok(jaka("u mjeri 3/4").has("mjera 3/4"));
  assert.ok(jaka("tročetvrtinska mjera").has("mjera 3/4"));
  assert.ok(!jaka("tročetvrtinska mjera").has("25 posto"));
});

test("umjetnost: poluton, stranice, stih i strofa, megapiksel, dpi", () => {
  assert.ok(jaka("7 polutonova").has("7 poluton"));
  assert.ok(jaka("sedam polustepena").has("7 poluton"));
  assert.ok(jaka("roman ima 384 stranice").has("384 stranica"));
  assert.ok(jaka("14 stihova u 4 strofe").has("14 stih"));
  assert.ok(jaka("četrnaest stihova u četiri strofe").has("4 strofa"));
  assert.ok(jaka("orkestar od 85 glazbenika").has("85 glazbenik"));
  assert.ok(jaka("24 megapiksela").has("24 mp"));
  assert.ok(jaka("senzor ima 24 MP").has("24 mp"));
  assert.ok(jaka("300 dpi").has("300 dpi"));
  assert.ok(jaka("300 točaka po inču").has("300 dpi"));
  assert.ok(!jaka("300 točaka po inču").has("762 cm"));
});

test("matematika: vjerojatnost, omjer, radijan, cm2, x, log", () => {
  assert.ok(jaka("vjerojatnost iznosi 3/8").has("37.5 posto"));
  assert.ok(jaka("vjerojatnost bacanja šestice 1/6").has("16.7 posto"));
  assert.ok(jaka("omjer stranica pravokutnika iznosi 3:2").has("omjer 3:2"));
  assert.ok(jaka("stranice u omjeru tri prema dva").has("omjer 3:2"));
  assert.ok(jaka("π radijana").has("3.14 radijan"));
  assert.ok(jaka("3,14 radijana").has("180 stupanj"));
  assert.ok(jaka("površina 36 cm2").has("36 cm2"));
  assert.ok(jaka("36 četvornih centimetara").has("36 cm2"));
  assert.ok(jaka("stranica od šest centimetara").has("6 cm"));
  assert.ok(jaka("rješenje je x = 7").has("x=7"));
  assert.ok(jaka("nepoznanica iznosi sedam").has("x=7"));
  assert.ok(jaka("logaritam od 1000 po bazi 10 iznosi 3").has("log 10 1000=3"));
  assert.ok(jaka("log10(1000) = 3").has("log 10 1000=3"));
  assert.ok(!jaka("log10(1000) = 3").has("10000"));
});

test("matematika: diferencija, matrica, elementi, korijen, derivacija", () => {
  assert.ok(jaka("diferencija d = 4").has("diferencija 4"));
  assert.ok(jaka("razlika susjednih članova niza iznosi četiri").has("diferencija 4"));
  assert.ok(jaka("3 retka i 4 stupca").has("matrica 3x4"));
  assert.ok(jaka("dimenzije matrice su 3x4").has("matrica 3x4"));
  assert.ok(jaka("skup ima 128 elemenata").has("128 element"));
  assert.ok(jaka("kardinalnost skupa iznosi 128").has("128 element"));
  assert.ok(jaka("korijen od 144 iznosi 12").has("korijen 144=12"));
  assert.ok(jaka("√144 = 12").has("korijen 144=12"));
  assert.ok(jaka("derivacija u točki x=2 iznosi 12").has("derivacija 12"));
  assert.ok(jaka("nagib tangente pri x = 2 jednak je 12").has("derivacija 12"));
});

test("parafraze novih tema iznad praga, drugi rad ispod", () => {
  const par = domenskaSlicnost(
    "Maksimalni primitak kisika sportaša iznosi 52 ml/kg/min.",
    "VO2max sportaša je 52 mililitra po kilogramu u minuti.");
  assert.ok(par.postotak >= 40, String(par.postotak));
  const drugi = domenskaSlicnost(
    "Maksimalni primitak kisika sportaša iznosi 52 ml/kg/min.",
    "Treneri naglašavaju važnost zagrijavanja prije treninga.");
  assert.ok(drugi.postotak < 40, String(drugi.postotak));
});
