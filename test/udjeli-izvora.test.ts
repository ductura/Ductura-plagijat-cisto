import { test } from "node:test";
import assert from "node:assert/strict";
import { dodijeliIzvore, ponderiraniUdjeli } from "../src/vise-izvora.ts";

test("ponderirani udjeli: riječi, dvosmisleno po pola, zbroj 1", () => {
  const rad = [[1, 0, 0], [0, 1, 0], [0.71, 0.71, 0], [0, 0, 1]];
  const izvori = [
    { id: "a", vektori: [[1, 0, 0]] },
    { id: "b", vektori: [[0, 1, 0]] },
  ];
  const r = dodijeliIzvore(rad, izvori, { prag: 0.65 });
  const u = ponderiraniUdjeli(r, [30, 10, 20, 40]);
  assert.equal(u.rijeciUkupno, 100);
  assert.equal(u.udioVlastiti, 0.4);
  assert.equal(u.udioDvosmislen, 0.2);
  // a: 30 + pola od 20 = 40, b: 10 + pola od 20 = 20
  assert.equal(u.udioPoIzvoru["a"], 0.4);
  assert.equal(u.udioPoIzvoru["b"], 0.2);
  const zbroj = u.udioPoIzvoru["a"] + u.udioPoIzvoru["b"] + u.udioVlastiti;
  assert.ok(Math.abs(zbroj - 1) < 0.002);
});
