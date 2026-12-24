import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizirajDijalekt, kanonizirajJat, korijeniDijalekt,
  udaljenostUredjivanja, fuzzyKorijeni, sidraTeksta, usporediSidra,
  ocistiSeminarski, pokrivenostVektora, procjenaDugogRada,
} from "../src/dugi-rad.ts";
import { podijeliRecenice } from "../src/semantika.ts";
// @ts-ignore bench skup nema tipove
import { slucajevi } from "../bench/skup-seminarski.mjs";

const STANDARD =
  "Studenti često ne znaju gdje je mjesto za učenje, a vrijeme im brzo " +
  "prolazi. Dijete i čovjek uvijek poslije nastave idu kući, a mlijeko " +
  "i kruh kupuju u trgovini.";
const CAKAVSKI =
  "Studenti cesto ne znaju di je misto za ucenje, a vrime im brzo " +
  "prolazi. Dite i covik uvik posli nastave idu kuci, a mliko i kruh " +
  "kupuju u trgovini.";
const KAJKAVSKI_EKAVSKI =
  "Studenti cesto ne znaju gde je mesto za ucenje, a vreme im brzo " +
  "prolazi. Dete i covek uvek posle nastave idu hizi, a mleko i hleb " +
  "kupuju u trgovini.";

test("dijalekt: standard, čakavski i kajkavsko-ekavski daju iste korijene", () => {
  assert.deepEqual(korijeniDijalekt(CAKAVSKI), korijeniDijalekt(STANDARD));
  assert.deepEqual(korijeniDijalekt(KAJKAVSKI_EKAVSKI),
    korijeniDijalekt(STANDARD));
  assert.equal(kanonizirajJat("vrijeme"), "vreme");
  assert.equal(kanonizirajJat("mjesto"), "mesto");
  assert.equal(kanonizirajJat("pjesma"), "pesma");
  assert.match(normalizirajDijalekt("Kaj je to, zakaj?"), /sto je to, zasto/);
});

test("tipfeleri: fuzzy korijeni hvataju pogreške, kratke riječi ne", () => {
  assert.equal(udaljenostUredjivanja("prolazi", "prolzai"), 1);
  assert.equal(udaljenostUredjivanja("trgovina", "trgovina"), 0);
  assert.ok(udaljenostUredjivanja("student", "nastavnik") > 2);
  const typo = STANDARD.replace("prolazi", "prolzai")
    .replace("trgovini", "trgvoini").replace("vrijeme", "vrijmee");
  const r = fuzzyKorijeni(korijeniDijalekt(STANDARD), korijeniDijalekt(typo));
  assert.equal(r.pokrivenostA, 1);
  assert.ok(r.fuzzy >= 2);
  // Kratke riječi s jednom pogreškom ne spajaju se: rad nije red.
  const kratke = fuzzyKorijeni(["rad", "grad"], ["red", "grad"]);
  assert.equal(kratke.tocnih, 1);
  assert.equal(kratke.fuzzy, 0);
});

test("sidra: brojevi, postotak, brojevi riječima i imena", () => {
  const a = sidraTeksta(
    "U Zagrebu je 2024. godine 62,5 posto studenata koristilo sustav, " +
    "a Srce je objavilo trideset izvješća.");
  const b = sidraTeksta(
    "Sustav je u Zagrebu 2024. godine rabilo 62,5 % polaznika, " +
    "a Srce je objavilo 30 izvješća.");
  assert.deepEqual(new Set(a), new Set(b));
  const u = usporediSidra(
    "U Zagrebu je 2024. godine 62,5 posto studenata koristilo sustav.",
    "Sasvim drugi tekst bez brojeva i imena o vrtlarstvu i biljkama.");
  assert.equal(u.zajednickih, 0);
});

test("čišćenje seminarskog: naslovnica, sadržaj i literatura van, tijelo ostaje", () => {
  const rad = [
    "Sveučilište u Zagrebu", "Fakultet političkih znanosti",
    "Seminarski rad", "Pravila o umjetnoj inteligenciji",
    "Mentor: prof. dr. sc. Ivan Horvat", "Student: Ana Kovač", "",
    "Sadržaj", "1. Uvod .... 2", "Popis literature .... 10", "",
    "1. Uvod",
    "Studenti pišu radove o umjetnoj inteligenciji i pravilima fakulteta.",
    "Nastavnici ocjenjuju autorstvo prema dokazu nastanka teksta.", "",
    "Popis literature",
    "Horvat, I. (2024). Pravila. Zagreb: Školska knjiga.",
  ].join("\n");
  const r = ocistiSeminarski(rad);
  assert.match(r.tijelo, /Studenti pišu radove/);
  assert.match(r.tijelo, /Nastavnici ocjenjuju/);
  assert.doesNotMatch(r.tijelo, /Horvat|Naslov|Sadržaj|Školska/);
  assert.equal(r.imaBibliografiju, true);
  assert.ok(r.uklonjenoRedaka >= 8);
});

test("podjela rečenica: kratice i redni brojevi ne lome rečenicu", () => {
  const r = podijeliRecenice(
    "Prof. dr. sc. Horvat je 2024. godine objavio rad o pravilima. " +
    "I. Kovač ga je citirala, npr. u uvodu svog seminarskog rada.");
  assert.equal(r.length, 2);
  assert.match(r[0], /2024\. godine/);
});

test("pokrivenost vektora: premještanje i umetanje bez razrjeđivanja", () => {
  const jedinicni = (i: number) =>
    Array.from({ length: 8 }, (_, j) => (j === i ? 1 : 0));
  const baza = [0, 1, 2, 3, 4].map(jedinicni);
  const rijeci = [10, 10, 10, 10, 10];
  // Isti skup rečenica obrnutim redom: pokrivenost puna, premještenost visoka.
  const premjesteno = pokrivenostVektora(
    [...baza].reverse(), baza, rijeci);
  assert.equal(premjesteno.pokrivenostRijeci, 1);
  assert.ok(premjesteno.premjestenost > 0.9);
  assert.equal(premjesteno.najduljiSegmentRecenica, 5);
  // Dvije kopirane i tri vlastite rečenice: pokrivenost 40 posto.
  const umetnuto = pokrivenostVektora(
    [baza[0], jedinicni(5), baza[1], jedinicni(6), jedinicni(7)],
    baza, rijeci);
  assert.equal(umetnuto.pokrivenostRijeci, 0.4);
  assert.ok(umetnuto.udioIzvora <= 0.4);
});

test("procjena dugog rada na seminarskom skupu bez modela", () => {
  const svi = slucajevi();
  const prosjekVrste = (vrsta: string) => {
    const rs = svi.filter((s: any) => s.vrsta === vrsta);
    return rs.reduce((z: number, s: any) =>
      z + procjenaDugogRada(s.rad, s.izvor).procjenaPostotak, 0) / rs.length;
  };
  assert.ok(prosjekVrste("doslovno") > 95);
  assert.ok(prosjekVrste("premjesteno") > 95);
  assert.ok(prosjekVrste("parafraza 3 koraka") > 85);
  assert.ok(prosjekVrste("dijalekt cakavski") > 95);
  assert.ok(prosjekVrste("tipfeleri 15 posto") > 90);
  const umetnuto = prosjekVrste("umetnuto 20 posto blok");
  assert.ok(umetnuto > 15 && umetnuto < 40, `umetnuto ${umetnuto}`);
  const kombinirano = prosjekVrste("kombinirano");
  assert.ok(kombinirano > 55 && kombinirano < 90,
    `kombinirano ${kombinirano}`);
  assert.ok(prosjekVrste("drugi rad ista tema") < 15);
  assert.ok(prosjekVrste("drugi rad druga tema") < 10);
});
