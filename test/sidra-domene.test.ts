import { test } from "node:test";
import assert from "node:assert/strict";
import { domenskaSidra, domenskaSlicnost, kanonBroja } from "../src/sidra-domene.ts";
import { PredmemorijaVektora, hashRecenice } from "../src/predmemorija.ts";

test("kanon broja: decimala i tisućice", () => {
  assert.equal(kanonBroja("0,62"), "0.62");
  assert.equal(kanonBroja("1.240"), "1240");
  assert.equal(kanonBroja("3.180"), "3180");
});

test("sidra: tlak u oba zapisa", () => {
  assert.ok(domska("tlak 140/90 mmHg").has("tlak 140/90"));
  assert.ok(domska("tlak 140 prema 90").has("tlak 140/90"));
  function domska(t: string) { return domenskaSidra(t).jaka; }
});

test("sidra: doza riječju i znamenkom", () => {
  assert.ok(domenskaSidra("doza od pet miligrama").jaka.has("5 mg"));
  assert.ok(domenskaSidra("doza od 5 mg").jaka.has("5 mg"));
});

test("sidra: p vrijednost i razina značajnosti isti podatak", () => {
  assert.ok(domenskaSidra("razlika je značajna, p < 0,05").jaka.has("znacajnost 5 posto"));
  assert.ok(domenskaSidra("na razini značajnosti od pet posto").jaka.has("znacajnost 5 posto"));
});

test("sidra: korelacija i uzorak", () => {
  assert.ok(domenskaSidra("r = 0,62").jaka.has("r=0.62"));
  assert.ok(domenskaSidra("n = 860").jaka.has("860 ispitanik"));
  assert.ok(domenskaSidra("860 studenata").jaka.has("860 ispitanik"));
  assert.ok(domenskaSidra("1.240 pacijenata").jaka.has("1240 pacijent"));
  assert.ok(domenskaSidra("1240 bolesnika").jaka.has("1240 pacijent"));
});

test("medicinska parafraza hvata se sidrima", () => {
  const o = domenskaSlicnost(
    "Početna doza lijeka iznosi 5 mg jednom dnevno, a po potrebi se povećava na 10 mg.",
    "Terapija započinje s pet miligrama na dan i prema potrebi raste na deset miligrama.",
  );
  assert.ok(o.postotak >= 40, String(o.postotak));
  assert.deepEqual(o.zajednickaSidra, ["10 mg", "5 mg"]);
});

test("statistička parafraza hvata se sidrima", () => {
  const o = domenskaSlicnost(
    "Uzorak je činilo 860 studenata, a stopa odaziva bila je 71 posto.",
    "Istraživanje je obuhvatilo n = 860 ispitanika uz odaziv od 71%.",
  );
  assert.ok(o.postotak >= 40, String(o.postotak));
});

test("isti tlak bez sadržaja nije visoka ocjena", () => {
  const o = domenskaSlicnost(
    "Tlak 120/80 izmjeren je ujutro prije doručka u tihoj prostoriji.",
    "Brojke 120/80 otisnute su na kutiji novog aparata iz kataloga.",
  );
  assert.ok(o.postotak < 50, String(o.postotak));
});

test("predmemorija: pogodak, LRU granica i batchovi", () => {
  const p = new PredmemorijaVektora(2);
  p.spremi("Prva rečenica.", [1, 0]);
  p.spremi("Druga rečenica.", [0, 1]);
  assert.deepEqual(p.dohvati("  prva   rečenica. "), [1, 0]);
  p.spremi("Treća rečenica.", [1, 1]);
  assert.equal(p.velicina, 2);
  assert.equal(p.dohvati("Druga rečenica."), undefined);
  const { vektori, batchovi } = p.razdvoji(
    ["Prva rečenica.", "Nova jedna.", "Nova dvije.", "Nova tri."], 2);
  assert.deepEqual(vektori[0], [1, 0]);
  assert.equal(batchovi.length, 2);
  assert.deepEqual(batchovi[0].indeksi, [1, 2]);
  assert.equal(hashRecenice("A  B"), hashRecenice("a b"));
});
