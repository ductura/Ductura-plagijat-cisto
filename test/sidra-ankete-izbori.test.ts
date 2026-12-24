import { test } from "node:test";
import assert from "node:assert/strict";
import { domenskaSidra, domenskaSlicnost } from "../src/sidra-domene.ts";

const jaka = (t: string) => domenskaSidra(t).jaka;

test("postotni bodovi i pp isti su podatak, nisu postotak", () => {
  assert.ok(jaka("razlika je 4 postotna boda").has("4 pp"));
  assert.ok(jaka("vodi za 4 pp").has("4 pp"));
  assert.ok(!jaka("vodi za 4 pp").has("4 posto"));
});

test("pogreška uzorka u oba zapisa", () => {
  assert.ok(jaka("pogrešku uzorka od ±3 posto").has("pogreska 3 pp"));
  assert.ok(jaka("granica pogreške 3 postotna boda").has("pogreska 3 pp"));
});

test("izlaznost i izborni prag", () => {
  assert.ok(jaka("izlaznost na izborima bila je 52 posto").has("izlaznost 52 posto"));
  assert.ok(jaka("na glasanje je izašlo 52% birača").has("izlaznost 52 posto"));
  assert.ok(jaka("izborni prag od 5 posto").has("prag 5 posto"));
  assert.ok(jaka("prag od 5% za ulazak").has("prag 5 posto"));
});

test("mandati, zastupnici i glasovi", () => {
  assert.ok(jaka("osvojila 76 mandata od ukupno 151 zastupničkog mjesta").has("76 mandat"));
  assert.ok(jaka("osvojila 76 mandata od ukupno 151 zastupničkog mjesta").has("151 mandat"));
  assert.ok(jaka("dobio je 76 od 151 zastupnika").has("76 mandat"));
  assert.ok(jaka("dobio je 76 od 151 zastupnika").has("151 mandat"));
  assert.ok(jaka("vlada ima potporu 61 zastupnika").has("61 mandat"));
  assert.ok(jaka("većina broji 61 mandat").has("61 mandat"));
  assert.ok(jaka("osvojila 320.000 glasova").has("320000 glas"));
  assert.ok(jaka("glasalo je 320 tisuća birača").has("320000 glas"));
});

test("tisuće riječju i goli broj s tisućicama", () => {
  assert.ok(jaka("12 tisuća klikova").has("12000 klik"));
  assert.ok(jaka("12.000 klikova").has("12000 klik"));
  assert.ok(jaka("broj samaca narastao je s 320 tisuća na 410 tisuća").has("320000"));
  assert.ok(jaka("broj samaca porastao je s 320.000 na 410.000").has("410000"));
  assert.ok(jaka("stanovništvo poraslo s 15.000 na 60.000").has("15000"));
  assert.ok(jaka("stanovništvo poraslo s 15000 na 60000").has("60000"));
  assert.ok(jaka("doseg bio je pola milijuna ljudi").has("500000 ljudi"));
  assert.ok(jaka("kampanja je dosegla 500.000 ljudi").has("500000 ljudi"));
});

test("omjeri riječima", () => {
  assert.ok(jaka("svaki treći stanovnik").has("33 posto"));
  assert.ok(jaka("svaki četvrti kupac").has("25 posto"));
  assert.ok(jaka("svaki drugi građanin").has("50 posto"));
  assert.ok(jaka("dva od tri ispitanika").has("67 posto"));
  assert.ok(jaka("dvotrećinska većina").has("67 posto"));
});

test("fertilitet i brak na tisuću stanovnika", () => {
  assert.ok(jaka("stopa fertiliteta iznosi 1,4 djeteta po ženi").has("fertilitet 1.4"));
  assert.ok(jaka("žena u prosjeku rodi 1.4 djece").has("fertilitet 1.4"));
  assert.ok(jaka("broj brakova pao je na 4,2 na tisuću stanovnika").has("4.2 na1000"));
  assert.ok(jaka("na 1000 stanovnika sklapa se 4.2 braka").has("4.2 na1000"));
});

test("marketing: CTR, CPC, ROI, konverzija, udio, otvaranje", () => {
  assert.ok(jaka("CTR oglasa iznosio je 1,8 posto").has("ctr 1.8 posto"));
  assert.ok(jaka("stopa klikova na oglas bila je 1.8%").has("ctr 1.8 posto"));
  assert.ok(jaka("cijena po kliku iznosila je 0,45 eura").has("cpc 0.45"));
  assert.ok(jaka("CPC je bio 0.45 EUR").has("cpc 0.45"));
  assert.ok(jaka("povrat na ulaganje bio je 3,2 puta veći od troška").has("roi 3.2"));
  assert.ok(jaka("ROI kampanje iznosio je 3.2").has("roi 3.2"));
  assert.ok(jaka("stopa konverzije porasla je na 2,4 posto").has("konverzija 2.4 posto"));
  assert.ok(jaka("tržišni udio brenda porastao je na 18 posto").has("udio trzista 18 posto"));
  assert.ok(jaka("marka sada drži 18% tržišta").has("udio trzista 18 posto"));
  assert.ok(jaka("stopa otvaranja 24 posto").has("otvaranje 24 posto"));
  assert.ok(jaka("poruku je otvorilo 24% primatelja").has("otvaranje 24 posto"));
});

test("anketirani, građani i ispitanici uz broj", () => {
  assert.ok(jaka("sudjelovalo 1.200 građana").has("1200 ispitanik"));
  assert.ok(jaka("ispitivanje na 1200 anketiranih").has("1200 ispitanik"));
});

test("parafraza sociologije, politologije i marketinga iznad praga, drugi rad ispod", () => {
  const s = domenskaSlicnost(
    "Svaki treći stanovnik grada živi u samačkom kućanstvu.",
    "U domaćinstvu od jedne osobe živi 33 posto stanovnika grada.");
  assert.ok(s.postotak >= 40, String(s.postotak));
  const p = domenskaSlicnost(
    "Koalicija je osvojila 76 mandata od ukupno 151 zastupničkog mjesta.",
    "Savez stranaka dobio je 76 od 151 zastupnika u Saboru.");
  assert.ok(p.postotak >= 40, String(p.postotak));
  const m = domenskaSlicnost(
    "Kampanja je dosegla 500.000 ljudi i donijela 12.000 klikova.",
    "Doseg kampanje bio je pola milijuna ljudi, uz 12 tisuća klikova.");
  assert.ok(m.postotak >= 40, String(m.postotak));
  const drugi = domenskaSlicnost(
    "Koalicija je osvojila 76 mandata od ukupno 151 zastupničkog mjesta.",
    "Koalicijski pregovori traju tjednima nakon izbora.");
  assert.ok(drugi.postotak < 40, String(drugi.postotak));
});
