// Izvori s interneta u aplikaciji: isti izvjestaj, isto pravo pristupa, crvena oznaka na procitanoj stranici.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type pg from "pg";
import { DemoDomacin, napuni, USTANOVA } from "../demo/domacin.ts";
import { Citac } from "../src/agent/citac.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { napraviPretragu, type WebIshod, type WebPretraga } from "../src/agent/pretraga-rada.ts";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { napraviApi } from "../src/servis/api.ts";
import { obradiJedan } from "../src/servis/radnik.ts";
import { lokalniPostgres } from "./lokalni-postgres.ts";

const kljucevi = new Kljucevi(Buffer.alloc(32, 7), 1), d = new DemoDomacin();
let pool: pg.Pool, ugasi: () => Promise<void>, api: (z: Request) => Promise<Response>, web: WebIshod;
let pretraga = 0;
const trazi: WebPretraga = async () => { pretraga++; return web; };

const VIJEST = "Pčelari s otoka bilježe datume cvatnje kadulje u male bilježnice koje se nasljeđuju s koljena na koljeno i čuvaju u kuhinjskim ladicama.";
const CLANAK = "Čamci u luci stoje vezani od listopada do travnja jer vlasnici nemaju gdje popraviti motore prije prvih proljetnih izleta.";
const HTML = `<html><head><title>Vijest</title><script>ukradi()</script></head><body onload="ukradi()"><h1>Otok</h1><p>${VIJEST}</p></body></html>`;
const VIJEST_URL = "https://vijesti.example/otok", CLANAK_URL = "https://casopis.example/promet";
let RAD: string;

before(async () => {
  ({ pool, ugasi } = await lokalniPostgres());
  await napuni(pool, kljucevi, d);
  await pool.query("delete from podudarnost.dokumenti where vrsta = 'javni-izvor'");
  api = napraviApi(pool, kljucevi, d);
  const pdf = await readFile(new URL("../demo/izvori/promet-1.pdf", import.meta.url));
  // Prava pretraga i pravi citac, samo su tudji posluzitelji lazni.
  const citac = () => new Citac(() => ({ dohvati: async (u) => u === VIJEST_URL ? Buffer.from(HTML) : u.endsWith("/pdf") ? pdf : Buffer.from('<title>Časopis</title><meta name="citation_pdf_url" content="/pdf"><p>Sažetak.</p>') }));
  const tekst = await citac().tekst(CLANAK_URL), od = tekst.indexOf("Građani srednje"), recenica = tekst.slice(od, tekst.indexOf("vozni red.", od) + 10).replace(/\s+/g, " ");
  RAD = `Ovo je vlastiti uvod rada o svakodnevici na obali i u gradu.\n\n${VIJEST.replace("kuhinjskim", "drvenim")}\n\n${recenica.replace("autobus", "tramvaj")}\n\n${CLANAK}`;
  const opca = { naziv: "lazna", trazi: async (t: string) => t.includes("Pčelari") || t.includes("Građani") ? [VIJEST_URL, CLANAK_URL] : [] };
  ({ web } = await napraviPretragu({ pamcenje: new Pamcenje(), opca, citac })(RAD));
  assert.deepEqual(web.izvori.map((i) => i.url).sort(), [CLANAK_URL, VIJEST_URL]);
});
after(() => ugasi());

async function zovi(osoba: string, metoda: string, put: string, tijelo?: unknown) {
  const r = await api(new Request(`http://demo/api/v1/podudarnost/provjere${put}`, { method: metoda, headers: { "x-demo-osoba": osoba, ...(tijelo ? { "content-type": "application/json" } : {}) }, body: tijelo ? JSON.stringify(tijelo) : undefined }));
  return { status: r.status, x: await r.json() };
}
const otvori = (osoba: string, id: string, izvor: string, dio: string) => api(new Request(`http://demo/api/v1/podudarnost/provjere${id}/original/${izvor}?${new URLSearchParams({ osoba, dio })}`));
const obradi = async (w: WebPretraga | null = trazi, javi = (g: Error) => { throw g; }) => { while (await obradiJedan(pool, kljucevi, d, javi, null, w)); };
async function provjeren(predan: boolean, w: WebPretraga | null = trazi, javi?: (g: Error) => void) {
  const radId = d.dodaj("student", Buffer.from(RAD));
  if (predan) d.radovi.get(radId)!.predano = new Date();
  const { x } = await zovi("student", "POST", "", { radId });
  await obradi(w, javi);
  return { radId, id: `/${x.id}` };
}
const nalaz = (x: any, url: string) => { const i = x.izvori.find((y: any) => y.poveznica === url); return { i, p: x.izvjestaj.podudaranja.find((y: any) => y.izvorId === i?.id) }; };
/** Bez toga bi raniji test bio izvor sljedecem. */
const ocisti = (radId: string) => pool.query("delete from podudarnost.dokumenti where vanjski_id = $1", [radId]);

test("izvor s interneta ulazi u postotak, a jednake su rijeci oznacene i u radu i na stranici", async () => {
  const { id, radId } = await provjeren(true), s = await zovi("student", "GET", id);
  assert.deepEqual(s, await zovi("nastavnik", "GET", id));
  const { x } = s, v = nalaz(x, VIJEST_URL), c = nalaz(x, CLANAK_URL);
  assert.ok(x.izvjestaj.postotak > 0 && v.i.rijeci > 0 && c.i.rijeci > 0);
  assert.deepEqual([x.web.stranica, x.web.cijeliWeb, "dokument" in v.i], [2, true, false]);
  const jednako = (t: string, r: [number, number][]) => r.map(([a, b]) => t.slice(a, b).replace(/\s+/g, " ")).join(" | ");
  assert.equal(jednako(v.p.odlomakIzvora, v.p.jednakoIzvora), jednako(x.tekst, v.p.jednako));
  assert.doesNotMatch(jednako(v.p.odlomakIzvora, v.p.jednakoIzvora), /kuhinjskim/);
  assert.match(v.p.adresaMjesta, /^https:\/\/vijesti\.example\/otok#:~:text=/);

  const r = await otvori("student", id, v.i.id, "stranica"), html = await r.text();
  assert.match(html, new RegExp(`<a id="${v.p.sidroIzvora}"></a><mark class="ductura">Pčelari`));
  assert.doesNotMatch(html, /<mark[^>]*>[^<]*kuhinjskim/);
  // Tudja stranica s nase adrese ne smije nista pokrenuti.
  assert.doesNotMatch(html, /<script/);
  assert.match(r.headers.get("content-security-policy")!, /^sandbox allow-popups allow-popups-to-escape-sandbox;.*default-src 'none'/);
  assert.doesNotMatch(r.headers.get("content-security-policy")!, /allow-scripts|allow-same-origin/);

  assert.deepEqual([c.p.stranicaIzvora, c.p.sidroIzvora], [2, "page=2"]);
  const p = await otvori("nastavnik", id, c.i.id, "pdf");
  assert.equal(p.headers.get("content-type"), "application/pdf");
  assert.match(Buffer.from(await p.arrayBuffer()).toString("latin1"), /\/Subtype \/Highlight/);
  for (const [i, dio] of [[v.i.id, "stranica"], [c.i.id, "pdf"]]) assert.equal((await otvori("drugi", id, i, dio)).status, 404);
  // U bazi nema teksta stranice.
  const { rows } = await pool.query("select izvjestaj::text as t from podudarnost.provjere where id = $1", [id.slice(1)]);
  assert.doesNotMatch(rows[0].t, /Pčelari|Građani|Sažetak/);
  await ocisti(radId);
});

test("iskljucen izvor s interneta ne trazi novu pretragu i moze se vratiti", async () => {
  const { id, radId } = await provjeren(true), prije = (await zovi("nastavnik", "GET", id)).x, bilo = pretraga, { i } = nalaz(prije, VIJEST_URL);
  await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor: i.id, razlog: "Vlastita objava" });
  await obradi();
  const { x } = await zovi("nastavnik", "GET", id);
  assert.ok(x.izvjestaj.postotak < prije.izvjestaj.postotak && x.postotakPrijeIskljucenja === prije.izvjestaj.postotak);
  assert.equal(nalaz(x, VIJEST_URL).p, undefined);
  assert.equal((await otvori("nastavnik", id, i.id, "stranica")).status, 404);
  await zovi("nastavnik", "DELETE", `${id}/iskljucenja/${i.id}`);
  await obradi();
  assert.equal((await zovi("nastavnik", "GET", id)).x.izvjestaj.postotak, prije.izvjestaj.postotak);
  assert.equal(pretraga, bilo);
  await ocisti(radId);
});

test("bez pretrage i uz kvar pise da internet nije pretrazen, a provjera prolazi", async () => {
  const bez = await provjeren(false, null);
  assert.equal((await zovi("student", "GET", bez.id)).x.web, null);
  const greske: string[] = [], kvar = await provjeren(false, async () => { throw new Error("nema mreze"); }, (g) => greske.push(g.message));
  const { x } = await zovi("student", "GET", kvar.id);
  assert.deepEqual([x.stanje, x.web, greske], ["gotovo", null, ["nema mreze"]]);
});

test("provjera prije predaje ima svoje kopije, a obrisana ili zamijenjena kopija nema odlomka", async () => {
  const { id, radId } = await provjeren(false), k = { ustanovaId: USTANOVA, radId }, kopije = await d.webKopije.citaj({ ...k, prijePredaje: true });
  assert.ok(kopije);
  assert.equal(await d.webKopije.citaj({ ...k, prijePredaje: false }), null);
  const { i } = nalaz((await zovi("student", "GET", id)).x, VIJEST_URL);
  await d.webKopije.spremi({ ...k, prijePredaje: true }, { ...kopije, izvori: kopije.izvori.map((y) => ({ ...y, tekst: `Dodano. ${y.tekst}` })) });
  assert.equal(nalaz((await zovi("student", "GET", id)).x, VIJEST_URL).p.odlomakIzvora, null);
  assert.equal((await otvori("student", id, i.id, "stranica")).status, 404);
});

test("prvi rezultat vidi se dok pretraga interneta traje i to pise, a zatim ga zamjenjuje konacni", async () => {
  const radId = d.dodaj("student", Buffer.from(RAD));
  d.radovi.get(radId)!.predano = new Date();
  const id = `/${(await zovi("student", "POST", "", { radId })).x.id}`;
  const vijest = web.izvori.filter((i) => i.url === VIJEST_URL);
  await obradi(async (_, prvi) => {
    // Prvo samo zbirka, bez ijedne stranice; ni tada ne izgleda kao gotov rad.
    const prazno = (await zovi("student", "GET", id)).x;
    assert.deepEqual([prazno.stanje, prazno.web.traje, prazno.web.stranica, prazno.izvjestaj.postotak], ["u-obradi", true, 0, 0]);
    await prvi!({ ...web, cijeliWeb: false, izvori: vijest });
    const { x } = await zovi("nastavnik", "GET", id), v = nalaz(x, VIJEST_URL);
    assert.deepEqual([x.stanje, x.web.traje, x.web.stranica], ["u-obradi", true, 1]);
    assert.equal(x.web.nepretrazeno, x.web.odlomaka);
    assert.equal((await otvori("nastavnik", id, v.i.id, "stranica")).status, 200);
    // Iskljucenje bi prekinulo pretragu.
    const odbijeno = await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor: v.i.id, razlog: "Vlastita objava" });
    assert.deepEqual([odbijeno.status, odbijeno.x.greska], [409, "provjera-traje"]);
    assert.equal((await zovi("drugi", "GET", id)).status, 404);
    return web;
  });
  const { x } = await zovi("student", "GET", id);
  assert.deepEqual([x.stanje, "traje" in x.web, x.web.stranica], ["gotovo", false, 2]);
  await ocisti(radId);
});

test("kad pretraga interneta stane, nadjeno ostaje, a pise da internet nije pretrazen i trazi se ponovno", async () => {
  const stane: WebPretraga = async (_, prvi) => { await prvi!({ ...web, izvori: web.izvori.slice(0, 1) }); throw new Error("nema mreze"); };
  const { id, radId } = await provjeren(true, stane, () => {}), { x } = await zovi("nastavnik", "GET", id);
  assert.deepEqual([x.stanje, x.web.stranica, x.web.nepretrazeno === x.web.odlomaka, "traje" in x.web], ["gotovo", 1, true, false]);
  const bilo = pretraga;
  await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor: x.izvori.find((i: any) => i.web).id, razlog: "Vlastita objava" });
  await obradi();
  assert.equal(pretraga, bilo + 1);
  await ocisti(radId);
});

test("radnik koji je izgubio posao ne moze ga produljiti ni ostaviti prvi rezultat", async () => {
  const radId = d.dodaj("student", Buffer.from(RAD)), { x } = await zovi("student", "POST", "", { radId });
  const p = (await pool.query("select * from podudarnost.uzmi_posao()")).rows[0];
  const produlji = async (izdanje: number, r: unknown) => (await pool.query("select podudarnost.produlji_posao($1,$2,$3) as x", [x.id, izdanje, r])).rows[0].x;
  assert.deepEqual([p.id, await produlji(p.izdanje, null), await produlji(p.izdanje - 1, { web: { traje: true } })], [x.id, true, false]);
  assert.equal((await pool.query("select izvjestaj from podudarnost.provjere where id = $1", [x.id])).rows[0].izvjestaj, null);
  await pool.query("select podudarnost.zavrsi_posao($1,$2,null)", [x.id, p.izdanje]);
  assert.equal(await produlji(p.izdanje, null), false);
  await obradi();
});
