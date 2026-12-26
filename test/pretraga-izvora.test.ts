import assert from "node:assert/strict";
import { test } from "node:test";
import { core, doaj, narodneNovine, nizovi, provjeriIzravno, type Trazilica } from "../src/pretraga-izvora.ts";

const T = "Dozvola se izdaje na rok od najdulje trideset godina i obuhvaća istražno razdoblje te razdoblje eksploatacije koje započinje izravnom dodjelom koncesije investitoru.";
const b = (s: string) => new TextEncoder().encode(s);

test("nizovi su doslovni, ne preklapaju se i ne prelaze interpunkciju", () => {
  const n = nizovi(`${T} Drugo, kratko.`);
  assert.equal(n.length, 2); // u 23 riječi stanu samo dva niza izabrana po težini
  for (const x of n) assert.ok(T.includes(x) && x.split(" ").length === 7);
  assert.deepEqual(nizovi("Jedan, dva."), []);
  assert.equal(nizovi("Pasjak, Rupa, Goričan, Požane")[0], "Pasjak Rupa Goričan Požane");
  assert.ok(nizovi(T, 3, 4).every((x) => x.split(" ").length === 4));
  assert.equal(nizovi("riječi: „od stavka devet ovoga članka”")[0], "od stavka devet ovoga članka");
});

test("trazilice citaju adrese i tekst iz odgovora", async () => {
  let u = "";
  const nn = await narodneNovine(async (x) => (u = x, b('<a href="/clanci/sluzbeni/2012_01_1_1.html"><a href="/clanci/sluzbeni/2012_01_1_1.html">'))).trazi("a b");
  assert.deepEqual(nn, [{ url: "https://narodne-novine.nn.hr/clanci/sluzbeni/2012_01_1_1.html" }]);
  assert.match(u, /upit=%22a\+b%22.*kategorija=1/);
  const d = await doaj(async () => b(JSON.stringify({ results: [{ id: "x", bibjson: { abstract: "s", link: [{ type: "fulltext", url: "https://hrcak.srce.hr/1" }] } }] }))).trazi("a");
  assert.deepEqual(d, [{ url: "https://hrcak.srce.hr/1", tekst: "s" }]);
  const c = await core(async () => b(JSON.stringify({ results: [{ id: 5, fullText: "p" }] }))).trazi("a");
  assert.deepEqual(c, [{ url: "https://core.ac.uk/works/5", tekst: "p" }]);
});

test("otvara sve kandidate dok motor ne potvrdi, a tudji tekst ne prijavljuje", async () => {
  const t: Trazilica = { naziv: "t", trazi: async () => [{ url: "krivo" }, { url: "pada" }, { url: "pravo" }] };
  const otvori = async (u: string) => { if (u === "pada") throw new Error("ne radi"); return u === "pravo" ? `Uvod. ${T} Kraj.` : "Sasvim drugačija stranica o vremenu na moru i kopnu tijekom ljeta."; };
  const i = await provjeriIzravno(T, [t], otvori);
  assert.deepEqual([i.dokazi.length, i.dokazi[0].url, i.dokazi[0].udio, i.upita, i.otvoreno, i.greske.length], [1, "pravo", 1, 1, 3, 1]);
  const prazno = await provjeriIzravno("Ovo je potpuno izmišljena rečenica koju nitko nikada prije nije nigdje napisao ni objavio.", [t], otvori);
  assert.equal(prazno.dokazi.length, 0);
  assert.equal((await provjeriIzravno(T, [{ naziv: "p", trazi: async (n) => n.split(" ").length === 4 ? [{ url: "pravo" }] : [] }], otvori)).dokazi[0].url, "pravo");
  assert.equal((await provjeriIzravno(T, [{ naziv: "p", trazi: async (n) => n.split(" ").length === 4 ? [{ url: "pravo" }] : [] }], otvori, { kratki: 0 })).dokazi.length, 0);
});

test("pad jedne trazilice ne rusi ostale", async () => {
  const i = await provjeriIzravno(T, [{ naziv: "a", trazi: async () => { throw new Error("503"); } }, { naziv: "b", trazi: async () => [{ url: "u", tekst: T }] }], async () => "");
  assert.equal(i.dokazi[0].trazilica, "b");
  assert.ok(i.greske.length > 0);
});
