import { test } from "node:test";
import assert from "node:assert/strict";
import {
  kanonskiZapis, zapisPreimenovano, usporediFormulu,
  formuleIzTeksta2, usporediSkupFormula,
} from "../src/formule.ts";

test("komutativnost i konstante se kanoniziraju", () => {
  assert.equal(kanonskiZapis("b + a + 2 + 3"), kanonskiZapis("5 + a + b"));
  assert.equal(kanonskiZapis("y * x * 2"), kanonskiZapis("2 * x * y"));
  assert.equal(kanonskiZapis("a = b + c"), kanonskiZapis("c + b = a"));
});

test("oduzimanje i dijeljenje svode se na isti zapis", () => {
  assert.equal(kanonskiZapis("a - b"), kanonskiZapis("a + (-1) * b"));
  assert.equal(kanonskiZapis("a / b"), kanonskiZapis("a * b^(-1)"));
});

test("LaTeX, Unicode i običan zapis iste formule", () => {
  const u = usporediFormulu("\\frac{a+b}{2}", "(b + a) / 2");
  assert.equal(u.tocna, true);
  assert.equal(usporediFormulu("E = m c^2", "E = m·c²".replace("²", "^2")).tocna, true);
  assert.equal(usporediFormulu("\\sqrt{x^2 + y^2}", "sqrt(y^2 + x^2)").tocna, true);
});

test("preimenovane varijable", () => {
  const u = usporediFormulu("E = m c^2", "Q = a b^2");
  assert.equal(u.tocna, false);
  assert.equal(u.preimenovana, true);
  assert.equal(zapisPreimenovano("y = k x + l"), zapisPreimenovano("s = p t + q"));
});

test("kvadratna formula s ugniježđenim zagradama", () => {
  const u = usporediFormulu(
    "\\frac{-b + \\sqrt{b^2 - 4 a c}}{2 a}",
    "\\frac{-q + \\sqrt{q^2 - 4 p r}}{2 p}");
  assert.equal(u.preimenovana, true);
});

test("druga formula nije ista ni preimenovana", () => {
  const u = usporediFormulu("a^2 + b^2 = c^2", "a^2 - b^2 = c^2");
  assert.equal(u.tocna, false);
  assert.equal(u.preimenovana, false);
  assert.ok(u.jaccardPodstabala < 0.8);
});

test("indeksi i grčka slova", () => {
  assert.equal(kanonskiZapis("x_1 + x_2"), kanonskiZapis("x2 + x1"));
  assert.equal(usporediFormulu("\\alpha + \\beta", "β + α").tocna, true);
});

test("skup formula iz teksta", () => {
  const rad = "Brzina je $v = s / t$, a energija $$E = m c^2$$.\nF = m * a\n";
  const izvor = "$t = s / v$ i $Q = a b^2$";
  assert.equal(formuleIzTeksta2(rad).length, 3);
  const u = usporediSkupFormula(rad, izvor);
  assert.ok(u.udio > 0.3, JSON.stringify(u));
});
