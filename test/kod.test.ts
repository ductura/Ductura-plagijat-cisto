import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ukloniKomentareKoda, strukturniTokeni, funkcijeKoda,
  usporediKod, blokoviKoda,
} from "../src/kod.ts";

const IZVOR = `
function zbrojParnih(brojevi) {
  let zbroj = 0;
  for (let i = 0; i < brojevi.length; i++) {
    if (brojevi[i] % 2 === 0) { zbroj += brojevi[i]; }
  }
  return zbroj;
}
function najveci(brojevi) {
  let m = brojevi[0];
  for (const b of brojevi) { if (b > m) m = b; }
  return m;
}`;

test("komentari nestaju, stringovi ostaju", () => {
  const kod = 'let a = 1; // komentar\nlet s = "http://x"; /* blok */ let b = 2;';
  const cist = ukloniKomentareKoda(kod);
  assert.ok(!cist.includes("komentar"));
  assert.ok(!cist.includes("blok"));
  assert.ok(cist.includes("http://x"));
});

test("preimenovanje ne mijenja strukturne tokene", () => {
  const a = strukturniTokeni("let zbroj = a + b * 2;");
  const b = strukturniTokeni("let ukupno = x + y * 99;");
  assert.deepEqual(a, b);
});

test("funkcije se dijele, i Python def", () => {
  assert.equal(funkcijeKoda(IZVOR).length, 2);
  const py = "def f(x):\n    return x + 1\n\ndef g(y):\n    return y * 2\n";
  assert.deepEqual(funkcijeKoda(py).map((f) => f.naziv), ["f", "g"]);
});

test("prepisan kod s preimenovanjem i premještenim funkcijama", () => {
  const rad = `
function maksimum(vrijednosti) { let vrh = vrijednosti[0];
  for (const v of vrijednosti) { if (v > vrh) vrh = v; } return vrh; }
// moj komentar
function parniZbroj(podaci) { let s = 0;
  for (let k = 0; k < podaci.length; k++) {
    if (podaci[k] % 2 === 0) { s += podaci[k]; } } return s; }`;
  const u = usporediKod(rad, IZVOR);
  assert.ok(u.pokrivenost > 0.85, String(u.pokrivenost));
  assert.ok(u.udioPreuzetihFunkcija > 0.8);
  assert.equal(u.zastavica, true);
});

test("drugi algoritam za isti zadatak nije visoka pokrivenost", () => {
  const rad = `
function zbrojParnih(brojevi) {
  return brojevi.filter((b) => b % 2 === 0).reduce((s, b) => s + b, 0);
}
function najveci(brojevi) {
  return Math.max(...brojevi);
}`;
  const u = usporediKod(rad, IZVOR);
  assert.ok(u.pokrivenost < 0.5, String(u.pokrivenost));
});

test("blokovi koda iz teksta rada", () => {
  const tekst = "Uvod.\n```js\nlet a = 1;\nlet b = 2;\n```\nKraj.\n    x = 1\n    y = 2\n    z = 3\n";
  assert.equal(blokoviKoda(tekst).length, 2);
});
