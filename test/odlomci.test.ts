import { test } from "node:test";
import assert from "node:assert/strict";
import { spojiOdlomke, pokrivenostOdlomcima } from "../src/odlomci.ts";

const par = (a: number, b: number, s = 0.9) =>
  ({ indeksA: a, indeksB: b, slicnost: s });

test("susjedni parovi spajaju se u jedan odlomak", () => {
  const o = spojiOdlomke([par(0, 5), par(1, 6), par(2, 7), par(4, 0)]);
  assert.equal(o.length, 2);
  assert.equal(o[0].brojParova, 3);
  assert.equal(o[0].pocetakA, 0);
  assert.equal(o[0].krajA, 2);
  assert.equal(o[0].krajB, 7);
});

test("rupa od jedne rečenice ne prekida odlomak", () => {
  const o = spojiOdlomke([par(0, 0), par(2, 2), par(3, 3)]);
  assert.equal(o.length, 1);
  assert.equal(o[0].brojParova, 3);
  const bezRupe = spojiOdlomke([par(0, 0), par(2, 2)], { dopustenaRupa: 0 });
  assert.equal(bezRupe.length, 2);
});

test("skok unatrag u izvoru počinje novi odlomak", () => {
  const o = spojiOdlomke([par(0, 8), par(1, 9), par(2, 1), par(3, 2)]);
  assert.equal(o.length, 2);
});

test("parovi ispod praga ne ulaze, pokrivenost broji rečenice", () => {
  const o = spojiOdlomke([par(0, 0, 0.9), par(1, 1, 0.5), par(5, 5, 0.8)]);
  assert.equal(o.length, 2);
  assert.equal(pokrivenostOdlomcima(o, 10), 0.2);
  assert.equal(pokrivenostOdlomcima([], 0), 0);
});
