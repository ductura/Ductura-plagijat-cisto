import assert from "node:assert/strict";
import { test } from "node:test";
import { bezPonavljanja } from "../src/agent/ponavljanja.ts";

const izbornik = "Naslovnica Vijesti Sport Kultura Prijava na newsletter Impressum Uvjeti korištenja Kontakt";
const clanak = (i: number) => Array.from({ length: 40 }, (_, j) => `riječ${i}x${j}`).join(" ");

test("izbornik nestaje s kasnijih stranica, a clanak ostaje cijel", () => {
  const cisti = bezPonavljanja();
  for (let i = 0; i < 3; i++) assert.equal(cisti(`${izbornik} ${clanak(i)}`), `${izbornik} ${clanak(i)}`);
  assert.equal(cisti(`${izbornik} ${clanak(4)}  ${izbornik}`), clanak(4));
});

test("isti clanak na vise adresa ostaje spremljen, a visak se preskace", () => {
  const cisti = bezPonavljanja();
  assert.deepEqual([1, 2, 3, 4].map(() => cisti(clanak(7)) === clanak(7)), [true, true, true, false]);
  assert.equal(cisti(clanak(7)), undefined);
});

test("kratko ponavljanje i kratka stranica ostaju kakvi jesu", () => {
  const cisti = bezPonavljanja();
  for (let i = 0; i < 6; i++) { const t = `Prijava na newsletter ${clanak(i)}`; assert.equal(cisti(t), t); }
  assert.equal(cisti("samo tri riječi"), "samo tri riječi");
});
