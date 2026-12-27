import assert from "node:assert/strict";
import { test } from "node:test";
import { blizu, core, doaj, kljucneRijeci, narodneNovine, nizovi, openAire, openAlex, provjeriIzravno, type Trazilica } from "../src/pretraga-izvora.ts";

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
  const nn = await narodneNovine(async (x) => (u = x, b('<a href="/clanci/sluzbeni/2012_01_1_1.html"><a href="/clanci/sluzbeni/2012_01_1_1.html">'))).trazi(`"a b"`);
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

test("OpenAlex pita rijeci blizu jedna drugoj po recenici i odbacuje presirok upit", async () => {
  const s = (count: number) => openAlex(async () => b(JSON.stringify({ meta: { count }, results: [{ locations: [{ landing_page_url: null, pdf_url: "https://a.example/x.pdf" }] }, { locations: [] }] })));
  assert.deepEqual(await s(3).trazi("q"), [{ url: "https://a.example/x.pdf" }]);
  assert.deepEqual(await s(5000).trazi("q"), []);
  const prepisano = "Pčelari s otoka bilježe datume cvatnje kadulje u male bilježnice.", vlastito = "Najneobjašnjivije međuuniverzitetske interdisciplinarnosti preispitujemo eksperimentalno i dugotrajno.";
  assert.ok(s(1).upiti!(`${vlastito} ${prepisano}`).includes('"Pčelari bilježe cvatnje bilježnice"~25'));
  assert.equal(blizu("Ovo je sve što ima."), undefined, "prekratke rijeci pogadjaju sve");
  assert.deepEqual(s(1).upiti!("Ovo je baš sve što on tu ima."), ['"Ovo je baš sve što on tu"']);
});

test("izmijenjena recenica daje isti upit kad kljucne rijeci ostanu", () => {
  const skup = (u?: string) => u!.match(/\p{L}+/gu)!.sort();
  assert.deepEqual(skup(blizu("Pčelari s otoka datume bilježe cvatnje u male bilježnice.")), skup(blizu("Pčelari s otoka bilježe datume cvatnje kadulje u male bilježnice.")));
});

test("OpenAlex: Hrcak i DOI prije posluzitelja koji odbijaju automate, najvise dvije adrese po radu", async () => {
  const rad = (...a: string[]) => ({ locations: a.map((landing_page_url) => ({ landing_page_url })) });
  const s = openAlex(async () => b(JSON.stringify({ meta: { count: 2 }, results: [rad("https://doaj.org/article/1", "https://www.ncbi.nlm.nih.gov/pmc/articles/1", "http://dx.doi.org/10.1/x", "https://doi.org/10.1/x"), rad("https://www.croris.hr/x", "https://doi.org/10.1/y", "https://hrcak.srce.hr/7")] })));
  assert.deepEqual((await s.trazi("q")).map((k) => k.url), ["https://doi.org/10.1/x", "https://hrcak.srce.hr/7", "https://doaj.org/article/1", "https://doi.org/10.1/y"]);
});

test("Narodne novine: tocan niz, pa sve dulje rijeci recenice; presirok odgovor se odbacuje", async () => {
  const s = (n: string) => narodneNovine(async () => b(`${n} dokumenata <a href="/clanci/sluzbeni/2012_01_1_1.html">`));
  const u = s("1").upiti!("Obveznik podnosi prijavu poreza na motorno vozilo nadležnoj ispostavi. Vrijedi odmah.");
  assert.ok(u[0].startsWith('"'));
  assert.ok(u.includes("nadležnoj ispostavi obveznik podnosi prijavu motorno poreza vozilo"));
  assert.deepEqual([(await s("60").trazi("a b")).length, (await s("1.200").trazi("a b")).length, (await s("1.200").trazi('"a b"')).length], [1, 0, 1]);
});

test("vise upita ide u jednom zahtjevu, a presirok se odvaja od ostalih", async () => {
  const pitano: string[] = [], sirok = '"siroki pojam opcenito"~25', broj = (q: string) => (q.includes("siroki") ? 900 : 1);
  const s = openAlex(async (u) => { const q = new URL(u).searchParams.get("search")!; pitano.push(q); return Buffer.from(JSON.stringify({ meta: { count: broj(q) }, results: q.includes("luka") ? [{ locations: [{ landing_page_url: "https://a.example/luka" }] }] : [] })); });
  assert.deepEqual((await s.skupno!.trazi(['"stara luka"~25', '"novi nasip"~25'])).map((k) => k.url), ["https://a.example/luka"]);
  assert.deepEqual(pitano, ['("stara luka"~25) OR ("novi nasip"~25)']);
  assert.deepEqual((await s.skupno!.trazi([sirok, '"stara luka"~25'])).map((k) => k.url), ["https://a.example/luka"]);
});

test("stranica zapisa ne otvara se ako je njezin sazetak vec u odgovoru", async () => {
  const rad = (u: string) => ({ abstract_inverted_index: { Stara: [0], luka: [1] }, locations: [{ landing_page_url: u }] });
  const s = openAlex(async () => Buffer.from(JSON.stringify({ meta: { count: 3 }, results: [rad("https://www.croris.hr/crosbi/publikacija/1"), rad("https://urn.nsk.hr/urn:nbn:hr:1:2"), rad("https://hrcak.srce.hr/12")] })));
  assert.deepEqual(await s.trazi("x"), [{ url: "https://www.croris.hr/crosbi/publikacija/1", tekst: "Stara luka" }, { url: "https://urn.nsk.hr/urn:nbn:hr:1:2", tekst: "Stara luka" }, { url: "https://hrcak.srce.hr/12" }]);
});

test("velik skupni upit ide najvise jednom u sekundi", async () => {
  const kad: number[] = [], s = openAlex(async () => { kad.push(Date.now()); return Buffer.from(JSON.stringify({ meta: { count: 0 }, results: [] })); }), n = Array.from({ length: 7 }, (_, i) => `"a${i} b c"~25`);
  await Promise.all([s.skupno!.trazi(n), s.skupno!.trazi(n), s.skupno!.trazi(n.slice(0, 6))]);
  kad.sort((a, b) => a - b);
  assert.ok(kad[1] - kad[0] < 200 && kad[2] - kad[0] >= 1000, JSON.stringify(kad));
});
