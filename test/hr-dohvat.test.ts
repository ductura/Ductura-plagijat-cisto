import test from "node:test";
import assert from "node:assert/strict";
import { duljinaLcs, izmjeriDohvat } from "../bench/hr-dohvat.ts";

const red = (tekst: string, leme = tekst) => {
  const cilj = leme.split(" ");
  return tekst.split(" ").map((oblik, i) => ({ oblik, lema: cilj[i] }));
};
const leme = "grad brod vlak prolaziti uz kuća mali selo";
const r = red("gradovi brodovi vlakovi prolaze uz kuće malih sela", leme);
const train = [red(leme), ...r.map(t => [t])];
const druga = red("mladi znanstvenici prikupljaju podatke o temperaturi mora ljeti");

test("nema duplikata niti pristupa sadržaju kontrola pri učenju", () => {
  const x = izmjeriDohvat(train, [r,r,red(leme)], [r,druga,druga]);
  assert.equal(x.izvora, 1);
  assert.equal(x.upita, 1);
  assert.equal(x.kontrola, 1);
  assert.equal(x.promijenjenihRijeci, 7);
  assert.equal(x.oblici.tocneOznakeIzmijenjenih, 0);
  assert.equal(x.leme.tocneOznakeIzmijenjenih, 1);
  assert.equal(x.leme.oznaceneKontrole, 0);
  assert.throws(() => izmjeriDohvat(train, [r], [r]));
});

test("kontrola sa šest istih različitih pojmova ulazi u upozorenja, ponovljena riječ ne", () => {
  const x = izmjeriDohvat(train, [r], [red("gradovi brodovi vlakovi prolaze uz kuće drugih ljudi"),
    red("gradovi gradovi gradovi gradovi gradovi gradovi gradovi gradovi")]);
  assert.equal(x.kontrola, 2);
  assert.equal(x.oblici.oznaceneKontrole, 1);
  assert.equal(x.leme.oznaceneKontrole, 1);
});

test("šest susjednih tokena mora se podudarati istim redoslijedom i može biti na kraju upita", () => {
  const x = izmjeriDohvat(train, [r], [
    red("ljudi drugih vlakovi prolaze uz kuće malih sela"),
    red("ljudi drugih prolaze vlakovi uz kuće malih sela"),
    red("gradovi brodovi vlakovi ljudi drugih kuće malih sela"),
  ]);
  assert.equal(x.oblici.oznaceneKontrole, 3);
  assert.equal(x.oblici.sestUzastopnih.oznaceneKontrole, 1);
  assert.equal(x.leme.sestUzastopnih.prviTocan, 1);
  assert.equal(x.leme.sestUzastopnih.krivihIzvoraMedjuPet, 0);
});

test("dva podudarna izvora broje se odvojeno od prve oznake i od broja kontrola", () => {
  const r2 = red("grad brodovi vlakovi prolaze uz kuće malih sela", leme);
  const x = izmjeriDohvat(train, [r,r2], [red("grad brod vlak prolaziti uz kuća mali grad")]);
  assert.deepEqual(x.leme.sestUzastopnih, {
    prviTocan: 1, prviKriv: 1, tocanMedjuPet: 2, krivihIzvoraMedjuPet: 2,
    oznaceneKontrole: 1, izvoraNaKontrolama: 2,
  });
});

test("LCS čuva redoslijed i ne broji jedno mjesto više puta", () => {
  const a = "a b c d e f g h".split(" ");
  assert.equal(duljinaLcs(a, [...a].reverse()), 1);
  assert.equal(duljinaLcs(Array(8).fill("a"), a), 1);
  assert.equal(duljinaLcs(a, Array(8).fill("a")), 1);
  assert.equal(duljinaLcs(Array(8).fill("a"), Array(6).fill("a")), 6);
  assert.equal(duljinaLcs(a, "a b k d e l f h".split(" ")), 6);
});

test("LCS s preskocima prepoznaje šest od osam, a obratni redoslijed odbija", () => {
  const x = izmjeriDohvat(train, [r], [red("gradovi brodovi rijeke prolaze uz kuće svih sela"),
    red("sela malih kuće uz prolaze vlakovi brodovi gradovi")]);
  assert.equal(x.oblici.oznaceneKontrole, 2);
  assert.equal(x.oblici.sestUzastopnih.oznaceneKontrole, 0);
  assert.equal(x.oblici.sestLcs.oznaceneKontrole, 1);
  assert.equal(x.leme.sestLcs.prviTocan, 1);
});
