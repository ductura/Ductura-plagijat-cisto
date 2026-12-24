import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryIndex } from "../src/plagijat.ts";
import { ukloniBibliografiju, stopPolozaji, provjeriOcisceno, dodajOcisceno, STOP_FRAZE } from "../src/stop.ts";

const TIJELO =
  "Digitalna tehnologija mijenja način na koji studenti pišu seminarske radove i " +
  "kako nastavnici provjeravaju autorstvo predanih tekstova u visokom obrazovanju danas";
const BIBLIO =
  "\n\nPopis literature\n" +
  "Horvat, I. (2024). Digitalna tehnologija mijenja način na koji studenti pišu seminarske radove. Zagreb: Naklada.\n" +
  "Kovač, M. (2023). Autorstvo u visokom obrazovanju. Rijeka: Sveučilište.";

test("bibliografija se odreže od naslova", () => {
  const r = ukloniBibliografiju(TIJELO + BIBLIO);
  assert.equal(r.imaBibliografiju, true);
  assert.ok(!r.tijelo.includes("Horvat"));
  const bez = ukloniBibliografiju(TIJELO + " literatura je važna.");
  assert.equal(bez.imaBibliografiju, false);
});

test("stop fraze se pronalaze po položaju", () => {
  const words = "cilj ovog rada je prikazati rezultate istraživanja pokazuju da je tako".split(" ");
  const stop = stopPolozaji(words);
  assert.ok(stop.has(0) && stop.has(3));
  assert.ok(STOP_FRAZE.length >= 25);
});

test("isti popis literature ne diže postotak", () => {
  const index = new MemoryIndex();
  dodajOcisceno(index, "tudi-rad", "Sasvim drugi tekst o pomorskom pravu i trgovačkim ugovorima u lukama." + BIBLIO);
  const report = provjeriOcisceno(index, TIJELO + BIBLIO);
  assert.equal(report.imaBibliografiju, true);
  assert.ok(report.excludedWords > 10);
  assert.equal(report.similarityPercent, 0);
});

test("prepisano tijelo se i dalje hvata uz bibliografiju", () => {
  const index = new MemoryIndex();
  dodajOcisceno(index, "izvor", TIJELO + BIBLIO);
  const report = provjeriOcisceno(index, TIJELO + BIBLIO);
  assert.ok(report.similarityPercent > 50, `postotak ${report.similarityPercent}`);
});
