import test from "node:test";
import assert from "node:assert/strict";
import { compare, normalizeWords } from "../src/plagijat.ts";
import { opisZapazanja, pripremiTekst } from "../src/tekst.ts";
import { dijeloviTeksta } from "../prikaz/dijelovi.js";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";

const IZVOR = "Više građana šutke čeka žestoku raspravu a žena čuva đačku torbu ispred škole čekajući bližu sjednicu odbora";
const puno = compare(IZVOR, IZVOR).similarityPercent;
const r = (t: string) => pripremiTekst(t).rijeci.map((x) => x.rijec);
const zap = (t: string) => pripremiTekst(t).zapazanja.map((z) => [z.vrsta, z.broj]);

const OBLICI: [string, string][] = [
  ["rastavljeni dijakritici", IZVOR.normalize("NFD")],
  ["nevidljivi znakovi u rijecima", IZVOR.replace(/a/g, "a\u200b")],
  ["cirilicno a, i kao samostalan veznik", IZVOR.replace(/a/g, "а")],
  ["prijelom na kraju retka", IZVOR.replace("raspravu", "ras-\npravu").replace("sjednicu", "sjed-\r\n  nicu")],
  ["meke crtice", IZVOR.replace("građana", "gra\u00adđa\u00adna")],
  ["islandsko eth umjesto đ", IZVOR.replace(/đ/g, "ð")],
  ["oznaka biljeske uz rijec", IZVOR.replace("raspravu", "raspravu¹²")],
];
for (const [ime, tekst] of OBLICI) {
  test(`isto podudaranje: ${ime}`, () => {
    assert.ok(puno > 50, String(puno));
    assert.equal(compare(tekst, IZVOR).similarityPercent, puno);
    assert.equal(compare(IZVOR, tekst).similarityPercent, puno);
  });
}

test("ligature i digrafi postaju obicna slova", () => {
  assert.deepEqual(r("oﬁcir ǆep ＡＢＣ"), ["oficir", "džep", "abc"]);
});

test("raspon pokazuje na izvornik", () => {
  const t = "Uvod: ras-\npravu i к\u200bao\u200b, kraj";
  const [, spojena, , , kraj] = pripremiTekst(t).rijeci;
  assert.equal(t.slice(spojena.pocetak, spojena.kraj), "ras-\npravu");
  assert.equal(t.slice(kraj.pocetak, kraj.kraj), "kraj");
});

test("zapazanja broje znakove i rijeci", () => {
  assert.deepEqual(zap("po\u200bvi\u200bjest grаda"), [["nevidljivi-znakovi", 2], ["slova-drugog-pisma", 1]]);
});

test("uredan tekst nema zapazanja", () => {
  for (const t of [
    IZVOR, "\ufeffUvod", "duga ri\u00adječ", "👩\u200d🔬 radi ❤\ufe0f", "gustoća ρ i ΔT, 5 μm, m²",
    "Роман Мир и рат Лава Толстоја", "naslov „Мир” u izvorniku", "ο λόγος", "č".normalize("NFD"),
  ]) assert.deepEqual(zap(t), [], t);
});

test("prava cirilica se ne preslovljava", () => {
  assert.deepEqual(r("Мир и рат"), ["мир", "и", "рат"]);
  assert.deepEqual(r("оса расе"), ["оса", "расе"]);
});

test("crtica koja nije prijelom ostaje granica rijeci", () => {
  assert.deepEqual(r("crno-bijeli"), ["crno", "bijeli"]);
  assert.deepEqual(r("crno-\n-bijeli"), ["crno", "bijeli"]);
  assert.deepEqual(r("1990-\n1995 i\n- stavka"), ["1990", "1995", "i", "stavka"]);
});

test("eksponent ostaje dio kratke oznake", () => {
  assert.deepEqual(r("m² 10⁶"), ["m²", "10⁶"]);
});

test("opis je cinjenica bez ocjene", () => {
  for (const z of pripremiTekst("po\u200bvijest grаda").zapazanja) {
    assert.doesNotMatch(opisZapazanja(z), /plagij|sumnj|rizi|skriven|sakriv|prikriv|neobič|kopiran[oa]?\b|varan/i);
  }
});

test("izvjestaj oznacava i rijeci s nevidljivim znakovima", () => {
  const rad = "Uvod. " + IZVOR.replace(/a/g, "a\u200b");
  const r = provjeriPodudarnost(rad, new ZbirkaUMemoriji([{ id: "i", vrsta: "izvor", tekst: IZVOR }]));
  const oznaceno = dijeloviTeksta(rad, r.podudaranja).filter((d) => d.podudaranje >= 0).flatMap((d) => d.komadi.map((k) => k.tekst)).join("");
  assert.match(oznaceno, /gra\u200bđa\u200bna/);
});

test("dugi rad se priprema brzo i s mnogo nevidljivih znakova", () => {
  const t = (IZVOR.replace(/a/g, "a\u200b") + ". ").repeat(500);
  const od = performance.now();
  assert.equal(normalizeWords(t).length, 500 * normalizeWords(IZVOR).length);
  assert.ok(performance.now() - od < 2000);
});
