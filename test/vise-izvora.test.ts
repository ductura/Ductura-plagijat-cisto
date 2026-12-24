import { test } from "node:test";
import assert from "node:assert/strict";
import { dodijeliIzvore } from "../src/vise-izvora.ts";

test("rečenice se dodjeljuju izvorima, pokrivenost se zbraja", () => {
  const rad = [[1, 0, 0], [0.99, 0.01, 0], [0, 1, 0], [0.3, 0.3, 0.9]];
  const izvori = [
    { id: "izvor-a", vektori: [[1, 0, 0]] },
    { id: "izvor-b", vektori: [[0, 1, 0]] },
  ];
  const r = dodijeliIzvore(rad, izvori, { prag: 0.75 });
  assert.equal(r.dodjele[0].izvorId, "izvor-a");
  assert.equal(r.dodjele[2].izvorId, "izvor-b");
  assert.equal(r.dodjele[3].izvorId, null);
  assert.equal(r.pokrivenostUkupno, 0.75);
  assert.equal(r.brojIzvora, 2);
  assert.equal(r.pokrivenostPoIzvoru["izvor-a"], 0.5);
  assert.equal(r.segmenti.length, 2);
  assert.equal(r.segmenti[0].doRecenice, 1);
});

test("dvosmislena rečenica se označava", () => {
  const rad = [[0.71, 0.71, 0]];
  const izvori = [
    { id: "a", vektori: [[1, 0, 0]] },
    { id: "b", vektori: [[0, 1, 0]] },
  ];
  const r = dodijeliIzvore(rad, izvori, { prag: 0.65 });
  assert.equal(r.dvosmislenih, 1);
  assert.equal(dodijeliIzvore([], izvori).pokrivenostUkupno, 0);
  assert.equal(dodijeliIzvore(rad, []).dodjele[0].izvorId, null);
});
