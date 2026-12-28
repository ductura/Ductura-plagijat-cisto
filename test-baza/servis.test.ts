import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type pg from "pg";
import { DemoDomacin, napuni, USTANOVA } from "../demo/domacin.ts";
import { JAVNI, PRIMJER } from "../demo/podaci.ts";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { obrisiJavniIzvor, obrisiRad, upisiJavniIzvor, uTransakciji } from "../src/baza/pg-zbirka.ts";
import { vektoriIzvora } from "../src/baza/znacenje.ts";
import { izvornikPdf, procitajRad } from "../src/citanje/index.ts";
import { napraviApi } from "../src/servis/api.ts";
import { obradiJedan } from "../src/servis/radnik.ts";
import { lazniModel } from "./lazni-model.ts";
import { lokalniPostgres } from "./lokalni-postgres.ts";

const kljucevi = new Kljucevi(Buffer.alloc(32, 7), 1);
const d = new DemoDomacin(), model = lazniModel();
let pool: pg.Pool, ugasi: () => Promise<void>, api: (z: Request) => Promise<Response>;
before(async () => { ({ pool, ugasi } = await lokalniPostgres()); await napuni(pool, kljucevi, d, model); api = napraviApi(pool, kljucevi, d); });
after(() => ugasi());

async function zovi(osoba: string, metoda: string, put: string, tijelo?: unknown) {
  const r = await api(new Request(`http://demo/api/v1/podudarnost/provjere${put}`, {
    method: metoda, headers: { "x-demo-osoba": osoba, ...(tijelo ? { "content-type": "application/json" } : {}) }, body: tijelo ? JSON.stringify(tijelo) : undefined,
  }));
  return { status: r.status, x: await r.json() };
}
/** Kao da je od zadnjeg zahtjeva proslo toliko vremena. */
const prosloJe = (id: string, t: string) => pool.query("update podudarnost.provjere set stvoreno = stvoreno - $2::interval where id = $1", [id.replace("/", ""), t]);
const obradiSve = async () => { while (await obradiJedan(pool, kljucevi, d, (g) => { throw g; }, model)); };
async function provjeren(predan: boolean, tekst: string | Uint8Array = PRIMJER, ostaleVerzije: string[] = []) {
  const radId = d.dodaj("student", Buffer.from(tekst));
  d.radovi.get(radId)!.ostaleVerzije = ostaleVerzije;
  if (predan) d.radovi.get(radId)!.predano = new Date();
  const { x } = await zovi("student", "POST", "", { radId });
  await obradiSve();
  return { radId, id: `/${x.id}` };
}

test("cijeli put: rad, red, izvjestaj; student i nastavnik vide isto", async () => {
  const { id } = await provjeren(true);
  const s = await zovi("student", "GET", id), n = await zovi("nastavnik", "GET", id);
  assert.deepEqual(s, n);
  const { x } = s;
  assert.equal(x.stanje, "gotovo");
  assert.ok(x.izvjestaj.postotak > 0 && x.izvjestaj.postotak === x.postotakPrijeIskljucenja);
  assert.equal(x.tekst, PRIMJER);
  const po = (k: string) => x.izvjestaj.podudaranja.filter((p: { kategorija: string }) => p.kategorija === k).length;
  assert.deepEqual([po("correctly-cited"), po("cited-without-quotes"), po("uncited"), po("own-earlier")], [1, 1, 3, 1]);
  assert.deepEqual(new Set([...x.izvjestaj.podudaranja, ...x.znacenje.nalazi].map((p: { izvorId: string }) => p.izvorId)), new Set(x.izvori.map((i: { id: string }) => i.id)));
  const kolega = x.izvori.find((i: { vlastiti?: boolean }) => i.vlastiti === false);
  assert.deepEqual(Object.keys(kolega).sort(), ["akademskaGodina", "id", "iskljucen", "kolegij", "rijeci", "vlastiti", "vrsta"]);
  const odlomak = x.izvjestaj.podudaranja.find((p: { izvorId: string }) => p.izvorId === kolega.id).odlomakIzvora;
  assert.match(odlomak, /^Kada je grad smanjio .* a dio na autobus$/i);
  assert.doesNotMatch(JSON.stringify(x), /raniji-|dokument|22222222|Parkirališna politika/, "nema oznaka ni ostatka tudjeg rada");
});

test("izvornik: samo javni izvor iz izvjestaja, samo onome tko vidi izvjestaj", async () => {
  const { id } = await provjeren(false), { x } = await zovi("student", "GET", id);
  type Nalaz = { izvorId: string; stranicaIzvora?: number };
  const nalazi: Nalaz[] = [...x.izvjestaj.podudaranja, ...x.znacenje.nalazi], izvor = (n: string) => x.izvori.find((i: { naslov?: string }) => i.naslov?.startsWith(n)).id;
  const pdf = izvor("Javni prijevoz");
  assert.deepEqual(new Set(nalazi.filter((n) => n.stranicaIzvora).map((n) => `${n.izvorId}/${n.stranicaIzvora}`)), new Set([`${pdf}/2`]));
  const dohvati = (osoba: string, i: string) => api(new Request(`http://demo/api/v1/podudarnost/provjere${id}/original/${i}?osoba=${osoba}`));
  const r = await dohvati("student", pdf);
  assert.deepEqual([r.status, r.headers.get("content-type")], [200, "application/pdf"]);
  assert.match(Buffer.from(await r.arrayBuffer()).toString("latin1"), /^%PDF-[^]*\/Subtype \/Highlight/);
  for (const o of ["nastavnik", "drugi"]) assert.equal((await dohvati(o, pdf)).status, 404, o);
  const izvorno = d.izvornik, trazeno: string[] = [];
  d.izvornik = async (u, i) => { trazeno.push(i); return izvorno.call(d, u, i); };
  try {
    const zabranjeni = x.izvori.filter((i: { vrsta: string }) => i.vrsta !== "javni-izvor").map((i: { id: string }) => i.id);
    assert.ok(zabranjeni.length >= 3);
    for (const i of [...zabranjeni, "0".repeat(16)]) assert.equal((await dohvati("student", i)).status, 404);
    assert.deepEqual(trazeno, [], "literatura i drugi radovi se ni ne traze");
    assert.equal((await dohvati("student", izvor("Gradska"))).status, 404, "izvor bez pohranjenog PDF-a");
    const u = d.uvezeni.get("demo:promet-1")!;
    const drugi = await readFile(new URL("../test/primjeri/rad.pdf", import.meta.url)), c = await procitajRad(drugi);
    assert.ok(c.ok);
    d.uvezeni.set("demo:promet-1", { tekst: c.rad.tekst.slice(0, c.rad.tijeloDo), izvornik: izvornikPdf(c.rad, drugi) });
    try {
      assert.equal((await dohvati("student", pdf)).status, 404, "tekst i datoteka zamijenjeni su zajedno");
      const { x: y } = await zovi("student", "GET", id);
      for (const n of [...y.izvjestaj.podudaranja, ...y.znacenje.nalazi].filter((n) => n.izvorId === pdf)) assert.deepEqual([n.odlomakIzvora, n.stranicaIzvora], [null, undefined]);
    } finally { d.uvezeni.set("demo:promet-1", u); }
  } finally { d.izvornik = izvorno; }
});

test("izvornik: iskljucen i povucen izvor se ne otvaraju, a u starom izvjestaju ostaje navod", async () => {
  const { id } = await provjeren(true), { x } = await zovi("nastavnik", "GET", id), i = x.izvori.find((y: { naslov?: string }) => y.naslov?.startsWith("Javni prijevoz"));
  const status = async () => (await api(new Request(`http://demo/api/v1/podudarnost/provjere${id}/original/${i.id}?osoba=nastavnik`))).status;
  assert.equal(await status(), 200);
  await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor: i.id, razlog: "Dopušten izvor" });
  assert.equal(await status(), 404, "dok ceka novi izracun");
  await obradiSve();
  assert.equal(await status(), 404);
  await zovi("nastavnik", "DELETE", `${id}/iskljucenja/${i.id}`);
  await obradiSve();
  assert.equal(await status(), 200);
  await obrisiJavniIzvor(pool, "demo:promet-1");
  try {
    assert.equal(await status(), 404);
    const { x: y } = await zovi("nastavnik", "GET", id), n = y.izvjestaj.podudaranja.find((p: { izvorId: string }) => p.izvorId === i.id);
    assert.deepEqual([n.odlomakIzvora, n.stranicaIzvora], [null, undefined]);
    assert.equal(y.izvori.find((z: { id: string }) => z.id === i.id).naslov, i.naslov);
  } finally {
    const { pdf: _, ...izvor } = JAVNI[0], { tekst } = d.uvezeni.get("demo:promet-1")!;
    await upisiJavniIzvor(pool, kljucevi, izvor, tekst, await vektoriIzvora(model, tekst));
  }
});

test("nastavnik ne vidi provjeru prije predaje, a drugi student nista", async () => {
  const { radId, id } = await provjeren(false);
  assert.equal((await zovi("student", "GET", id)).x.prijePredaje, true);
  assert.equal((await zovi("nastavnik", "GET", id)).status, 404);
  assert.equal((await zovi("nastavnik", "POST", "", { radId })).status, 404);
  assert.equal((await zovi("drugi", "GET", id)).status, 404);
  d.radovi.get(radId)!.predano = new Date();
  assert.equal((await zovi("nastavnik", "GET", id)).status, 404, "ni nakon predaje");
  const nova = await zovi("nastavnik", "POST", "", { radId });
  assert.equal(nova.status, 202);
  assert.notEqual(`/${nova.x.id}`, id);
  assert.equal((await zovi("nitko", "GET", id)).status, 401);
  await obradiSve();
});

test("jedna osoba otvara izvjestaje jedan po jedan i ne zaustavlja druge", async () => {
  const { id } = await provjeren(true), izvorno = d.rad;
  let sada = 0, najvise = 0, pusti = () => {};
  const brana = new Promise<void>((r) => { pusti = r; });
  // Samo studentovi zahtjevi stoje na brani.
  let stoji = true;
  d.rad = async (u, r) => { const ceka = stoji; if (ceka) { najvise = Math.max(najvise, ++sada); await brana; sada--; } return izvorno.call(d, u, r); };
  try {
    const moji = Array.from({ length: 4 }, () => zovi("student", "GET", id));
    while (sada === 0) await new Promise((r) => setTimeout(r, 5));
    stoji = false;
    const peti = await zovi("student", "GET", id);
    assert.deepEqual([peti.status, peti.x], [429, { greska: "previse-otvaranja", cekaj: 2 }]);
    assert.equal((await zovi("nastavnik", "GET", id)).status, 200, "druga osoba ne ceka");
    stoji = true;
    pusti();
    assert.deepEqual((await Promise.all(moji)).map((r) => r.status), [200, 200, 200, 200]);
    assert.equal(najvise, 1);
  } finally { d.rad = izvorno; pusti(); }
  assert.equal((await zovi("student", "GET", id)).status, 200, "mjesto se oslobadja");
  // Greska jednog otvaranja ne zaustavlja iduca.
  d.rad = async () => { throw new Error("pohrana"); };
  try { await assert.rejects(zovi("student", "GET", id), /pohrana/); } finally { d.rad = izvorno; }
  assert.equal((await zovi("student", "GET", id)).status, 200);
});

test("iskljucenje trazi razlog, ponovno racuna i moze se vratiti", async () => {
  const { id } = await provjeren(true, "Prosječna brzina autobusa porasla je za petinu, a broj kašnjenja prepolovljen je već u prvoj godini. Ostatak rada napisan je vlastitim riječima.");
  const prije = (await zovi("nastavnik", "GET", id)).x, izvor = prije.izvori[0].id;
  assert.equal((await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor, razlog: " x " })).status, 400);
  assert.equal((await zovi("student", "POST", `${id}/iskljucenja`, { izvor, razlog: "Nije važno" })).status, 403);
  assert.equal((await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor: "0".repeat(16), razlog: "Nije važno" })).status, 404);
  assert.equal((await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor, razlog: "Opće poznata rečenica" })).status, 202);
  assert.equal((await zovi("student", "GET", id)).x.stanje, "u-redu");
  await obradiSve();
  const poslije = (await zovi("student", "GET", id)).x;
  assert.equal(poslije.izvjestaj.postotak, 0);
  assert.equal(poslije.postotakPrijeIskljucenja, prije.izvjestaj.postotak);
  assert.equal(poslije.izvori[0].iskljucen, true);
  assert.equal(poslije.iskljucenja[0].razlog, "Opće poznata rečenica");
  assert.equal((await zovi("nastavnik", "DELETE", `${id}/iskljucenja/${izvor}`)).status, 202);
  await obradiSve();
  const vraceno = (await zovi("nastavnik", "GET", id)).x;
  assert.equal(vraceno.izvjestaj.postotak, prije.izvjestaj.postotak);
  assert.ok(vraceno.iskljucenja[0].ukinuto, "zapis o iskljucenju ostaje");
});

test("ispod iskljucenog izvora moze ostati drugi", async () => {
  const recenica = "U gradovima u kojima je razmak između dvaju polazaka kraći od petnaest minuta udio putnika raste i do trećine, a isto pokazuje i naša kratka anketa.";
  await provjeren(true, recenica);
  const { id } = await provjeren(true, recenica);
  const prije = (await zovi("nastavnik", "GET", id)).x;
  const javni = prije.izvori.find((i: { vrsta: string }) => i.vrsta === "javni-izvor");
  const raniji = prije.izvori.find((i: { vlastiti?: boolean }) => i.vlastiti);
  const prvi = raniji ?? javni;
  await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor: prvi.id, razlog: "Dopušteno ponavljanje" });
  await obradiSve();
  const x = (await zovi("nastavnik", "GET", id)).x;
  assert.ok(x.izvjestaj.podudaranja.length > 0 && x.izvjestaj.podudaranja.every((p: { izvorId: string }) => p.izvorId !== prvi.id));
  assert.ok(x.izvjestaj.postotak < x.postotakPrijeIskljucenja);
});

test("datoteka bez teksta nije provjerena, nikad 0 %", async () => {
  const { readFileSync } = await import("node:fs");
  const { id } = await provjeren(true, readFileSync(new URL("../test/primjeri/sken.pdf", import.meta.url)));
  const { x } = await zovi("nastavnik", "GET", id);
  assert.deepEqual([x.stanje, x.izvjestaj, x.razlogNecitanja, x.postotakPrijeIskljucenja], ["gotovo", null, "bez-teksta", null]);
});

test("red: dva radnika ne uzimaju isti posao, zastali se preuzima, trece neuspjelo staje", async () => {
  const radId = d.dodaj("student", Buffer.from(PRIMJER));
  const { x } = await zovi("student", "POST", "", { radId });
  assert.equal((await zovi("student", "POST", "", { radId })).x.id, x.id, "ponovljen zahtjev je ista provjera");
  const uzmi = async () => (await pool.query("select * from podudarnost.uzmi_posao()")).rows[0];
  const [a, b] = await Promise.all([uzmi(), uzmi()]);
  assert.equal([a, b].filter(Boolean).length, 1);
  await pool.query("update podudarnost.provjere set zakljucano_do = now() - interval '1 s' where id = $1", [x.id]);
  const drugi = await uzmi();
  const zavrsi = async (izdanje: number) => (await pool.query("select podudarnost.zavrsi_posao($1,$2,null) as x", [x.id, izdanje])).rows[0].x;
  assert.equal(await zavrsi((a ?? b).izdanje), false, "zakasnjeli radnik ne mijenja nista");
  assert.equal(await zavrsi(drugi.izdanje), true);
  assert.equal(await zavrsi((await uzmi()).izdanje), true);
  assert.equal((await zovi("student", "GET", `/${x.id}`)).x.stanje, "nije-uspjelo");
  assert.equal(await uzmi(), undefined);
  // Kvar servisa ne trosi razmak, ali samo prvi put zaredom.
  const kvar = async () => { for (let i = 0; i < 3; i++) await obradiJedan(pool, kljucevi, { ...d, rad: async () => null } as unknown as DemoDomacin); };
  assert.equal((await zovi("student", "POST", "", { radId })).status, 202);
  await kvar();
  assert.equal((await zovi("student", "GET", `/${x.id}`)).x.stanje, "nije-uspjelo");
  assert.equal((await zovi("student", "POST", "", { radId })).status, 429);
  await prosloJe(x.id, "5 minutes");
  await zovi("student", "POST", "", { radId });
  await obradiSve();
  const zadnji = (await zovi("student", "GET", `/${x.id}`)).x;
  assert.equal(zadnji.stanje, "gotovo");
  assert.equal((await zovi("student", "POST", "", { radId })).status, 429, "nakon uspjesne razmak vrijedi");
  await prosloJe(x.id, "5 minutes");
  await zovi("student", "POST", "", { radId });
  await kvar();
  const nakonKvara = (await zovi("student", "GET", `/${x.id}`)).x;
  assert.deepEqual([nakonKvara.stanje, nakonKvara.raniji.postotak, nakonKvara.raniji.zavrseno], ["nije-uspjelo", zadnji.izvjestaj.postotak, zadnji.zavrseno]);
  assert.equal((await zovi("student", "POST", "", { radId })).status, 202, "gotova provjera brise broj neuspjelih");
  await obradiSve();
});

test("izmijenjen rad se ne prikazuje uz stare polozaje, a brisanje rada brise izvjestaj", async () => {
  const { radId, id } = await provjeren(true, "Prometna potražnja izvedena je potražnja: ljudi ne putuju radi samog putovanja, nego da bi obavili neku aktivnost.");
  const izvorno = d.radovi.get(radId)!;
  d.radovi.set(radId, { ...izvorno, datoteka: Buffer.from("Sasvim drugi tekst.") });
  for (const osoba of ["student", "nastavnik"]) {
    const { status, x } = await zovi(osoba, "GET", id);
    assert.deepEqual([status, x.promijenjen, x.tekst, x.izvjestaj], [200, true, undefined, undefined]);
    assert.ok(x.raniji.postotak > 0 && x.raniji.zavrseno && x.raniji.izvori.length > 0);
    assert.doesNotMatch(JSON.stringify(x), /dokument"|pocetak|potražnja izvedena/, "bez polozaja, odlomka i broja dokumenta");
  }
  assert.equal(await obrisiRad(pool, USTANOVA, "predani-rad", radId), true);
  assert.equal((await zovi("student", "GET", id)).status, 404);
  const u = (await pool.query("select string_agg(izvjestaj::text, '') t from podudarnost.provjere")).rows[0].t;
  assert.doesNotMatch(u, /autobus|potražnja/, "u spremljenim izvjestajima nema teksta");
});

test("student prije predaje provjerava koliko puta zeli, uvijek nad novim tekstom", async () => {
  const { radId, id } = await provjeren(false);
  const pocetno = (await zovi("student", "GET", id)).x, prvi = pocetno.izvjestaj.postotak;
  let inacica = pocetno.inacica;
  assert.ok(prvi > 0);
  for (let i = 1; i <= 5; i++) {
    const tekst = `Ovo je potpuno nova inačica rada broj ${i}, napisana vlastitim riječima bez ijednog preuzetog odlomka.`;
    d.radovi.set(radId, { ...d.radovi.get(radId)!, datoteka: Buffer.from(tekst) });
    const staro = (await zovi("student", "GET", id)).x;
    assert.deepEqual([staro.promijenjen, staro.raniji.postotak, staro.raniji.inacica], [true, i === 1 ? prvi : 0, inacica]);
    await prosloJe(id, "5 minutes");
    const { x } = await zovi("student", "POST", "", { radId });
    assert.equal(`/${x.id}`, id);
    const ceka = (await zovi("student", "GET", id)).x;
    assert.deepEqual([ceka.stanje, ceka.raniji.inacica], ["u-redu", inacica], "dok ceka, vidi se zadnji izracun");
    assert.equal(`/${(await zovi("student", "POST", "", { radId })).x.id}`, id, "drugi klik ne stvara jos jedan posao");
    await obradiSve();
    const r = (await zovi("student", "GET", id)).x;
    assert.deepEqual([r.stanje, r.tekst, r.izvjestaj.postotak], ["gotovo", tekst, 0]);
    assert.notEqual(r.inacica, inacica, "oznaka rada je ista, a inacica nova");
    inacica = r.inacica;
  }
  assert.equal((await zovi("nastavnik", "GET", id)).status, 404);
});

test("isti rad najvise jednom u 5 minuta, i uz istodobne zahtjeve; drugi rad ne ceka", async () => {
  const { radId, id } = await provjeren(false);
  const trazi = () => api(new Request("http://demo/api/v1/podudarnost/provjere", { method: "POST", headers: { "x-demo-osoba": "student", "content-type": "application/json" }, body: JSON.stringify({ radId }) }));
  await prosloJe(id, "4 minutes 30 seconds");
  const r = await trazi(), x = await r.json();
  assert.deepEqual([r.status, x.greska, r.headers.get("retry-after")], [429, "prerano", String(x.cekaj)]);
  assert.ok(x.cekaj > 0 && x.cekaj <= 30, String(x.cekaj));
  assert.equal((await zovi("student", "GET", id)).x.stanje, "gotovo", "zadnji izvjestaj ostaje");
  assert.equal((await zovi("student", "POST", "", { radId: d.dodaj("student", Buffer.from(PRIMJER)) })).status, 202);
  await obradiSve();
  await prosloJe(id, "30 seconds");
  const izdanje = async () => (await pool.query("select izdanje from podudarnost.provjere where id = $1", [id.slice(1)])).rows[0].izdanje;
  const prije = await izdanje();
  assert.deepEqual((await Promise.all(Array.from({ length: 8 }, trazi))).map((y) => y.status), Array(8).fill(202));
  assert.equal(await izdanje(), prije + 1, "osam istodobnih zahtjeva je jedna provjera");
  await obradiSve();
  assert.equal((await trazi()).status, 429);
});

test("ponovna provjera ide na kraj reda, a gotova provjera predanog rada se ne ponavlja", async () => {
  const { radId, id } = await provjeren(false), predan = await provjeren(true);
  const drugi = (await zovi("student", "POST", "", { radId: d.dodaj("student", Buffer.from(PRIMJER)) })).x.id;
  await prosloJe(id, "5 minutes");
  await zovi("student", "POST", "", { radId });
  await obradiJedan(pool, kljucevi, d, (g) => { throw g; }, model);
  assert.deepEqual([(await zovi("student", "GET", `/${drugi}`)).x.stanje, (await zovi("student", "GET", id)).x.stanje], ["gotovo", "u-redu"]);
  await obradiSve();
  const { x } = await zovi("student", "POST", "", { radId: predan.radId });
  assert.equal(`/${x.id}`, predan.id);
  assert.equal((await zovi("student", "GET", predan.id)).x.stanje, "gotovo");
});

test("rad obrisan dok se provjerava ne vraca se u zbirku", async () => {
  const radId = d.dodaj("student", Buffer.from(PRIMJER));
  d.radovi.get(radId)!.predano = new Date();
  const { x } = await zovi("student", "POST", "", { radId });
  const brisac = Object.assign(Object.create(d), { rad: async (u: string, id: string) => {
    const r = await d.rad(u, id);
    assert.equal(await obrisiRad(pool, USTANOVA, "predani-rad", id), true, "brisanje uspijeva i kad rad jos nije u zbirci");
    return r;
  } });
  assert.equal(await obradiJedan(pool, kljucevi, brisac, (g) => { throw g; }), true);
  const uZbirci = async () => (await pool.query("select from podudarnost.dokumenti where vanjski_id = $1", [radId])).rowCount;
  assert.equal(await uZbirci(), 0);
  assert.equal((await zovi("student", "GET", `/${x.id}`)).status, 404);

  // Brisanje koje stigne usred samog upisa ceka da upis zavrsi, pa brise i njega.
  await zovi("student", "POST", "", { radId });
  const p = (await pool.query("select * from podudarnost.uzmi_posao()")).rows[0];
  let brisanje!: Promise<boolean>;
  await uTransakciji(pool, "podudarnost_api", USTANOVA, async (c) => {
    assert.equal((await c.query("select podudarnost.drzi_posao($1,$2) x", [p.id, p.izdanje])).rows[0].x, true);
    brisanje = obrisiRad(pool, USTANOVA, "predani-rad", radId);
    await new Promise((r) => setTimeout(r, 150));
    await c.query("select podudarnost.upisi_rad('predani-rad',$1,1::smallint,5,$2,'{1}','{0}','{0}','{5}')", [radId,
      { student_id: "11111111-1111-4111-8111-111111111111", kolegij: "K", akademska_godina: "2026./2027.", predano: new Date() }]);
  });
  assert.equal(await brisanje, true);
  assert.equal(await uZbirci(), 0);
});

test("brisanje rada koji nije u zbirci brise i njegov izvjestaj", async () => {
  const { radId, id } = await provjeren(false);
  assert.equal((await zovi("student", "GET", id)).x.stanje, "gotovo");
  assert.equal(await obrisiRad(pool, USTANOVA, "predani-rad", radId), true);
  assert.equal((await zovi("student", "GET", id)).status, 404);
  assert.equal(await obrisiRad(pool, USTANOVA, "predani-rad", radId), false);
});

test("neispravni zahtjevi", async () => {
  assert.equal((await zovi("student", "POST", "", { radId: 5 })).status, 400);
  assert.equal((await zovi("student", "POST", "", { radId: "x".repeat(5000) })).status, 413);
  assert.equal((await zovi("student", "GET", "/nije-uuid")).status, 404);
  assert.equal((await zovi("student", "POST", "")).status, 415);
});

type Nalaz = { izvorId: string; pocetak: number; kraj: number; navod: boolean; odlomakIzvora: string };
const PARAFRAZA = "Prosječna se brzina autobusa povećala za dvadeset posto, a kašnjenja su se u prvoj godini smanjila za polovicu.";

test("znacenje: parafraza i prijevod su odvojeni i ne mijenjaju postotak", async () => {
  const { x } = await zovi("nastavnik", "GET", (await provjeren(true, PRIMJER, [...d.radovi.keys()])).id);
  const [par, pri] = x.znacenje.nalazi as Nalaz[];
  assert.equal(x.znacenje.nalazi.length, 2);
  assert.equal(x.znacenje.izvora, 4, "tri javna izvora i literatura; vlastite verzije se ne broje");
  assert.equal(x.tekst.slice(par.pocetak, par.kraj), PARAFRAZA);
  assert.match(par.odlomakIzvora, /^Ondje gdje je uvedena.*u prvoj godini\.$/);
  assert.match(pri.odlomakIzvora, /^Showing real arrival times/);
  assert.deepEqual([par.navod, pri.navod], [false, true]);
  assert.doesNotMatch(JSON.stringify(x.znacenje), /blizin|slicnost|udaljen|vektor/, "blizina se ne prikazuje kao broj");
  const bez = await provjeren(true, PRIMJER.replace(PARAFRAZA, "").replace(/Prikaz stvarnog.*\n/, "\n"), [...d.radovi.keys()]);
  const y = (await zovi("nastavnik", "GET", bez.id)).x;
  assert.equal(y.izvjestaj.podudarneRijeci, x.izvjestaj.podudarneRijeci);
  assert.deepEqual(y.znacenje.nalazi, [], "provedeno je, ali nema nalaza");
});

test("znacenje: iskljucen izvor nestaje i moze se vratiti", async () => {
  const { id } = await provjeren(true, `${PARAFRAZA} Ostatak rada napisan je vlastitim riječima.`, [...d.radovi.keys()]);
  const izvor = (await zovi("nastavnik", "GET", id)).x.znacenje.nalazi[0].izvorId;
  assert.equal((await zovi("nastavnik", "POST", `${id}/iskljucenja`, { izvor, razlog: "Opće poznat podatak" })).status, 202);
  await obradiSve();
  const x = (await zovi("student", "GET", id)).x;
  assert.deepEqual(x.znacenje.nalazi, []);
  assert.deepEqual(x.izvori.map((i: { id: string; iskljucen: boolean }) => [i.id, i.iskljucen]), [[izvor, true]]);
  await zovi("nastavnik", "DELETE", `${id}/iskljucenja/${izvor}`);
  await obradiSve();
  assert.equal((await zovi("nastavnik", "GET", id)).x.znacenje.nalazi.length, 1);
});

test("znacenje: bez modela, uz kvar ili drugi model pise da nije provedeno, a postotak ostaje", async () => {
  const kvar = { ...model, vektori: async () => { throw new Error("kvar modela"); } };
  for (const m of [null, kvar, { ...model, oznaka: "drugi" }]) {
    const ranije = [...d.radovi.keys()], radId = d.dodaj("student", Buffer.from(PRIMJER));
    d.radovi.get(radId)!.ostaleVerzije = ranije;
    const { x } = await zovi("student", "POST", "", { radId });
    const greske: string[] = [];
    await obradiJedan(pool, kljucevi, d, (g) => greske.push(g.message), m);
    const r = (await zovi("student", "GET", `/${x.id}`)).x;
    assert.equal(r.znacenje, null);
    assert.ok(r.izvjestaj.postotak > 0);
    assert.deepEqual(greske, m === kvar ? ["kvar modela"] : []);
  }
});

async function predaj(student: "student" | "drugi", tekst: string, o: { kolegij?: string; ostaleVerzije?: string[]; predlosci?: string[]; m?: typeof model } = {}) {
  const radId = d.dodaj(student, Buffer.from(tekst), o.kolegij);
  Object.assign(d.radovi.get(radId)!, { predano: new Date(), ostaleVerzije: o.ostaleVerzije, predlosci: o.predlosci });
  const { x } = await zovi(student, "POST", "", { radId });
  await obradiJedan(pool, kljucevi, d, () => {}, o.m ?? model);
  return { radId, x: (await zovi("nastavnik", "GET", `/${x.id}`)).x };
}
const vektora = async (radId: string) => (await pool.query(
  "select count(v.*)::int n, count(distinct d.id)::int d from podudarnost.dokumenti d left join podudarnost.vektori v on v.dokument_id = d.id where d.vanjski_id = $1", [radId])).rows[0];
const KOLEGA = "Skuplje parkiranje potaknulo je mnoge zaposlenike da na posao dolaze biciklom. Ostatak ovog rada bavi se sasvim drugim pitanjem.";
const ISTA_MISAO = "Viša cijena parkinga navela je brojne radnike na vožnju biciklom do radnog mjesta. Dalje se govori o nečemu desetom.";

test("znacenje: drugi rad pokazuje samo odlomak, kolegij i godinu; vlastiti raniji je oznacen", async () => {
  const kolega = await predaj("drugi", KOLEGA, { kolegij: "Urbana mobilnost" });
  const { radId, x } = await predaj("student", ISTA_MISAO);
  assert.equal(x.izvjestaj.postotak, 0);
  assert.equal(x.znacenje.nalazi.length, 1);
  assert.equal(x.znacenje.nalazi[0].odlomakIzvora, KOLEGA.split(" Ostatak")[0]);
  const { id: _, ...opis } = x.izvori[0];
  assert.deepEqual(opis, { vrsta: "predani-rad", kolegij: "Urbana mobilnost", akademskaGodina: "2026./2027.", vlastiti: false, rijeci: 0, iskljucen: false });
  for (const tajno of [kolega.radId, "22222222", "sasvim drugim pitanjem"]) assert.ok(!JSON.stringify(x).includes(tajno), tajno);

  const nova = await predaj("student", ISTA_MISAO, { ostaleVerzije: [radId] });
  assert.equal(nova.x.znacenje.nalazi.length, 1);
  assert.equal(nova.x.izvori[0].vlastiti, false, "ranija verzija istog rada nije izvor");
  assert.equal(await obrisiRad(pool, USTANOVA, "predani-rad", kolega.radId), true);
  const vlastiti = await predaj("student", KOLEGA.replace("mnoge zaposlenike", "dosta ljudi iz naše okolice").replace("dolaze biciklom", "ne idu autom"), { ostaleVerzije: [nova.radId] });
  assert.deepEqual(vlastiti.x.izvori.map((i: { vlastiti: boolean }) => i.vlastiti), [true]);
});

test("znacenje: kad ustanova iskljuci usporedbu radova, vise se ne usporedjuju ni vektori", async () => {
  const recenica = `${PARAFRAZA} Ostatak rada napisan je vlastitim riječima.`, svi = [...d.radovi.keys()];
  await predaj("drugi", recenica, { ostaleVerzije: svi });
  const nalazi = async () => (await predaj("student", recenica, { ostaleVerzije: svi })).x.izvori.filter((i: { vrsta: string }) => i.vrsta === "predani-rad").length;
  assert.ok(await nalazi() > 0);
  const vidi = () => uTransakciji(pool, "podudarnost_api", USTANOVA, async (c) => (await c.query(
    "select count(*)::int n from podudarnost.vektori v where v.ustanova_id is not null and not exists (select from podudarnost.dokumenti d where d.id = v.dokument_id and d.vrsta = 'zadana-literatura')")).rows[0].n);
  assert.ok(await vidi() > 0);
  await pool.query("update podudarnost.ustanove set usporedba_radova = false");
  try { assert.equal(await nalazi(), 0); assert.equal(await vidi(), 0); }
  finally { await pool.query("update podudarnost.ustanove set usporedba_radova = true"); }
});

test("znacenje: zadana literatura je izvor", async () => {
  const { x } = await predaj("student", "Prometni se plan ne radi odvojeno, nego uz onaj koji određuje čemu služi koji dio grada. Slijedi vlastiti osvrt na vožnju.");
  assert.equal(x.izvori[0].naslov, "Uvod u planiranje prometa");
  assert.match(x.znacenje.nalazi[0].odlomakIzvora, /^Zato se plan prometa/);
});

test("znacenje: recenice iz predloska se ne usporedjuju ni ne upisuju", async () => {
  const zadatak = "U uvodu ukratko objasnite zašto je odabrana tema važna za stanovnike vašega grada.";
  const predlosci = [zadatak];
  const prvi = await predaj("drugi", `${zadatak} Moja baka svako jutro hrani golubove ispred zgrade.`, { predlosci });
  assert.equal((await vektora(prvi.radId)).n, 1);
  const ustaljena = await predaj("drugi", "Potrebna su daljnja istraživanja tijekom cijele školske godine. Mačka spava na toplom krovu garaže.");
  assert.equal((await vektora(ustaljena.radId)).n, 1);
  const { x } = await predaj("student", `Potrebna su daljnja istraživanja na većem broju škola. ${zadatak} Susjed već godinama popravlja stare satove u podrumu.`, { predlosci });
  assert.deepEqual(x.znacenje.nalazi, []);
});

test("znacenje: uz kvar modela rad ipak ulazi u zbirku, bez vektora; brisanje rada brise vektore", async () => {
  const kvar = await predaj("student", "Rijeka je u proljeće poplavila donji dio naselja pored starog mlina.", { m: { ...model, vektori: async () => { throw new Error("kvar"); } } });
  assert.deepEqual([kvar.x.znacenje, await vektora(kvar.radId)], [null, { n: 0, d: 1 }]);
  const { radId } = await predaj("student", "Pčele su ove godine rano napustile košnice na sjevernoj padini.");
  assert.deepEqual(await vektora(radId), { n: 1, d: 1 });
  const prije = (await pool.query("select count(*)::int n from podudarnost.vektori")).rows[0].n;
  await obrisiRad(pool, USTANOVA, "predani-rad", radId);
  assert.equal((await pool.query("select count(*)::int n from podudarnost.vektori")).rows[0].n, prije - 1);
});

test("editor: povrat na doradu ukida nastavniku pristup starom izvještaju i novoj provjeri nacrta", async () => {
  const { radId, id } = await provjeren(true);
  assert.equal((await zovi("nastavnik", "GET", id)).status, 200);
  const rad = d.radovi.get(radId)!;
  rad.predano = null;
  rad.datoteka = Buffer.from(PRIMJER + "\nDodatak studenta tijekom dorade.");
  assert.equal((await zovi("nastavnik", "GET", id)).status, 404);
  assert.equal((await zovi("nastavnik", "POST", "", { radId })).status, 404);
  const vlastiti = await zovi("student", "GET", id);
  assert.equal(vlastiti.status, 200);
  assert.equal(vlastiti.x.promijenjen, true);
  assert.equal(vlastiti.x.tekst, undefined);
  assert.equal(vlastiti.x.izvjestaj, undefined);
});

test("editor: nakon dorade nastavnik dobiva novu predaju, a ne privatan izvještaj s dorade", async () => {
  const { radId, id } = await provjeren(true);
  const prvi = (await zovi("nastavnik", "GET", id)).x;
  const izvor = prvi.izvori.find((x: { vrsta: string }) => x.vrsta === "javni-izvor").id;
  d.radovi.get(radId)!.predano = null;
  assert.equal((await zovi("nastavnik", "POST", id + "/iskljucenja", { izvor, razlog: "Pregled" })).status, 404);
  assert.equal((await zovi("nastavnik", "DELETE", id + "/iskljucenja/" + izvor)).status, 404);
  const nova = PRIMJER + "\nDodatno obrazloženje putnika nakon pregleda ankete.";
  const dorada = await provjeren(false, nova, [radId]);
  assert.equal((await zovi("nastavnik", "GET", dorada.id)).status, 404);
  d.radovi.get(dorada.radId)!.predano = new Date();
  const zahtjev = await zovi("nastavnik", "POST", "", { radId: dorada.radId });
  assert.equal(zahtjev.status, 202);
  const noviId = "/" + zahtjev.x.id;
  assert.notEqual(noviId, dorada.id);
  await obradiSve();
  const odgovor = await zovi("nastavnik", "GET", noviId);
  assert.equal(odgovor.status, 200);
  assert.equal(odgovor.x.tekst, nova);
  assert.deepEqual(odgovor, await zovi("student", "GET", noviId));
  for (const stari of [id, dorada.id]) assert.equal((await zovi("nastavnik", "GET", stari)).status, 404);
});

test("editor: izravna poveznica na PDF prestaje vrijediti za nastavnika nakon povratka na doradu", async () => {
  const { radId, id } = await provjeren(true);
  const x = (await zovi("nastavnik", "GET", id)).x;
  const pdf = x.izvori.find((i: {naslov?: string}) => i.naslov?.startsWith("Javni prijevoz"));
  assert.ok(pdf);
  const dohvati = (osoba: string) => api(new Request(
    `http://demo/api/v1/podudarnost/provjere${id}/original/${pdf.id}?osoba=${osoba}`));
  const prije = await dohvati("nastavnik");
  assert.equal(prije.status, 200);
  assert.equal(prije.headers.get("cache-control"), "no-store");
  d.radovi.get(radId)!.predano = null;
  for (const osoba of ["nastavnik", "drugi"]) {
    const nakon = await dohvati(osoba);
    assert.equal(nakon.status, 404);
    assert.equal(nakon.headers.get("cache-control"), "no-store");
  }
  assert.equal((await dohvati("student")).status, 200);
});

test("editor: povrat dok je posao u redu skriva provjeru i nakon završetka radnika", async () => {
  const radId = d.dodaj("student", Buffer.from(PRIMJER));
  const rad = d.radovi.get(radId)!;
  rad.predano = new Date();
  const zahtjev = await zovi("nastavnik", "POST", "", { radId });
  assert.equal(zahtjev.status, 202);
  const put = "/" + zahtjev.x.id;
  rad.predano = null;
  assert.equal((await zovi("nastavnik", "GET", put)).status, 404);
  await obradiSve();
  for (const osoba of ["nastavnik", "drugi"]) {
    assert.equal((await zovi(osoba, "GET", put)).status, 404);
  }
  assert.equal((await zovi("student", "GET", put)).status, 200);
});

test("editor: povrat tijekom učitavanja izvora prekida već otvoreni zahtjev za izvještaj", async () => {
  const { radId, id } = await provjeren(true);
  const izvorno = d.tekstIzvora;
  try {
    d.tekstIzvora = async (u, i) => {
      d.radovi.get(radId)!.predano = null;
      return izvorno.call(d, u, i);
    };
    const r = await zovi("nastavnik", "GET", id);
    assert.equal(d.radovi.get(radId)!.predano, null);
    assert.equal(r.status, 404);
    assert.deepEqual(r.x, { greska: "nije-pronadeno" });
  } finally { d.tekstIzvora = izvorno; }
  assert.equal((await zovi("student", "GET", id)).status, 200);
});

test("editor: povrat tijekom dohvaćanja izvornika zaustavlja isporuku označenog PDF-a", async () => {
  const { radId, id } = await provjeren(true);
  const x = (await zovi("nastavnik", "GET", id)).x;
  const pdf = x.izvori.find((i: {naslov?: string}) => i.naslov?.startsWith("Javni prijevoz"));
  assert.ok(pdf);
  const izvorno = d.izvornik;
  try {
    d.izvornik = async (u, i) => {
      d.radovi.get(radId)!.predano = null;
      return izvorno.call(d, u, i);
    };
    const r = await api(new Request(
      `http://demo/api/v1/podudarnost/provjere${id}/original/${pdf.id}?osoba=nastavnik`));
    assert.equal(d.radovi.get(radId)!.predano, null);
    assert.equal(r.status, 404);
    assert.equal(r.headers.get("cache-control"), "no-store");
    assert.deepEqual(await r.json(), { greska: "nije-pronadeno" });
  } finally { d.izvornik = izvorno; }
});

test("editor: puni nastavnikov red ne blokira autora, a povrat na doradu štiti i zahtjeve koji čekaju", async () => {
  const { radId, id } = await provjeren(true);
  const citaj = d.rad, usao = Promise.withResolvers<void>(), pusti = Promise.withResolvers<void>();
  let citanja = 0;
  d.rad = async (u, r) => {
    if (r === radId && ++citanja === 1) {
      usao.resolve();
      await pusti.promise;
    }
    return citaj.call(d, u, r);
  };
  const otvori = (osoba: string) => api(new Request(`http://demo/api/v1/podudarnost/provjere${id}`, {
    headers: { "x-demo-osoba": osoba },
  }));
  const odbijen = async (r: Response) => {
    assert.equal(r.status, 404);
    assert.equal(r.headers.get("cache-control"), "no-store");
    assert.deepEqual(await r.json(), { greska: "nije-pronadeno" });
  };
  // Rok samo prekida zastoj u slučaju regresije. Redoslijed osigurava brana.
  const rok = Promise.withResolvers<never>();
  const alarm = setTimeout(() => rok.reject(Error("Zastoj pri otvaranju izvještaja")), 15000);
  const zahtjevi = [otvori("nastavnik")];
  try {
    await Promise.race([usao.promise, rok.promise]);
    for (let i = 0; i < 3; i++) zahtjevi.push(otvori("nastavnik"));
    // Peti odgovor potvrđuje da su tri zahtjeva već u redu prije opoziva.
    const peti = await Promise.race([otvori("nastavnik"), rok.promise]);
    assert.equal(peti.status, 429);
    assert.deepEqual(await peti.json(), { greska: "previse-otvaranja", cekaj: 2 });
    const [autor, drugi] = await Promise.race([Promise.all([otvori("student"), otvori("drugi")]), rok.promise]);
    assert.equal(autor.status, 200);
    assert.equal((await autor.json()).tekst, PRIMJER);
    await odbijen(drugi);
    assert.equal(citanja, 2);
    d.radovi.get(radId)!.predano = null;
    pusti.resolve();
    for (const odgovor of await Promise.race([Promise.all(zahtjevi), rok.promise])) await odbijen(odgovor);
    assert.equal(citanja, 2, "zahtjevi iz reda ne smiju ni učitati povučeni rad");
    assert.equal((await otvori("student")).status, 200);
  } finally {
    clearTimeout(alarm);
    pusti.resolve();
    await Promise.allSettled(zahtjevi);
    d.rad = citaj;
  }
});
