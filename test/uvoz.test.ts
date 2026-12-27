import test from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { procitajRad } from "../src/citanje/index.ts";
import { uveziMapu } from "../src/uvoz/mapa.ts";
import { pokupi, popisDabra, prepoznaj, spremiPopis, spremiStranicu } from "../src/uvoz/preuzimanje.ts";
import type { JavniIzvor } from "../src/baza/pg-zbirka.ts";
import { dozvolaIzvora } from "../src/uvoz/dozvola.ts";
import { HostOdbio, PristojnaMreza, RobotsZabranjuje } from "../src/uvoz/mreza.ts";
import { uvezi } from "../src/uvoz/uvoz.ts";

const CC = "https://creativecommons.org/licenses/";
const OTVOREN = "info:eu-repo/semantics/openAccess";

test("dozvola: samo izricita CC0, CC BY i CC BY-SA", () => {
  assert.deepEqual(dozvolaIzvora([OTVOREN, `${CC}by/4.0/`]), { ok: true, licenca: "CC BY 4.0" });
  assert.deepEqual(dozvolaIzvora([`Autori zadržavaju prava, ${CC}by-sa/4.0/deed.hr`]), { ok: true, licenca: "CC BY-SA 4.0" });
  assert.deepEqual(dozvolaIzvora(["https://creativecommons.org/publicdomain/zero/1.0/"]), { ok: true, licenca: "CC0 1.0" });
  assert.ok(dozvolaIzvora([`for any lawful, non-commercial and commercial purpose, ${CC}by/4.0/`]).ok);
  const ne: [string[], string][] = [
    [[`for non-commercial purposes only, ${CC}by/4.0/`], "ogranicena-licenca"],
    [[OTVOREN], "nejasna-licenca"], [[], "nejasna-licenca"],
    [["Open Access journal, free of charge as long as authors are credited"], "nejasna-licenca"],
    [["CC BY 4.0"], "nejasna-licenca"],
    [[`${CC}by/4.0/`, `${CC}by-sa/4.0/`], "nejasna-licenca"],
    [[`${CC}by-nc/4.0/`], "ogranicena-licenca"], [[`${CC}by-nc-nd/4.0/`, `${CC}by/4.0/`], "ogranicena-licenca"],
    [["http://rightsstatements.org/vocab/InC/1.0/"], "ogranicena-licenca"],
    [["info:eu-repo/semantics/embargoedAccess", `${CC}by/4.0/`], "zatvoren-pristup"],
  ];
  for (const [prava, razlog] of ne) assert.deepEqual(dozvolaIzvora(prava), { ok: false, razlog }, prava.join());
});

function lazna(odgovori: Record<string, [number, string, Record<string, string>?]>) {
  let sada = 0;
  const zahtjevi: [number, string][] = [];
  const mreza = new PristojnaMreza({
    sada: () => sada, cekaj: async (ms) => { sada += ms; },
    fetch: async (u) => { zahtjevi.push([sada / 1000, u]); const [s, t, h] = odgovori[u] ?? [404, ""]; return new Response(t, { status: s, headers: h }); },
  });
  return { mreza, zahtjevi };
}

test("mreza: robots prije prvog zahtjeva, pauza iz Crawl-delay, zabrana vrijedi i za upit", async () => {
  const { mreza, zahtjevi } = lazna({ "https://a.hr/robots.txt": [200, "User-agent: *\nCrawl-delay: 30\nDisallow: /search\nDisallow: /*?x"], "https://a.hr/1": [200, "1"], "https://a.hr/2": [200, "2"] });
  await Promise.all([mreza.dohvati("https://a.hr/1"), mreza.dohvati("https://a.hr/2")]);
  assert.deepEqual(zahtjevi, [[0, "https://a.hr/robots.txt"], [30, "https://a.hr/1"], [60, "https://a.hr/2"]]);
  await assert.rejects(mreza.dohvati("https://a.hr/search/1"), RobotsZabranjuje);
  await assert.rejects(mreza.dohvati("https://a.hr/1?x=1"), RobotsZabranjuje);
  assert.equal(zahtjevi.length, 3);
});

test("mreza: duga pauza se postuje cijela, a predugacka znaci da se host ne koristi", async () => {
  const s = (n: number) => lazna({ "https://a.hr/robots.txt": [200, `User-agent: *\nCrawl-delay: ${n}`], "https://a.hr/1": [200, "1"], "https://a.hr/2": [200, "2"] });
  const { mreza, zahtjevi } = s(600);
  await mreza.dohvati("https://a.hr/1"); await mreza.dohvati("https://a.hr/2");
  assert.deepEqual(zahtjevi.map(([t]) => t), [0, 600, 1200]);
  const dan = s(86_400);
  await assert.rejects(dan.mreza.dohvati("https://a.hr/1"), HostOdbio);
  assert.equal(dan.zahtjevi.length, 1);
});

test("mreza: host koji odbije vise se ne dira, a nedostupan robots znaci ne", async () => {
  const { mreza, zahtjevi } = lazna({ "https://b.hr/1": [429, ""], "https://c.hr/robots.txt": [500, ""], "https://c.hr/1": [200, "x"],
    "https://d.hr/1": [302, "", { location: "https://e.hr/tajno" }], "https://e.hr/robots.txt": [200, "User-agent: *\nDisallow: /"] });
  for (let i = 0; i < 2; i++) await assert.rejects(mreza.dohvati("https://b.hr/1"), HostOdbio);
  assert.equal(zahtjevi.filter(([, u]) => u === "https://b.hr/1").length, 1);
  await assert.rejects(mreza.dohvati("https://c.hr/1"), HostOdbio);
  await assert.rejects(mreza.dohvati("https://d.hr/1"), RobotsZabranjuje, "preusmjeravanje prolazi istu provjeru");
  await assert.rejects(mreza.dohvati("http://b.hr/1"), /https/);
});

test("mreza: posluzitelj koji kaze kad se vratiti dobije jos jedan zahtjev, samo jednom i nakon cijele pauze", async () => {
  const { mreza, zahtjevi } = lazna({ "https://b.hr/1": [429, "", { "retry-after": "40" }], "https://c.hr/1": [503, "", { "retry-after": "3600" }] });
  for (let i = 0; i < 2; i++) await assert.rejects(mreza.dohvati("https://b.hr/1"), HostOdbio);
  assert.deepEqual(zahtjevi.filter(([, u]) => u === "https://b.hr/1").map(([t]) => t), [5, 45]);
  await assert.rejects(mreza.dohvati("https://c.hr/1"), HostOdbio);
  assert.equal(zahtjevi.filter(([, u]) => u === "https://c.hr/1").length, 1, "predugacka pauza znaci ne");
});

const zapis = (n: number, prava: string, vrsta = "article") => `<record><header><identifier>oai:hrcak.srce.hr:${n}</identifier></header><metadata>
  <dc:title>Naslov ${n}</dc:title><dc:creator>Autor A</dc:creator><dc:date>2026</dc:date><dc:type>${vrsta}</dc:type><dc:rights>${prava}</dc:rights>
  <dc:identifier>https://hrcak.srce.hr/${n}</dc:identifier><dc:identifier>https://hrcak.srce.hr/file/${n}</dc:identifier></metadata></record>`;
const OAI = `<OAI-PMH><ListRecords>${zapis(1, `${CC}by/4.0/`)}${zapis(2, OTVOREN)}${zapis(3, `${CC}by/4.0/`)}${zapis(4, `${CC}by-nc-nd/4.0/`, "Diplomski rad")}
  <record><header status="deleted"><identifier>oai:hrcak.srce.hr:9</identifier></header></record></ListRecords></OAI-PMH>`;

test("uvoz: dohvaca samo dopustene, sken preskace, povucene brise", async () => {
  const dohvaceno: string[] = [], upisano: [JavniIzvor, number][] = [], uBazi = new Set(["oai:hrcak.srce.hr:9", "oai:hrcak.srce.hr:2"]);
  const primjer = (f: string) => readFileSync(new URL(`./primjeri/${f}`, import.meta.url));
  const r = await uvezi("hrcak", { dohvati: async (u) => {
    dohvaceno.push(u);
    return u.includes("/oai/") ? Buffer.from(OAI) : primjer(u.endsWith("/3") ? "sken.pdf" : "rad.pdf");
  } }, { upisi: async (i, t) => { upisano.push([i, t.length]); }, obrisi: async (id) => uBazi.delete(id) }, { od: "2026-12-01", najviseIzvora: 10 });
  assert.deepEqual(dohvaceno.slice(1), ["https://hrcak.srce.hr/file/1", "https://hrcak.srce.hr/file/3"]);
  assert.deepEqual(upisano.map((x) => x[0]), [{ id: "oai:hrcak.srce.hr:1", naslov: "Naslov 1", autori: "Autor A", godina: 2026, poveznica: "https://hrcak.srce.hr/1", licenca: "CC BY 4.0" }]);
  assert.deepEqual(r, { pregledano: 4, uvezeno: 1, povuceno: 2, preskoceno: { "nejasna-licenca": 1, "bez-teksta": 1, "ogranicena-licenca": 1 } });
  assert.equal(uBazi.size, 0, "povucen i onaj koji je izgubio dozvolu");
});

test("uvoz: objavljeni diplomski rad iz Dabra sa slobodnom licencom", async () => {
  const oai = `<OAI-PMH><ListRecords><record><header><identifier>oai:dabar.srce.hr:fakultet_12</identifier></header><metadata><dc:title>Naslov</dc:title>
    <dc:type>Diplomski rad (stručni)</dc:type><dc:type>thesis</dc:type><dc:rights>${CC}by-sa/4.0/</dc:rights></metadata>
    <about><provenance><originDescription><baseURL>https://repozitorij.primjer.hr/oai/</baseURL></originDescription></provenance></about></record></ListRecords></OAI-PMH>`;
  const upisano: JavniIzvor[] = [];
  const r = await uvezi("dabar", { dohvati: async (u) => u.includes("/oai/?") ? Buffer.from(oai) : readFileSync(new URL("./primjeri/rad.pdf", import.meta.url)) },
    { upisi: async (i) => { upisano.push(i); }, obrisi: async () => false }, { od: "2026-12-01", najviseIzvora: 1 });
  assert.equal(r.uvezeno, 1);
  const stani = async (o: object) => (await uvezi("dabar", { dohvati: async (u) => u.includes("/oai/?") ? Buffer.from(oai.replace("</ListRecords>", "<resumptionToken>t</resumptionToken></ListRecords>")) : readFileSync(new URL("./primjeri/rad.pdf", import.meta.url)) },
    { upisi: async () => {}, obrisi: async () => false }, { od: "2026-12-01", najviseIzvora: 99, najviseStranica: 1, ...o })).nepotpuno;
  assert.deepEqual([await stani({}), await stani({ najviseIzvora: 1 })], ["granica-stranica", "granica-izvora"]);
  assert.deepEqual([upisano[0].licenca, upisano[0].poveznica], ["CC BY-SA 4.0", "https://repozitorij.primjer.hr/object/fakultet:12/FILE0"]);
});

test("uvoz iz mape: ista pravila o dozvoli, samo datoteke iz te mape", async () => {
  const mapa = mkdtempSync(join(tmpdir(), "podudarnost-uvoz-"));
  try {
    copyFileSync(new URL("./primjeri/rad.pdf", import.meta.url), join(mapa, "rad.pdf"));
    copyFileSync(new URL("./primjeri/sken.pdf", import.meta.url), join(mapa, "sken.pdf"));
    const s = { datoteka: "rad.pdf", id: "a", naslov: "Diplomski rad", poveznica: "https://repozitorij.primjer.hr/a", licenca: `${CC}by/4.0/` };
    writeFileSync(join(mapa, "popis.json"), JSON.stringify([
      s, { ...s, id: "b", licenca: `${CC}by-nc/4.0/` }, { ...s, id: "c", licenca: undefined }, { ...s, id: "d", datoteka: "../rad.pdf" },
      { ...s, id: "e", datoteka: "nema.pdf" }, { ...s, id: "f", datoteka: "sken.pdf" }, { ...s, id: "g", poveznica: "x" }, { ...s, id: "h" },
    ]));
    const upisano: JavniIzvor[] = [];
    const r = await uveziMapu(mapa, { upisi: async (i, t) => { assert.ok(t.length > 100); upisano.push(i); }, imaVec: async (id) => id === "h" });
    assert.deepEqual(upisano.map((i) => [i.id, i.licenca]), [["a", "CC BY 4.0"]]);
    assert.deepEqual(r.preskoceno, { "ogranicena-licenca": 1, "nejasna-licenca": 1, "datoteka-izvan-mape": 1, "nema-datoteke": 1, "bez-teksta": 1, "nepotpun-zapis": 1, "vec-u-bazi": 1 });
  } finally { rmSync(mapa, { recursive: true }); }
});

test("provjera „nisam robot” na jednom repozitoriju zaustavlja cijeli uvoz iz Dabra", async () => {
  const zapisi = [1, 2].map((n) => `<record><header><identifier>oai:dabar.srce.hr:f${n}_1</identifier></header><metadata><dc:title>N</dc:title><dc:rights>${CC}by/4.0/</dc:rights></metadata>
    <about><provenance><originDescription><baseURL>https://f${n}.primjer.hr/oai/</baseURL></originDescription></provenance></about></record>`).join("");
  const zvano: string[] = [];
  const r = await uvezi("dabar", { dohvati: async (u) => {
    if (u.includes("/oai/?")) return Buffer.from(`<OAI-PMH><ListRecords>${zapisi}</ListRecords></OAI-PMH>`);
    zvano.push(u); throw new HostOdbio("418");
  } }, { upisi: async () => assert.fail(), obrisi: async () => false }, { od: "2026-12-01", najviseIzvora: 5 });
  assert.equal(zvano.length, 1);
  assert.equal(r.prekinuto, "host je odbio zahtjev");
});

test("preuzimanje uz osobu: popis ima samo dopustene radove, a preuzeti PDF prepoznaje se po naslovu i autoru", async () => {
  const rad = readFileSync(new URL("./primjeri/rad.pdf", import.meta.url)), c = await procitajRad(rad);
  assert.ok(c.ok);
  const naslov = c.rad.tekst.split("\n")[2], autor = c.rad.tekst.split(/\s+/)[2];
  const zapis = (n: number, naslov: string, cc: string, autor: string) => `<record><header><identifier>oai:dabar.srce.hr:f_${n}</identifier></header><metadata><dc:title>${naslov}</dc:title><dc:creator>${autor}, Ana</dc:creator>
    <dc:rights>${CC}${cc}/4.0/</dc:rights></metadata><about><provenance><originDescription><baseURL>https://f.primjer.hr/oai/</baseURL></originDescription></provenance></about></record>`;
  const zvano: string[] = [];
  const popis = await popisDabra({ dohvati: async (u) => { zvano.push(u); return Buffer.from(`<OAI-PMH><ListRecords>${zapis(1, `${naslov} : diplomski rad`, "by", autor)}${zapis(2, "Zatvoren rad", "by-nc", "X")}${zapis(3, "Rad koji jos nije preuzet &lt;b&gt;", "by-sa", "Horvat")}</ListRecords></OAI-PMH>`); } }, { od: "2026-12-01", broj: 10 });
  assert.deepEqual(popis.map((s) => s.datoteka), ["f-1.pdf", "f-3.pdf"]);
  assert.ok(zvano.length === 1 && zvano[0].startsWith("https://dabar.srce.hr/oai/"), "repozitorij se ne dira");

  const mapa = mkdtempSync(join(tmpdir(), "podudarnost-radovi-")), dolje = mkdtempSync(join(tmpdir(), "podudarnost-dolje-"));
  try {
    await spremiPopis(mapa, popis);
    const stranica = readFileSync(await spremiStranicu(mapa, popis), "utf8");
    assert.match(stranica, /Preuzeto 0 od 2/);
    assert.match(stranica, /href="https:\/\/f\.primjer\.hr\/object\/f:1\/FILE0"/);
    assert.doesNotMatch(stranica, /<b>/);
    writeFileSync(join(dolje, "skripta (1).pdf"), rad);
    copyFileSync(new URL("./primjeri/sken.pdf", import.meta.url), join(dolje, "racun.pdf"));
    writeFileSync(join(dolje, "slika.png"), "x");
    assert.deepEqual(await pokupi(dolje, mapa, Date.now() + 60_000, new Set()), { spremljeno: [], neprepoznato: [] }, "starije datoteke ostaju neotvorene");
    const videno = new Set<string>(), r = await pokupi(dolje, mapa, 0, videno);
    assert.deepEqual([r.spremljeno.map((s) => s.datoteka), r.neprepoznato], [["f-1.pdf"], ["racun.pdf"]]);
    assert.deepEqual(await pokupi(dolje, mapa, 0, videno), { spremljeno: [], neprepoznato: [] });
    assert.ok(existsSync(join(dolje, "skripta (1).pdf")), "izvorna datoteka ostaje");
    assert.match(readFileSync(await spremiStranicu(mapa, popis), "utf8"), /Preuzeto 1 od 2/);
    assert.equal((await spremiPopis(mapa, popis)).length, 2);
    const uvoz = await uveziMapu(mapa, { upisi: async () => {} });
    assert.deepEqual([uvoz.uvezeno, uvoz.preskoceno], [1, { "nema-datoteke": 1 }]);
  } finally { for (const m of [mapa, dolje]) rmSync(m, { recursive: true }); }
  const s = popis[0];
  assert.equal(prepoznaj(c.rad.tekst, [s, { ...s, id: "drugi" }]), null, "dva moguca rada nisu prepoznata");
  assert.equal(prepoznaj(c.rad.tekst, [{ ...s, autori: "Nepostojeci, Ivo" }]), null);
});

test("mreza: sucelju koje kaze previse zahtjeva daje se sve dulja pauza, najvise tri puta", async () => {
  const { mreza, zahtjevi } = lazna({ "https://api.openalex.org/works": [429, ""] });
  await assert.rejects(mreza.dohvati("https://api.openalex.org/works"), HostOdbio);
  const v = zahtjevi.filter(([, u]) => u.endsWith("/works")).map(([t]) => t);
  assert.equal(v.length, 4);
  assert.deepEqual(v.slice(1).map((t, i) => Math.floor(t - v[i])), [10, 20, 40]);
  await assert.rejects(mreza.dohvati("https://api.openalex.org/works"), HostOdbio);
  assert.equal(zahtjevi.filter(([, u]) => u.endsWith("/works")).length, 4);
  // Povremeno odbijanje izmedju uspjesnih odgovora ne zatvara sucelje.
  let n = 0;
  const m = new PristojnaMreza({ sada: () => 0, cekaj: async () => {}, fetch: async (u) => u.endsWith("robots.txt") ? new Response("", { status: 404 }) : n++ % 2 ? new Response("ok") : new Response("", { status: 429, headers: { "retry-after": "1" } }) });
  for (let i = 0; i < 6; i++) await m.dohvati("https://api.openalex.org/works");
  assert.equal(n, 12);
});
