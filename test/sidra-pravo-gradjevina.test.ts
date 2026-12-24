import { test } from "node:test";
import assert from "node:assert/strict";
import { domenskaSidra, domenskaSlicnost } from "../src/sidra-domene.ts";

const jaka = (t: string) => domenskaSidra(t).jaka;

test("članak i stavak u oba zapisa", () => {
  assert.ok(jaka("prema čl. 45. st. 2. žalba").has("cl45st2"));
  assert.ok(jaka("članak 45 stavak 2 propisuje").has("cl45st2"));
});

test("mjesec dana i godina dana", () => {
  assert.ok(jaka("otkazni rok od mjesec dana").has("30 dan"));
  assert.ok(jaka("otkazni rok od 30 dana").has("30 dan"));
  assert.ok(jaka("osuđen na godinu dana zatvora").has("1 godina"));
  assert.ok(jaka("uvjetna osuda od 1 godine").has("1 godina"));
});

test("otpremnina u plaćama, broj nije susjedan", () => {
  assert.ok(jaka("otpremnina u visini tri prosječne mjesečne plaće").has("3 placa"));
  assert.ok(jaka("otpremnina od 3 prosječne plaće").has("3 placa"));
});

test("centimetar i metar isti su podatak", () => {
  assert.ok(jaka("dubina od 1,2 metra").has("1.2 m"));
  assert.ok(jaka("dubina od 120 cm").has("1.2 m"));
  assert.ok(jaka("hodnik širok 1,5 metar").has("1.5 m"));
  assert.ok(jaka("hodnik širok 150 cm").has("1.5 m"));
});

test("m2, m3, kvadratni i kubični metri, i broj riječju", () => {
  assert.ok(jaka("površina od 120 m2").has("120 m2"));
  assert.ok(jaka("120 kvadratnih metara").has("120 m2"));
  assert.ok(jaka("balkon od šest kvadratnih metara").has("6 m2"));
  assert.ok(jaka("utrošeno 450 m3 betona").has("450 m3"));
  assert.ok(jaka("450 kubičnih metara betona").has("450 m3"));
});

test("inženjerske jedinice: kPa, kN/m2, W/m2K, kg/m3, kWh/m2, €/m2", () => {
  assert.ok(jaka("nosivost tla 200 kPa").has("200 kpa"));
  assert.ok(jaka("tlo nosi 200 kilopaskala").has("200 kpa"));
  assert.ok(jaka("opterećenje 5 kN/m2").has("5 kn/m2"));
  assert.ok(jaka("pet kilonjutna po kvadratnom metru").has("5 kn/m2"));
  assert.ok(jaka("U-vrijednost 0,24 W/m2K").has("0.24 w/m2k"));
  assert.ok(jaka("armatura 120 kg/m3").has("120 kg/m3"));
  assert.ok(jaka("120 kg po kubičnom metru armature").has("120 kg/m3"));
  assert.ok(jaka("troši 45 kWh/m2 godišnje").has("45 kwh/m2"));
  assert.ok(jaka("45 kilovatsati po kvadratnom metru").has("45 kwh/m2"));
  assert.ok(jaka("cijena 2800 €/m2").has("2800 eur/m2"));
  assert.ok(jaka("2.800 eura po kvadratu").has("2800 eur/m2"));
});

test("stupanj nagiba nije temperatura, beton nije krvni tlak", () => {
  assert.ok(jaka("nagib od 35 stupnjeva").has("35 stupanj"));
  assert.ok(jaka("krov nagnut 35°").has("35 stupanj"));
  assert.ok(!jaka("voda od 60 °C").has("60 stupanj"));
  assert.ok(jaka("beton C30/37").has("beton c30/37"));
  assert.ok(!jaka("beton C30/37").has("tlak 30/37"));
  assert.ok(jaka("tlak 120/80").has("tlak 120/80"));
});

test("dimenzije, etaža, parkirno mjesto, razredi, koeficijent", () => {
  assert.ok(jaka("prozor 1,5 x 1,2 metra").has("dimenzija 150x120cm"));
  assert.ok(jaka("otvor 150x120 cm").has("dimenzija 150x120cm"));
  assert.ok(jaka("zgrada od 4 etaže").has("4 kat"));
  assert.ok(jaka("jedno parkirno mjesto").has("1 parkirno mjesto"));
  assert.ok(jaka("jedno mjesto za parkiranje").has("1 parkirno mjesto"));
  assert.ok(jaka("energetskog razreda B").has("energetski razred b"));
  assert.ok(jaka("objekta razreda B").has("energetski razred b"));
  assert.ok(jaka("koeficijent izgrađenosti parcele iznosi 0,4").has("40 posto"));
  assert.ok(!jaka("koeficijent prolaska topline je 0,24").has("24 posto"));
});

test("parafraza prava, građevine i arhitekture iznad praga, drugi rad ispod", () => {
  const p = domenskaSlicnost(
    "Ugovor se može raskinuti uz otkazni rok od mjesec dana.",
    "Raskid ugovora moguć je uz otkazni rok od 30 dana.");
  assert.ok(p.postotak >= 40, String(p.postotak));
  const g = domenskaSlicnost(
    "Temelji se izvode na dubini od 1,2 metra ispod terena.",
    "Dubina temeljenja je 120 cm ispod razine terena.");
  assert.ok(g.postotak >= 40, String(g.postotak));
  const a = domenskaSlicnost(
    "Svijetla visina stropa u dnevnom boravku je 2,7 metara.",
    "Strop dnevnog boravka visok je 270 cm.");
  assert.ok(a.postotak >= 40, String(a.postotak));
  const drugi = domenskaSlicnost(
    "Temelji se izvode na dubini od 1,2 metra ispod terena.",
    "Kiša može zaustaviti radove na više dana.");
  assert.ok(drugi.postotak < 40, String(drugi.postotak));
});
