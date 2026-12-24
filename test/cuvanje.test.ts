import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryIndex } from "../src/plagijat.ts";
import { isteklo, obrisiIstekle, obrisiNaZahtjev, type ZapisCuvanja } from "../src/cuvanje.ts";

const TEKST =
  "Digitalna tehnologija mijenja način na koji studenti pišu seminarske radove i " +
  "kako nastavnici provjeravaju autorstvo predanih tekstova u visokom obrazovanju danas";

test("rok čuvanja istječe na dan", () => {
  const z: ZapisCuvanja = { docId: "a", ustanova: "erf", predano: new Date("2027-01-01"), rokCuvanjaDana: 365 };
  assert.equal(isteklo(z, new Date("2027-12-31")), false);
  assert.equal(isteklo(z, new Date("2028-01-02")), true);
});

test("istekli zapis se briše iz indeksa s revizijom", () => {
  const index = new MemoryIndex();
  index.add("stari", TEKST);
  index.add("novi", TEKST + " Dodatna rečenica o istraživanju i metodologiji rada ovdje.");
  const zapisi: ZapisCuvanja[] = [
    { docId: "stari", ustanova: "erf", predano: new Date("2026-01-01"), rokCuvanjaDana: 365 },
    { docId: "novi", ustanova: "erf", predano: new Date("2027-06-01"), rokCuvanjaDana: 365 },
  ];
  const { revizija, preostali } = obrisiIstekle(index, zapisi, new Date("2027-07-01"));
  assert.equal(revizija.length, 1);
  assert.ok(revizija[0].uklonjenihOtisaka > 0);
  assert.equal(preostali.length, 1);
  assert.equal(index.has("stari"), false);
  assert.equal(index.has("novi"), true);
});

test("brisanje na zahtjev fakulteta", () => {
  const index = new MemoryIndex();
  index.add("a", TEKST);
  const r = obrisiNaZahtjev(index, { docId: "a", ustanova: "fpz", predano: new Date(), rokCuvanjaDana: 365 }, new Date());
  assert.equal(r.radnja, "brisanje-zahtjev-fakulteta");
  assert.equal(index.check(TEKST).similarityPercent, 0);
});
