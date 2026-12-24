import { test } from "node:test";
import assert from "node:assert/strict";
import {
  podijeliRecenice, kosinus, usporediVektore,
  skalirajSemantiku, hibridniRezultat, KALIBRACIJA_3,
} from "../src/semantika.ts";

test("podjela na rečenice spaja kratke", () => {
  const r = podijeliRecenice("Da. Studenti pišu seminarske radove na fakultetu. Nastavnici ih ocjenjuju prema jasnim kriterijima i pravilima.");
  assert.equal(r.length, 2);
  assert.match(r[0], /^Da\. Studenti/);
  assert.deepEqual(podijeliRecenice(""), []);
});

test("kosinus: isti vektor 1, okomit 0, suprotan -1", () => {
  assert.equal(kosinus([1, 0], [1, 0]), 1);
  assert.equal(kosinus([1, 0], [0, 1]), 0);
  assert.equal(kosinus([1, 0], [-1, 0]), -1);
  assert.equal(kosinus([], []), 0);
  assert.equal(kosinus([1], [1, 2]), 0);
});

test("usporedba vektora: najbolji par i udio iznad praga", () => {
  const a = [[1, 0], [0, 1]];
  const b = [[0.99, 0.01], [0.7, 0.7]];
  const r = usporediVektore(a, b);
  assert.equal(r.najjaciPar?.indeksA, 0);
  assert.ok(r.prosjekNajboljih > 0.8);
  assert.ok(r.udioIznadPraga >= 0.5);
  assert.equal(usporediVektore([], b).prosjekNajboljih, 0);
});

test("skaliranje semantike: 0,45 je 0, 0,90 je 100", () => {
  assert.equal(skalirajSemantiku(0.3), 0);
  assert.equal(skalirajSemantiku(0.45), 0);
  assert.equal(skalirajSemantiku(0.9), 100);
  assert.equal(skalirajSemantiku(0.99), 100);
  assert.ok(Math.abs(skalirajSemantiku(0.675) - 50) < 0.01);
});

test("hibrid: prijevod hvata semantika, doslovno otisci", () => {
  // Prijevod: otisci niski, semantika visoka.
  const prijevod = hibridniRezultat(0.88, 5);
  assert.ok(prijevod.postotak > 55, JSON.stringify(prijevod));
  // Nepovezano isto područje: oboje nisko.
  const nepovezano = hibridniRezultat(0.5, 10);
  assert.ok(nepovezano.postotak < 15, JSON.stringify(nepovezano));
  assert.match(prijevod.napomena, /nije plagijat/);
});

test("kalibracija trećeg kruga: parametri po modelu", () => {
  assert.equal(KALIBRACIJA_3.ansambl.prag, 54);
  const r = hibridniRezultat(0.85, 10, KALIBRACIJA_3.ansambl);
  assert.ok(r.postotak > 54, JSON.stringify(r));
  assert.equal(skalirajSemantiku(0.8, 0.45, 0.8), 100);
});
