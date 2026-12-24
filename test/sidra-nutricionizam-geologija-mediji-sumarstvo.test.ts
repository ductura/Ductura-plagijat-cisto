import { test } from "node:test";
import assert from "node:assert/strict";
import { domenskaSidra, domenskaSlicnost } from "../src/sidra-domene.ts";

const jaka = (t: string) => domenskaSidra(t).jaka;

test("nutricionizam: kcal i kJ, mast, vlakna, šećer, natrij, GI", () => {
  assert.ok(jaka("vrijednost 250 kcal").has("1046 kj"));
  assert.ok(jaka("namirnica daje 1046 kJ").has("1046 kj"));
  assert.ok(jaka("2100 kilokalorija").has("2100 kcal"));
  assert.ok(jaka("udio masti u siru 28 posto").has("mast 28 posto"));
  assert.ok(!jaka("udio masti u siru 28 posto").has("udio trzista 28 posto"));
  assert.ok(jaka("vlakna čine 9 grama").has("vlakna 9 g"));
  assert.ok(jaka("dolazi 9 g vlakana").has("vlakna 9 g"));
  // "proizvoda" sadrži roi, sidro ne smije nastati iz njega.
  assert.ok(!jaka("na sto grama proizvoda dolazi 9 g vlakana").has("roi 9"));
  assert.ok(jaka("šećer iznosi 35 grama").has("secer 35 g"));
  assert.ok(jaka("sedam žličica šećera").has("secer 35 g"));
  assert.ok(jaka("natrij iznosi 800 mg").has("natrij 800 mg"));
  assert.ok(jaka("0,8 grama natrija").has("natrij 800 mg"));
  assert.ok(jaka("glikemijski indeks iznosi 72").has("gi 72"));
  assert.ok(jaka("GI vrijednost je 72").has("gi 72"));
  assert.ok(jaka("količina riže 0,15 kg").has("150 g"));
  assert.ok(jaka("2 litre vode").has("voda 2 l"));
  assert.ok(jaka("unos vode iznosi 2000 ml").has("voda 2 l"));
});

test("geologija: Mohs, magnituda, milijuni godina, gustoća, tlak", () => {
  assert.ok(jaka("tvrdoća na Mohsovoj ljestvici iznosi 7").has("mohs 7"));
  assert.ok(jaka("tvrdoću 7 po Mohsu").has("mohs 7"));
  assert.ok(jaka("magnituda potresa 5.4").has("magnituda 5.4"));
  assert.ok(!jaka("magnituda potresa 5.4").has("datum 5.4"));
  assert.ok(jaka("stijena stara 250 milijuna godina").has("250000000 godina"));
  assert.ok(jaka("poroznost iznosi 18 posto").has("poroznost 18 posto"));
  assert.ok(jaka("pješčenjak ima 18% pora").has("poroznost 18 posto"));
  assert.ok(jaka("gustoća granita 2,7 g/cm3").has("2700 kg/m3"));
  assert.ok(jaka("tlak iznosi 300 bara").has("30000 kpa"));
  assert.ok(jaka("ležišni tlak je 30 MPa").has("30000 kpa"));
  assert.ok(jaka("ruda sadrži 4,5 posto bakra").has("bakar 4.5 posto"));
  assert.ok(jaka("0,5 kubičnih kilometara lave").has("lava 500000000 m3"));
  assert.ok(jaka("500 milijuna kubičnih metara lave").has("lava 500000000 m3"));
  assert.ok(jaka("magma zagrijana na tisuću dvjesto stupnjeva Celzijevih").has("1200 c"));
  // Nagib u stupnjevima nije temperatura, voda na stupnjevima jest.
  assert.ok(!jaka("nagib sloja iznosi 35 stupnjeva").has("35 c"));
  assert.ok(jaka("voda na 60 stupnjeva").has("60 c"));
});

test("mediji: primjerci, gledanost i share, posjetitelji, MHz", () => {
  assert.ok(jaka("naklada 45.000 primjeraka").has("45000 primjerak"));
  assert.ok(jaka("četrdeset pet tisuća primjeraka").has("45000 primjerak"));
  assert.ok(jaka("gledanost emisije 12 posto").has("gledanost 12 posto"));
  assert.ok(jaka("emisiju je gledalo 12% stanovništva").has("gledanost 12 posto"));
  assert.ok(jaka("udio u gledanosti iznosi 28 posto").has("share 28 posto"));
  assert.ok(jaka("kanal drži 28% sharea").has("share 28 posto"));
  assert.ok(!jaka("udio u gledanosti iznosi 28 posto").has("udio trzista 28 posto"));
  assert.ok(jaka("trajanje priloga iznosi 180 sekundi").has("trajanje 180 s"));
  assert.ok(jaka("2,4 milijuna posjetitelja").has("2400000 posjetitelj"));
  assert.ok(jaka("broj posjetitelja iznosi 2.400.000").has("2400000 posjetitelj"));
  assert.ok(jaka("broj pretplatnika iznosi 850.000").has("850000 pretplatnik"));
  assert.ok(jaka("emisija se emitira pet puta tjedno").has("emitiranje 5/tjedan"));
  assert.ok(jaka("tjedno se prikazuje 5 emisija").has("emitiranje 5/tjedan"));
  assert.ok(jaka("emitira na 101,3 MHz").has("frekvencija 101.3 mhz"));
  assert.ok(jaka("frekvencija iznosi 101.3 megaherca").has("frekvencija 101.3 mhz"));
  assert.ok(jaka("čitanost tjednika 18 posto").has("citanost 18 posto"));
  assert.ok(jaka("tjednik čita 18% građana").has("citanost 18 posto"));
  assert.ok(!jaka("tjednik čita 18% građana").has("18 ispitanik"));
  assert.ok(jaka("video je pregledan 1,2 milijuna puta").has("1200000 pregled"));
  assert.ok(jaka("broj pregleda videa iznosi 1.200.000").has("1200000 pregled"));
  assert.ok(jaka("broj stranica novina iznosi trideset dvije").has("32 stranica"));
});

test("šumarstvo: kubik drva, godovi, prirast, sastojina, stabala", () => {
  assert.ok(jaka("posječeno je 450 kubika drva").has("drvo 450 m3"));
  assert.ok(jaka("sječa je dala 450 m3 drva").has("drvo 450 m3"));
  assert.ok(!jaka("sječa je dala 450 m3 drva").has("450 m3"));
  assert.ok(jaka("broji se 140 godova").has("140 godina"));
  assert.ok(jaka("prirast šume iznosi 8 m3 po hektaru").has("prirast sume 8 m3/ha"));
  assert.ok(jaka("po hektaru šuma priraste 8 kubičnih metara").has("prirast sume 8 m3/ha"));
  assert.ok(jaka("udio hrasta u sastojini 45 posto").has("sastojina 45 posto"));
  assert.ok(jaka("po hektaru raste 900 stabala").has("0.09 stablo/m2"));
  assert.ok(jaka("na četvornom metru dolazi 0,09 stabala").has("0.09 stablo/m2"));
});

test("čuvar bloka ne gubi sidra, specifični postotak ne spaja teme", () => {
  // Rečenica bez ključne riječi bloka i dalje dobiva stara sidra.
  assert.ok(jaka("prinos 6,5 t/ha").has("6.5 t/ha"));
  assert.ok(jaka("hotel ima 120 soba").has("120 soba"));
  // 28 posto masti i 28 posto sharea ne dijele sidro; ocjenu i dalje
  // diže isti obrazac kratke rečenice, to je granica sadržajnog sloja.
  const par = domenskaSlicnost(
    "Udio masti u siru iznosi 28 posto.",
    "Udio u gledanosti iznosi 28 posto.");
  assert.equal(par.zajednickaSidra.length, 0);
  const parafraza = domenskaSlicnost(
    "Tlak u ležištu iznosi 300 bara.",
    "Ležišni tlak je 30 MPa.");
  assert.ok(parafraza.postotak >= 40, String(parafraza.postotak));
});
