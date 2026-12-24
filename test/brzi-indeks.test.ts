import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hashRijeci, brziNgramHashovi, brziWinnow, brziOtisci, BrziIndeks,
  centroidiDokumenata, najslicnijiCentroidi,
} from "../src/brzi-indeks.ts";
import { normalizeWords } from "../src/plagijat.ts";

test("hash riječi ne razlikuje dijakritike", () => {
  assert.equal(hashRijeci("čovjek"), hashRijeci("covjek"));
  assert.notEqual(hashRijeci("čovjek"), hashRijeci("žena"));
});

test("kotrljajući hash jednak je izravnom računu 8-grama", () => {
  const rijeci = normalizeWords(
    "student piše seminarski rad o pravilima umjetne inteligencije na fakultetu u zagrebu danas");
  const hashovi = brziNgramHashovi(rijeci, 8);
  assert.equal(hashovi.length, rijeci.length - 7);
  // Isti 8-gram na drugom mjestu daje isti hash.
  const ponovljeno = [...rijeci, ...rijeci.slice(0, 8)];
  const h2 = brziNgramHashovi(ponovljeno, 8);
  assert.equal(h2[h2.length - 1], hashovi[0]);
});

test("winnowing jamči otkrivanje zajedničkog niza od 11 riječi", () => {
  const zajednicki = "nastavnik mora vidjeti verzije komentare i izvore a ne samo završni tekst rada";
  const a = "uvod u temu ovog seminarskog rada je sljedeći " + zajednicki + " i to je kraj prvog dijela";
  const b = "sasvim drugi početak bez ikakve veze s temom " + zajednicki + " zaključak je kratak";
  const hashA = new Set(brziOtisci(a).map((o) => o.hash));
  const pogodak = brziOtisci(b).some((o) => hashA.has(o.hash));
  assert.equal(pogodak, true);
});

test("brzi indeks nalazi kandidate i broji pogotke", () => {
  const izvor = "pravila o umjetnoj inteligenciji na fakultetima moraju biti jasna studentima i nastavnicima svaki semestar";
  const drugi = "klimatske promjene na hrvatskoj obali mijenjaju razinu mora i temperaturu vode ljeti";
  const indeks = BrziIndeks.izTekstova([izvor, drugi]);
  assert.equal(indeks.brojDokumenata, 2);
  const kandidati = indeks.kandidati(brziOtisci(izvor));
  assert.equal(kandidati[0].docId, 0);
  assert.ok(kandidati[0].pogodaka >= 1);
  assert.equal(indeks.bajtova, indeks.brojOtisaka * 8);
});

test("radix sort: indeks iz polja radi i na većem skupu", () => {
  const n = 100000;
  const hashovi = new Uint32Array(n);
  const dokumenti = new Uint32Array(n);
  let s = 42;
  for (let i = 0; i < n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    hashovi[i] = s;
    dokumenti[i] = i % 1000;
  }
  hashovi[0] = 123456789; dokumenti[0] = 777;
  const indeks = BrziIndeks.izPolja(hashovi, dokumenti, 1000);
  const kandidati = indeks.kandidati([{ hash: 123456789, position: 0 }]);
  assert.equal(kandidati[0].docId, 777);
});

test("centroidi: najsličniji dokument je prvi", () => {
  const { matrica, dimenzija, dokumenata } = centroidiDokumenata([
    [[1, 0, 0], [0.9, 0.1, 0]],
    [[0, 1, 0]],
    [[0, 0, 1]],
  ]);
  const najbolji = najslicnijiCentroidi(matrica, dimenzija, dokumenata, [1, 0.05, 0], 2);
  assert.equal(najbolji[0].docId, 0);
  assert.ok(najbolji[0].slicnost > 0.95);
});
