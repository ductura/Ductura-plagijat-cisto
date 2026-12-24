import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ukloniCitateTabliceFormule, jeRedakTablice, jeRedakFormule,
  usporediTablice, normalizirajFormulu, usporediFormule,
} from "../src/citati.ts";

const DUG = "Studenti koji redovito koriste digitalne alate postižu bolje rezultate " +
  "na ispitima jer češće vježbaju gradivo i dobivaju bržu povratnu " +
  "informaciju od nastavnika tijekom cijelog semestra nastave.";

test("citat s izvorom izlazi iz tijela bez zastavice", () => {
  const r = ukloniCitateTabliceFormule(
    `Uvod u temu. „${DUG}“ (Horvat, 2020, str. 5). Zaključak je jasan.`);
  assert.equal(r.iskljuceno.citati, 1);
  assert.equal(r.zastavice.length, 0);
  assert.ok(!r.tijelo.includes("digitalne alate"));
  assert.ok(r.tijelo.includes("Zaključak"));
});

test("dug citat bez izvora diže zastavicu", () => {
  const r = ukloniCitateTabliceFormule(`Netko je rekao: „${DUG}“ I to je to.`);
  assert.equal(r.zastavice.length, 1);
  assert.equal(r.zastavice[0].vrsta, "dug-citat-bez-izvora");
  assert.ok(r.zastavice[0].rijeci > 25);
});

test("kratki navodnici i pojmovi bez zastavice", () => {
  const r = ukloniCitateTabliceFormule(
    "Pojam „akademska čestitost“ ključan je za rad, kao i \"izvornost\".");
  assert.equal(r.iskljuceno.citati, 2);
  assert.equal(r.zastavice.length, 0);
});

test("blok-citat i tablica i formula izlaze iz tijela", () => {
  const tekst = [
    "Uvodna rečenica o istraživanju i metodi rada.",
    "> Dugačak navod iz tuđeg rada koji se ovdje citira u cijelosti.",
    "| Godina | Studenti | Prolaznost |",
    "|---|---|---|",
    "| 2024 | 120 | 78% |",
    "| 2025 | 135 | 81% |",
    "$$E = m c^2$$",
    "Završna rečenica o nalazima istraživanja.",
  ].join("\n");
  const r = ukloniCitateTabliceFormule(tekst);
  assert.equal(r.iskljuceno.blokCitati, 1);
  assert.ok(r.iskljuceno.tablice >= 3, JSON.stringify(r.iskljuceno));
  assert.equal(r.iskljuceno.formule, 1);
  assert.ok(r.tijelo.includes("Uvodna"));
  assert.ok(!r.tijelo.includes("2024"));
});

test("prepoznavanje redaka tablice i formule", () => {
  assert.ok(jeRedakTablice("| 2024 | 120 | 78% |"));
  assert.ok(jeRedakTablice("2024\t120\t78"));
  assert.ok(jeRedakTablice("2024 120 135 78"));
  assert.ok(!jeRedakTablice("Studenti su 2024. godine upisali kolegij."));
  assert.ok(jeRedakFormule("F = m * a + b^2"));
  assert.ok(!jeRedakFormule("Rezultat je jednak očekivanom nalazu istraživanja."));
});

test("prepisana tablica pogađa, druga tablica ne", () => {
  const a = "| Godina | Studenti | Prolaznost |\n|---|---|---|\n| 2024 | 120 | 78% |\n| 2025 | 135 | 81% |";
  const b = "| godina | studenti | prolaznost |\n|---|---|---|\n| 2024 | 120 | 78% |\n| 2025 | 135 | 81% |";
  const c = "| Grad | Stanovnici | Površina |\n|---|---|---|\n| Zagreb | 800000 | 641 |\n| Split | 160000 | 79 |";
  assert.equal(usporediTablice(a, b).pokrivenost, 1);
  assert.ok(usporediTablice(a, c).pokrivenost < 0.3);
});

test("formule: točna i strukturna usporedba", () => {
  assert.equal(normalizirajFormulu("\\frac{a}{b} + \\sqrt{x}"), "(a)/(b)+√(x)");
  const r = usporediFormule("Vrijedi $E = m c^2$ i $F = m a$.",
    "Poznato je $E=mc^2$ te $Q = x y$.");
  assert.equal(r.tocne, 1);
  assert.equal(r.strukturne, 1);
  assert.equal(r.ukupnoA, 2);
});
