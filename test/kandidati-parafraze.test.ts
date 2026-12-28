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

test("hrvatske količine, složeni brojevi i omjer od svakih N", () => {
  const x = "Broj posjeta povećao se za dvadeset i tri posto.";
  assert.equal(odluka(x, "Broj posjeta povećao se za 23 %.", .91, .50, .8), "kandidat");
  assert.equal(odluka(x, "Broj posjeta povećao se za trideset dva posto.", .91, .50, .8), "pregled-brojeva");
  const y = "Od svakih dvadeset posjetitelja muzeja četiri su kupila katalog.";
  assert.equal(odluka(y, "Dvadeset posto posjetitelja muzeja kupilo je katalog.", .9,.51,.8), "kandidat");
  assert.equal(odluka(y, "Katalog je kupilo pet od svakih dvadeset posjetitelja muzeja.", .9,.51,.8), "pregled-brojeva");
  assert.equal(odluka("Na ispitu su bila dva kandidata.", "Na ispitu su bila četiri kandidata.", .9,.51,.8), "pregled-brojeva");
});

test("dva eksplicitna obrazloženja i dvije radnje uz zajedničku temu", () => {
  const x = "Let je otkazan zbog tehničkog kvara.";
  assert.equal(odluka(x, "Let je otkazan jer se pojavila gusta magla.", .9,.60,.8), "pregled-uzroka");
  assert.equal(odluka(x, "Let je otkazan zbog kvara motora.", .9,.60,.8), "kandidat");
  const y = "The workers painted metal cabinets in the central office.";
  assert.equal(odluka(y,"The workers moved metal cabinets in the central office.",.74,.34,.8),"pregled-radnje");
  assert.equal(odluka(y,"The workers painted metal cabinets at the office.",.74,.34,.8),"dodatni-kandidat");
});

test("stotinu jedinica nije udio i broj veći od stotinu ne gubi početak", () => {
  const x = "Trošak prijevoza povećao se za ";
  assert.equal(pregledUdjela(x+"stotinu jedinica.", x+"1 %.", .72,.55), false);
  for (const n of ["sto dvadeset", "dvjesto dvadeset", "tisuću dvadeset"])
    assert.equal(pregledUdjela(x+n+" posto.", x+"20 %.", .72,.55), false);
  assert.equal(odluka(x+"dvjesto dvadeset posto.", x+"20 %.", .90,.55,.8), "pregled-brojeva");
  assert.equal(pregledUdjela(x+"jednu četvrtinu.", x+"25 %.", .72,.55), true);
});

test("suprotan vremenski odnos zahtijeva zajednički događaj", () => {
  const x = "Novac je primljen prije potpisivanja ugovora.";
  assert.equal(odluka(x,"Novac je primljen tek nakon potpisivanja ugovora.",.93,.7,.8),"pregled-vremena");
  assert.equal(odluka(x,"Novac je primljen nakon isporuke i prije potpisivanja ugovora.",.93,.7,.8),"kandidat");
  assert.equal(odluka("The sample arrived before the meeting.", "The sample arrived after the meeting.",.9,.7,.8),"pregled-vremena");
  assert.equal(pregledUdjela("Broj prijava porastao je za 5 % prije utrke.", "Broj prijava porastao je za 5 % nakon utrke.",.77,.6),false);
});

test("učestalost se razlikuje od smjera druge promjene", () => {
  assert.equal(odluka("Prihod je češće rastao.", "Prihod je rjeđe rastao.",.97,.55,.8),"pregled-smjera");
  assert.equal(odluka("Expenses increased more frequently.", "Expenses increased less frequently.",.97,.55,.8),"pregled-smjera");
});

test("jednaki iznosi s veličinama ne traže ručni pregled", () => {
  for (const [a,b] of [["2 km","2000 m"],["1,25 kg","1250 g"],["2000 mWh","2 Wh"],["2 milijuna eura","2000000 EUR"],
    ["dvjesto četrdeset tisuća litara","240000 l"],["milijardu dolara","1000000000 USD"]])
    assert.equal(odluka("Iznos je "+a,"Iznos je "+b,.95,.6,.8),"kandidat",a);
  for (const [a,b] of [["2 kg","2 km"],["1 MW","1 mW"],["3 kW","3 kWh"],["5 m/s","5 m"],["5 eura","5 dolara"],
    ["9007199254740993","9007199254740992"],["tri milijuna","tri milijarde"]])
    assert.equal(odluka("Iznos je "+a,"Iznos je "+b,.95,.6,.8),"pregled-brojeva",a);
});

test("valuta ispred iznosa i dvosmislen razdjelnik", () => {
  for (const [a,b] of [["€100","100 EUR"],["USD 12,25","12.25 dolara"]])
    assert.equal(odluka(a,b,.95,.6,.8), "kandidat");
  for (const [a,b] of [["€100","$100"],["1.000 EUR","1 EUR"],["$5 EUR","5 EUR"]])
    assert.equal(odluka(a,b,.95,.6,.8), "pregled-brojeva");
});
