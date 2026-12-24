import { test } from "node:test";
import assert from "node:assert/strict";
import {
  domenskaSidra, domenskaSlicnost, ocistiPredmemorijuSidara,
} from "../src/sidra-domene.ts";
import { usporediVektore } from "../src/semantika.ts";
import {
  PredmemorijaVektora, vektoriUzPredmemoriju,
} from "../src/predmemorija.ts";

const jaka = (t: string) => domenskaSidra(t).jaka;

test("biologija: mikrometar, parovi baza, puls, sat i pol", () => {
  assert.ok(jaka("bakterija dugačka 2 µm").has("2 um"));
  assert.ok(jaka("duljina od dva mikrometra").has("2 um"));
  assert.ok(jaka("3 milijarde parova baza").has("3 mlrd par baza"));
  assert.ok(jaka("3 mlrd. parova baza").has("3 mlrd par baza"));
  assert.ok(jaka("srce kuca 72 puta u minuti").has("72 bpm"));
  assert.ok(jaka("puls od 72 otkucaja u minuti").has("72 bpm"));
  assert.ok(jaka("dijeli se svakih sat i pol").has("90 minuta"));
  assert.ok(jaka("dijeli se svakih 90 minuta").has("90 minuta"));
  assert.ok(jaka("46 kromosoma").has("46 kromosom"));
  assert.ok(jaka("populacija od 120 jedinki").has("120 jedinka"));
});

test("kemija: mol/L, g/mol, pH, ml i mg, znanstveni zapis", () => {
  assert.ok(jaka("koncentracija 0,5 mol/L").has("0.5 mol/l"));
  assert.ok(jaka("0.5 mola po litri").has("0.5 mol/l"));
  assert.ok(jaka("molarna masa 180 g/mol").has("180 g/mol"));
  assert.ok(jaka("180 grama po molu").has("180 g/mol"));
  assert.ok(jaka("pH vrijednost 7,4").has("ph 7.4"));
  assert.ok(jaka("pH 7.4 krvi").has("ph 7.4"));
  assert.ok(jaka("500 ml vode").has("0.5 l"));
  assert.ok(jaka("pola litre vode").has("0.5 l"));
  assert.ok(jaka("masa 250 mg").has("0.25 g"));
  assert.ok(jaka("težio 0,25 grama").has("0.25 g"));
  assert.ok(jaka("6,02×10^23 čestica").has("6.02e23"));
  assert.ok(jaka("6.02e23 čestica").has("6.02e23"));
  assert.ok(jaka("890 kJ energije").has("890 kj"));
  assert.ok(jaka("890 kilodžula energije").has("890 kj"));
  assert.ok(jaka("25 stupnjeva Celzijevih").has("25 c"));
  assert.ok(!jaka("25 stupnjeva Celzijevih").has("25 stupanj"));
  assert.ok(jaka("nagib od 25 stupnjeva").has("25 stupanj"));
});

test("fizika: m/s i km/h, m/s2, njutn, om, miliamper, kelvin, eV", () => {
  assert.ok(jaka("brzina 30 m/s").has("108 km/h"));
  assert.ok(jaka("brzina 108 km/h").has("108 km/h"));
  assert.ok(jaka("ubrzanje 9,81 m/s2").has("9.81 m/s2"));
  assert.ok(jaka("9.81 metara u sekundi na kvadrat").has("9.81 m/s2"));
  assert.ok(jaka("sila od 50 N").has("50 n"));
  assert.ok(jaka("pedeset njutna").has("50 n"));
  assert.ok(jaka("otpor 220 Ω").has("220 ohm"));
  assert.ok(jaka("otpor od 220 oma").has("220 ohm"));
  assert.ok(jaka("struja 500 mA").has("0.5 a"));
  assert.ok(jaka("struja od 0,5 ampera").has("0.5 a"));
  assert.ok(jaka("frekvencija 50 Hz").has("50 hz"));
  assert.ok(jaka("50 herca").has("50 hz"));
  assert.ok(jaka("650 nm").has("650 nm"));
  assert.ok(jaka("650 nanometara").has("650 nm"));
  assert.ok(jaka("0 °C").has("273 k"));
  assert.ok(jaka("273 kelvina").has("273 k"));
  assert.ok(jaka("273 kelvina").has("0 c"));
  assert.ok(jaka("energija 3,2 eV").has("3.2 ev"));
  assert.ok(jaka("3.2 elektronvolta").has("3.2 ev"));
  assert.ok(jaka("300.000 km/s").has("300000 km/s"));
  assert.ok(jaka("300000 kilometara u sekundi").has("300000 km/s"));
});

test("informatika: GB i MB, Mb/s, ms, složenost, razlučivost", () => {
  assert.ok(jaka("datoteka od 2 GB").has("2000 mb"));
  assert.ok(jaka("veličina 2000 MB").has("2000 mb"));
  assert.ok(jaka("16 gigabajta memorije").has("16000 mb"));
  assert.ok(jaka("prijenos 100 Mb/s").has("100 mb/s"));
  assert.ok(jaka("100 megabita u sekundi").has("100 mb/s"));
  assert.ok(!jaka("prijenos 100 Mb/s").has("100 mb"));
  assert.ok(jaka("odgovara za 120 ms").has("120 ms"));
  assert.ok(jaka("120 milisekundi").has("120 ms"));
  assert.ok(jaka("složenost O(n log n)").has("slozenost o(n log n)"));
  assert.ok(jaka("razlučivost 1920x1080 piksela").has("razlucivost 1920x1080"));
  assert.ok(jaka("1920 × 1080 piksela").has("razlucivost 1920x1080"));
  assert.ok(jaka("50.000 aktivnih korisnika").has("50000 korisnik"));
  assert.ok(jaka("50 tisuća korisnika").has("50000 korisnik"));
  assert.ok(jaka("8 jezgri").has("8 jezgra"));
  assert.ok(jaka("12.000 redaka koda").has("12000 redak"));
  assert.ok(jaka("najmanje 12 znakova").has("12 znak"));
});

test("parafraza novih tema iznad praga, drugi rad ispod", () => {
  const b = domenskaSlicnost(
    "Bakterija je dugačka 2 µm i vidljiva tek pod mikroskopom.",
    "Duljina bakterije iznosi dva mikrometra, pa se vidi samo mikroskopom.");
  assert.ok(b.postotak >= 40, String(b.postotak));
  const k = domenskaSlicnost(
    "Masa uzorka iznosila je 250 mg.", "Uzorak je težio 0,25 grama.");
  assert.ok(k.postotak >= 40, String(k.postotak));
  const f = domenskaSlicnost(
    "Struja kroz krug iznosi 500 mA.", "Kroz krug teče struja od 0,5 ampera.");
  assert.ok(f.postotak >= 40, String(f.postotak));
  const i = domenskaSlicnost(
    "Datoteka zauzima 2 GB prostora na disku.",
    "Veličina datoteke na disku je 2000 MB.");
  assert.ok(i.postotak >= 40, String(i.postotak));
  const drugi = domenskaSlicnost(
    "Datoteka zauzima 2 GB prostora na disku.",
    "Tipkovnice s mehaničkim prekidačima glasnije su.");
  assert.ok(drugi.postotak < 40, String(drugi.postotak));
});

test("predmemorija sidara: isti rezultat, kopija se smije mijenjati", () => {
  ocistiPredmemorijuSidara();
  const a = domenskaSidra("tlak 120/80 i 50 Hz");
  a.jaka.add("lazno sidro");
  const b = domenskaSidra("tlak 120/80 i 50 Hz");
  assert.ok(b.jaka.has("50 hz"));
  assert.ok(!b.jaka.has("lazno sidro"));
});

test("usporedba vektora u jednom prolazu daje isti rezultat", () => {
  const a = [[1, 0], [0, 1], [0.6, 0.8]];
  const b = [[0.99, 0.01], [0.7, 0.7]];
  const r = usporediVektore(a, b);
  assert.equal(r.najjaciPar?.indeksA, 0);
  assert.equal(r.parovi.length, 3);
  assert.ok(r.prosjekNajboljih > 0.7 && r.prosjekNajboljih <= 1);
  assert.equal(usporediVektore(a, []).prosjekNajboljih, 0);
  assert.equal(usporediVektore([[0, 0]], b).prosjekNajboljih, 0);
});

test("duplikati rečenica embeddiraju se jednom", async () => {
  const pred = new PredmemorijaVektora();
  let poziva = 0;
  const embed = async (popis: string[]) => {
    poziva += popis.length;
    return popis.map((r) => [r.length, 1]);
  };
  const v = await vektoriUzPredmemoriju(pred,
    ["Prva rečenica.", "Druga rečenica.", "Prva rečenica.", "prva  rečenica."],
    embed, 8);
  assert.equal(poziva, 2);
  assert.deepEqual(v[0], v[2]);
  assert.deepEqual(v[0], v[3]);
  const v2 = await vektoriUzPredmemoriju(pred, ["Prva rečenica."], embed, 8);
  assert.equal(poziva, 2);
  assert.deepEqual(v2[0], v[0]);
});
