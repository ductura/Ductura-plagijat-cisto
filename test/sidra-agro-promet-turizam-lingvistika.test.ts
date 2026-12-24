import { test } from "node:test";
import assert from "node:assert/strict";
import { domenskaSidra, domenskaSlicnost } from "../src/sidra-domene.ts";

const jaka = (t: string) => domenskaSidra(t).jaka;

test("agronomija: t/ha, kg/ha, biljke, navodnjavanje, KS, hektar", () => {
  assert.ok(jaka("prinos 6,5 t/ha").has("6.5 t/ha"));
  assert.ok(jaka("po hektaru se ubere šest i pol tona pšenice").has("6.5 t/ha"));
  assert.ok(jaka("180 kg sjemena po hektaru").has("180 kg/ha"));
  assert.ok(jaka("po hektaru se sije 0,18 tona sjemena").has("180 kg/ha"));
  assert.ok(jaka("65.000 biljaka po hektaru").has("6.5 biljka/m2"));
  assert.ok(jaka("na četvornom metru raste 6,5 biljaka").has("6.5 biljka/m2"));
  assert.ok(jaka("navodnjavanjem se dodaje 400 m3 vode po hektaru").has("navodnjavanje 40 mm"));
  assert.ok(jaka("navodnjavanje donosi 40 mm vode").has("navodnjavanje 40 mm"));
  assert.ok(jaka("traktor od 110 KS").has("81 kw"));
  assert.ok(jaka("gospodarstvo obrađuje 25 hektara").has("250000 m2"));
  assert.ok(!jaka("gospodarstvo obrađuje 25 hektara").has("0 km2"));
  assert.ok(jaka("doza 1,5 l/ha").has("1.5 l/ha"));
  assert.ok(jaka("po hektaru se prska 1,5 litara pripravka").has("1.5 l/ha"));
});

test("agronomija: humus, prirast, vlaga, protein nije mast", () => {
  assert.ok(jaka("udio humusa 3,2 posto").has("humus 3.2 posto"));
  assert.ok(jaka("organska tvar čini 3.2% tla").has("humus 3.2 posto"));
  assert.ok(jaka("dnevni prirast 900 grama").has("prirast 0.9 kg"));
  assert.ok(jaka("junad dnevno priraste 0,9 kg").has("prirast 0.9 kg"));
  assert.ok(jaka("vlaga zrna 14 posto").has("vlaga 14 posto"));
  assert.ok(jaka("sadržaj proteina 12,5 posto").has("protein 12.5 posto"));
  assert.ok(jaka("125 grama proteina po kilogramu").has("protein 12.5 posto"));
  // Generički postotak u specifičnom kontekstu briše se, pa protein
  // i tjelesna mast ne dijele sidro.
  assert.ok(!jaka("sadržaj proteina 12,5 posto").has("12.5 posto"));
  assert.ok(jaka("udio tjelesne masti 12,5 posto").has("mast 12.5 posto"));
  assert.ok(!jaka("udio tjelesne masti 12,5 posto").has("12.5 posto"));
});

test("promet: potrošnja, četvrt sata, nosivost, polasci, emisija", () => {
  assert.ok(jaka("potrošnja 6,5 l/100 km").has("potrosnja 6.5 l/100km"));
  assert.ok(!jaka("potrošnja 6,5 l/100 km").has("100 km"));
  assert.ok(jaka("automobil troši 6,5 litara na sto kilometara").has("potrosnja 6.5 l/100km"));
  assert.ok(jaka("vlak kasni četvrt sata").has("15 minuta"));
  assert.ok(jaka("nosivost 24 tone").has("24 t"));
  assert.ok(jaka("kamion prevozi 24.000 kg tereta").has("24 t"));
  assert.ok(jaka("autobus polazi svakih 12 minuta").has("polasci 5/h"));
  assert.ok(jaka("u satu ima pet polazaka autobusa").has("polasci 5/h"));
  assert.ok(jaka("emisija 120 g/km").has("emisija 120 g/km"));
  assert.ok(jaka("vozilo ispušta 120 grama CO2 po kilometru").has("emisija 120 g/km"));
});

test("promet: pruga, putnici, milijuni, čvor", () => {
  assert.ok(jaka("pruga je duga 180.000 metara").has("180 km"));
  assert.ok(jaka("kapacitet 500 putnika").has("500 putnik"));
  assert.ok(jaka("trajekt prima petsto putnika").has("500 putnik"));
  assert.ok(jaka("3,5 milijuna putnika").has("3500000 putnik"));
  assert.ok(!jaka("3,5 milijuna putnika").has("3.5 mil"));
  assert.ok(jaka("brzina od 18 čvorova").has("33 km/h"));
});

test("turizam: soba, ležaj, popunjenost, noćenje, ocjena, zvjezdica", () => {
  assert.ok(jaka("hotel ima 120 soba").has("120 soba"));
  assert.ok(jaka("hotel raspolaže sa stotinu dvadeset soba").has("120 soba"));
  assert.ok(jaka("hotel ima 240 kreveta").has("240 lezaj"));
  assert.ok(jaka("kapacitet 240 ležajeva").has("240 lezaj"));
  assert.ok(jaka("popunjenost hotela 78 posto").has("popunjenost 78 posto"));
  assert.ok(jaka("zauzetost kapaciteta je 78%").has("popunjenost 78 posto"));
  assert.ok(jaka("gost ostaje 4,2 noćenja").has("zadrzavanje 4.2"));
  assert.ok(jaka("prosječno zadržavanje iznosi 4.2 dana").has("zadrzavanje 4.2"));
  assert.ok(jaka("2,5 milijuna noćenja").has("2500000 nocenje"));
  assert.ok(jaka("broj noćenja iznosi 2.500.000").has("2500000 nocenje"));
  assert.ok(jaka("plaža je 300 metara od hotela").has("300 m"));
  assert.ok(jaka("hotel je od plaže 0,3 km").has("300 m"));
  assert.ok(jaka("prosječna ocjena 4,7 od 5").has("ocjena 4.7/5"));
  assert.ok(jaka("gosti ocjenjuju s 4.7/5").has("ocjena 4.7/5"));
  assert.ok(jaka("hotel ima četiri zvjezdice").has("4 zvjezdica"));
});

test("turizam: dolasci i sezona nisu generički postotak i mjeseci", () => {
  assert.ok(jaka("gosti čine trećinu dolazaka").has("dolasci 33 posto"));
  assert.ok(jaka("Nijemci čine 33 posto dolazaka").has("dolasci 33 posto"));
  assert.ok(!jaka("Nijemci čine 33 posto dolazaka").has("33 posto"));
  assert.ok(jaka("sezona kupanja traje šest mjeseci").has("sezona 6 mjesec"));
  assert.ok(jaka("kupališna sezona traje pola godine").has("sezona 6 mjesec"));
  assert.ok(!jaka("sezona kupanja traje šest mjeseci").has("6 mjesec"));
});

test("lingvistika: riječ, slovo, slog, naglasak, samoglasnik, padež", () => {
  assert.ok(jaka("korpus sadrži 2 milijuna riječi").has("2000000 rijec"));
  assert.ok(jaka("u korpusu je 2.000.000 pojavnica").has("2000000 rijec"));
  assert.ok(jaka("abeceda ima 30 slova").has("30 slovo"));
  assert.ok(jaka("pismo se sastoji od trideset slova").has("30 slovo"));
  assert.ok(jaka("riječ ima tri sloga").has("3 slog"));
  assert.ok(jaka("riječ je trosložna").has("3 slog"));
  assert.ok(jaka("hrvatski ima četiri naglaska").has("4 naglasak"));
  assert.ok(jaka("naglasni sustav ima 4 vrste naglaska").has("4 naglasak"));
  assert.ok(jaka("hrvatski ima pet samoglasnika").has("5 samoglasnik"));
  assert.ok(jaka("vokala je 5").has("5 samoglasnik"));
  assert.ok(jaka("sklanja se u sedam padeža").has("7 padez"));
  assert.ok(jaka("govornik rabi pet tisuća leksema").has("5000 rijec"));
});

test("lingvistika: učestalost, TTR, BLEU, govornici", () => {
  assert.ok(jaka("učestalost riječi 45 na milijun").has("ucestalost 45/milijun"));
  assert.ok(jaka("riječ se pojavljuje 45 puta na milijun riječi").has("ucestalost 45/milijun"));
  assert.ok(jaka("omjer tipova i pojavnica iznosi 0,62").has("ttr 0.62"));
  assert.ok(jaka("TTR korpusa je 0.62").has("ttr 0.62"));
  assert.ok(jaka("prijevod je postigao BLEU rezultat 42").has("bleu 42"));
  assert.ok(jaka("kvaliteta prijevoda iznosi 42 BLEU boda").has("bleu 42"));
  assert.ok(jaka("jezik ima 5,5 milijuna govornika").has("5500000 ljudi"));
  assert.ok(jaka("jezik govori 5.500.000 ljudi").has("5500000 ljudi"));
});

test("brzi put i čuvari ne gube sidra bez znamenke ni ključne riječi", () => {
  // Rečenica bez broja i okidača nema sidro.
  assert.equal(jaka("Seljaci rano ujutro obilaze polja.").size, 0);
  // Sidra bez znamenke i dalje nastaju.
  assert.ok(jaka("Algoritam ima složenost O(n log n).").has("slozenost o(n log n)"));
  assert.ok(jaka("Skladba je u tročetvrtinskoj mjeri.").has("mjera 3/4"));
  assert.ok(jaka("Prirast je minus 2.3‰.").has("-2.3 promil"));
  assert.ok(jaka("Razlika susjednih članova niza iznosi četiri.").has("diferencija 4"));
  assert.ok(jaka("Sila iznosi 50 N.").has("50 n"));
  assert.ok(jaka("Energija iznosi 50 J.").has("50 j"));
  assert.ok(jaka("Površina iznosi 25 ha.").has("250000 m2"));
});

test("predmemorija: kopija sidara ne mijenja spremljeno", () => {
  const prva = domenskaSidra("hotel ima 120 soba");
  prva.jaka.delete("120 soba");
  assert.ok(domenskaSidra("hotel ima 120 soba").jaka.has("120 soba"));
});

test("parafraze novih tema iznad praga, drugi rad ispod", () => {
  const par = domenskaSlicnost(
    "Prinos pšenice iznosi 6,5 t/ha.",
    "Po hektaru se ubere šest i pol tona pšenice.");
  assert.ok(par.postotak >= 40, String(par.postotak));
  const drugi = domenskaSlicnost(
    "Prinos pšenice iznosi 6,5 t/ha.",
    "Seljaci rano ujutro obilaze polja.");
  assert.ok(drugi.postotak < 40, String(drugi.postotak));
});
