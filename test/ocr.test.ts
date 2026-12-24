import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ocistiOcrTekst, ocrKanon, usporediOcrTekst, filtrirajOcrRijeci,
  aHashSlike, dHashSlike, usporediSlike,
} from "../src/ocr.ts";

test("čišćenje: crtica na kraju retka, ligature, 0 i 1 u riječi", () => {
  const cist = ocistiOcrTekst("Umjetna inteligencija u obrazo-\nvanju ﬁlozoﬁje i 0brazovanje 1jubavi.");
  assert.ok(cist.includes("obrazovanju"));
  assert.ok(cist.includes("filozofije"));
  assert.ok(cist.includes("obrazovanje"));
  assert.ok(cist.includes("ljubavi"));
});

test("brojevi ostaju brojevi", () => {
  assert.ok(ocistiOcrTekst("Godine 1956. i 62,5 posto.").includes("1956"));
});

test("OCR kanon sreće rn i m, cl i d", () => {
  assert.equal(ocrKanon("rnoderan"), ocrKanon("moderan"));
  assert.equal(ocrKanon("clan"), ocrKanon("dan"));
});

test("OCR pokrivenost viša od točne na oštećenom tekstu", () => {
  const izvor = "Umjetna inteligencija mijenja obrazovanje i način učenja studenata na sveučilištima.";
  const ocr = "Umjetna inte1igencija rnijenja 0brazovanje i nacin ucenja studenata na sveucilistima.";
  const u = usporediOcrTekst(ocr, izvor);
  assert.ok(u.ocrPokrivenost > u.tocnaPokrivenost, JSON.stringify(u));
  assert.ok(u.ocrPokrivenost > 0.7, JSON.stringify(u));
});

test("nepovezan OCR tekst ima nisku pokrivenost", () => {
  const u = usporediOcrTekst(
    "Kuhanje juhe traži sol, vodu i strpljenje kuhara.",
    "Umjetna inteligencija mijenja obrazovanje studenata.");
  assert.ok(u.ocrPokrivenost < 0.4, JSON.stringify(u));
});

test("filtriranje po pouzdanosti", () => {
  const f = filtrirajOcrRijeci([
    { rijec: "rad", pouzdanost: 0.95 },
    { rijec: "xQz", pouzdanost: 0.2 },
    { rijec: "studenta", pouzdanost: 0.8 },
  ]);
  assert.equal(f.tekst, "rad studenta");
  assert.equal(f.odbaceno, 1);
});

function slika(w: number, h: number, f: (x: number, y: number) => number) {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => f(x / w, y / h)));
}

test("ista slika u drugoj veličini ima blizak hash", () => {
  const f = (x: number, y: number) => (x * x + y > 0.7 ? 230 : 30);
  const a = slika(64, 48, f);
  const b = slika(32, 24, f);
  const u = usporediSlike(a, b);
  assert.ok(u.slicnost > 0.9, JSON.stringify(u));
  assert.equal(u.vjerojatnoIsta, true);
  assert.equal(aHashSlike(a).length, 64);
  assert.equal(dHashSlike(a).length, 64);
});

test("druga slika nije ista", () => {
  const a = slika(64, 48, (x, y) => (x > 0.5 ? 230 : 30));
  const b = slika(64, 48, (x, y) => (y > 0.5 ? 230 : 30));
  assert.equal(usporediSlike(a, b).vjerojatnoIsta, false);
});
