import assert from "node:assert/strict";
import { test } from "node:test";
import { core, doaj, kljucneRijeci, narodneNovine, nizovi, openAire, openAlex, provjeriIzravno, type Trazilica } from "../src/pretraga-izvora.ts";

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

test("OpenAIRE daje sazetak bez oznaka i stranicu zapisa prije DOI-ja", async () => {
  let u = "";
  const s = openAire(async (x) => (u = x, b(JSON.stringify({ results: [
    { descriptions: ["<jats:p>Prvi &amp; drugi</jats:p>"], instances: [{ urls: ["https://doi.org/10.1/x", "http://repozitorij.example/1"] }, { urls: ["https://hrcak.srce.hr/12"] }] },
    { descriptions: ["Bez adrese"], instances: [{ urls: ["ftp://x"] }] }, { descriptions: null, instances: [{ urls: ["https://a.example/"] }] }] }))));
  assert.deepEqual((await s.trazi("a b")).map((k) => [k.url, k.tekst!.trim()]), [["https://hrcak.srce.hr/12", "Prvi & drugi"]]);
  assert.match(u, /^https:\/\/api\.openaire\.eu\/.*search=a\+b/);
  assert.equal(s.upiti!(T)[0], kljucneRijeci(T, 4));
});

test("OpenAIRE uz odlomak pita i po recenici, pa vlastiti tekst ne potisne prepisani", () => {
  const prepisano = "Neki podaci ukazuju da među mladima postoji negativan stav prema učenju matematike.", vlastito = "Najneobjašnjivije međuuniverzitetske interdisciplinarnosti preispitujemo eksperimentalno.";
  const u = openAire(async () => b("{}")).upiti!(`${vlastito} ${prepisano}`);
  assert.notEqual(u[0], kljucneRijeci(prepisano, 4));
  assert.ok(u.includes(kljucneRijeci(prepisano, 4)));
});

test("OpenAlex bez navodnika odbacuje presirok upit", async () => {
  const s = (count: number) => openAlex(async () => b(JSON.stringify({ meta: { count }, results: [{ locations: [{ landing_page_url: null, pdf_url: "https://a.example/x.pdf" }] }, { locations: [] }] })));
  assert.deepEqual(await s(3).trazi("rijetke riječi"), [{ url: "https://a.example/x.pdf" }]);
  assert.deepEqual(await s(5000).trazi("česte riječi"), []);
  assert.equal((await s(5000).trazi('"točan niz"')).length, 1);
  assert.ok(s(1).upiti!(T)[0].startsWith('"'));
});
