import test from "node:test";
import assert from "node:assert/strict";
import { izostavi } from "../bench/hr-izostavi.ts";
import { HrLeme } from "../src/hr-leme.ts";

const model = new HrLeme([{oblik:"dani", lema:"dan"}]);
const a = "U vrtu na brijegu jutros cvatu zelene ruže uz ogradu naše kuće.";
const b = "Pod morem ronioci pronalaze brojne predmete davnih mornara duboko ispod plavih valova.";
test("kontrola uklanja cijeli rad uključujući ponovljene odlomke", () => {
  const x = izostavi([[a,a],[b]], model);
  assert.deepEqual(x.leme, {upita:3,tocanOdlomak:2,drugiOdlomak:1,drugiRad:0,oznaceneKontrole:0,neodredeno:0});
  assert.equal(x.strogeLeme.neodredeno, 2);
  assert.equal(x.strogeLeme.tocanOdlomak, 1);
  assert.equal(izostavi([[a],[a]], model).oblici.oznaceneKontrole, 2);
  assert.throws(() => izostavi([[a]],model));
  assert.throws(() => izostavi([[a],["prekratko"]],model));
});
