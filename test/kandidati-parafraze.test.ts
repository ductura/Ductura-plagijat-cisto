import { test } from "node:test";
import assert from "node:assert/strict";
import { kandidatParafraze as odluka } from "../src/kandidati-parafraze.ts";

test("kandidat slabije sličnosti zahtijeva potporu i drugog, dovoljno udaljenog kandidata", () => {
  const x = "Novim zakonom smanjen je trošak naplate računa.";
  const y = "Trošak naplate računa manji je otkad vrijedi novi zakon.";
  assert.equal(odluka(x,y,0.74,0.40,0.8), "dodatni-kandidat");
  assert.equal(odluka(x,y,0.74,0.60,0.8), "bez-kandidata");
  assert.equal(odluka(x,y,0.74,null,0.8), "bez-kandidata");
  assert.equal(odluka(x,y,0.60,0.10,0.8), "bez-kandidata");
  assert.equal(odluka(x,"U dvorištu rastu stabla.",0.74,0.25,0.8), "bez-kandidata");
});

test("razlike u tvrdnjama izdvajaju se za pregled, a ne smatraju potvrđenom parafrazom", () => {
  const x = "Prihod je pao za 3,5 posto.";
  assert.equal(odluka(x, "Prihod je pao za 3.5 posto.",0.97,0.9,0.8), "kandidat");
  assert.equal(odluka(x, "Prihod je pao za 3,8 posto.",0.97,0.9,0.8), "pregled-brojeva");
  assert.equal(odluka(x, "Prihod nije pao za 3,5 posto.",0.97,0.9,0.8), "pregled-negacije");
  assert.equal(odluka(x, "Prihod je porastao za 3,5 posto.",0.97,0.9,0.8), "pregled-smjera");
  assert.equal(odluka(x,"Nema prihoda.",0.40,0.12,0.8), "bez-kandidata");
});

test("ne prihvaća krivi poredak i nevaljane ocjene", () => {
  for (const n of [Infinity, NaN, -2, 1.1]) assert.throws(() => odluka("x","y",n,null,0.8));
  assert.throws(() => odluka("x","y",0.9,0.95,0.8));
});

import { pregledUdjela } from "../src/kandidati-parafraze.ts";
test("ekvivalentni udjeli uz isti smjer otvaraju samo dodatni pregled", () => {
  const a = "Potrošnja energije smanjila se za četvrtinu.";
  assert.ok(pregledUdjela(a, "Potrošnja energije pala je za 25 %.", .72, .55));
  for (const b of ["Potrošnja energije pala je za 20 posto.", "Potrošnja energije porasla je za 25 %.",
    "Potrošnja energije nije pala za 25 %.", "Potrošnja energije pala je za 25 % i 10 %."])
    assert.equal(pregledUdjela(a,b,.72,.55), false);
});
