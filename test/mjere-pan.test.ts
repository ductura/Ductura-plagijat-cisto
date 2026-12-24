import test from "node:test";
import assert from "node:assert/strict";
import { izmjeri, pokriveno } from "../bench/mjere/pan.ts";
import { osnovniMotor, polozajiRijeci } from "../bench/mjere/osnovni-motor.ts";

const o = (izvor: string, a: number, b: number, upozorenje = true) =>
  ({ izvor, raspon: [a, b] as const, upozorenje });

test("tocan nalaz daje jedinice", () => {
  const m = izmjeri([{ id: "a", stvarni: [o("I", 10, 50)], otkriveni: [o("I", 10, 50)] }]);
  assert.deepEqual([m.preciznost, m.odziv, m.granularnost, m.plagdet], [1, 1, 1, 1]);
});

test("krivi izvor na istom mjestu nije pogodak", () => {
  const m = izmjeri([{ id: "a", stvarni: [o("I", 10, 50)], otkriveni: [o("X", 10, 50)] }]);
  assert.deepEqual([m.preciznost, m.odziv, m.plagdet, m.krivihIzvora, m.nadenihIzvora], [0, 0, 0, 1, 0]);
});

test("razlomljen nalaz kaznjava granularnost, ne odziv", () => {
  const m = izmjeri([{ id: "a", stvarni: [o("I", 0, 40)], otkriveni: [o("I", 0, 20), o("I", 20, 40)] }]);
  assert.equal(m.odziv, 1);
  assert.equal(m.granularnost, 2);
  assert.ok(Math.abs(m.plagdet! - 1 / Math.log2(3)) < 1e-12);
});

test("djelomican nalaz: preciznost i odziv se razlikuju", () => {
  const m = izmjeri([{ id: "a", stvarni: [o("I", 0, 40)], otkriveni: [o("I", 30, 50)] }]);
  assert.equal(m.preciznost, 0.5);
  assert.equal(m.odziv, 0.25);
});

test("preklopljeni nalazi ne broje se dvaput", () => {
  assert.equal(pokriveno([0, 10], [[0, 6], [4, 8], [5, 7]]), 8);
});

test("slucajevi bez posudenog teksta nemaju odziv, broji se upozorenje", () => {
  const m = izmjeri([
    { id: "a", stvarni: [], otkriveni: [] },
    { id: "b", stvarni: [], otkriveni: [o("I", 0, 5)] },
    { id: "c", stvarni: [], otkriveni: [o("I", 0, 5, false)] },
  ]);
  assert.equal(m.odziv, null);
  assert.equal(m.plagdet, null);
  assert.equal(m.slucajevaSUpozorenjem, 1);
});

test("prazan raspon je greska, ne tiha nula", () => {
  assert.throws(() => izmjeri([{ id: "a", stvarni: [o("I", 5, 5)], otkriveni: [] }]));
});

test("polozaji su u kodnim tockama, i iza znaka izvan BMP-a", () => {
  assert.deepEqual(polozajiRijeci("😀 šuma, 12"), [[2, 6], [8, 10]]);
});

test("osnovni motor vraca raspon preuzetog odlomka", () => {
  const izvor = "Građani manjih mjesta sve rjeđe koriste autobus za svakodnevne odlaske na posao i u školu";
  const uvod = "Uvodna rečenica 😀. ";
  const [n] = osnovniMotor([{ id: "I", tekst: izvor }])(uvod + izvor);
  assert.equal(n.izvor, "I");
  const isjecak = Array.from(uvod + izvor).slice(...n.raspon).join("");
  assert.ok(izvor.includes(isjecak) && isjecak.split(" ").length >= 11);
});
