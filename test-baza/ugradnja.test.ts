// Ulaz za glavnu Ducturu: tajna, odnos iz poziva, isti izvjestaj za studenta i nastavnika, rad se nigdje ne sprema.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import type pg from "pg";
import { DemoDomacin, napuni } from "../demo/domacin.ts";
import type { WebPretraga } from "../src/agent/pretraga-rada.ts";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { Crossref } from "../src/crossref.ts";
import { LokalniPopis } from "../src/popis-radova.ts";
import { obradiJedan } from "../src/servis/radnik.ts";
import { napraviUgradnju, UgradjeniDomacin } from "../src/servis/ugradnja.ts";
import { lokalniPostgres } from "./lokalni-postgres.ts";

const TAJNA = "t".repeat(32), USTANOVA = "bbbbbbbb-0000-4000-8000-000000000001", OSOBA = "44444444-0000-4000-8000-000000000001";
const kljucevi = new Kljucevi(Buffer.alloc(32, 9), 1), izvori = new DemoDomacin(), URL_VIJESTI = "https://vijesti.example/otok";
const VIJEST = "Pčelari s otoka bilježe datume cvatnje kadulje u male bilježnice koje se nasljeđuju s koljena na koljeno i čuvaju u kuhinjskim ladicama.";
const RAD = `Ovo je vlastiti uvod rada o svakodnevici na obali i u gradu, napisan samo za ovu provjeru.\n\n${VIJEST}`;
const web: WebPretraga = async () => ({ odlomaka: 2, nepretrazeno: 0, cijeliWeb: true, izvori: [{ url: URL_VIJESTI, tekst: VIJEST, html: `<p>${VIJEST}</p>`, naslov: "Vijest", procitano: "2026-12-26T10:00:00.000Z" }] });
let pool: pg.Pool, ugasi: () => Promise<void>, sat = 0, domacin: UgradjeniDomacin, ulaz: (z: Request) => Promise<Response>;

before(async () => {
  ({ pool, ugasi } = await lokalniPostgres());
  await napuni(pool, kljucevi, izvori);
  domacin = new UgradjeniDomacin(izvori, () => sat);
  ulaz = napraviUgradnju(pool, kljucevi, domacin, TAJNA);
});
after(() => ugasi());

const poziv = (radId: string, x: object = {}) => ({ ustanovaId: USTANOVA, osobaId: OSOBA, odnos: "autor", predan: true, radId, datoteka: Buffer.from(RAD).toString("base64"), ...x });
const zovi = (radnja: string, tijelo: unknown, tajna = TAJNA) => ulaz(new Request(`http://x/ugradnja/v1/${radnja}`, { method: "POST", headers: { authorization: `Bearer ${tajna}` }, body: typeof tijelo === "string" ? tijelo : JSON.stringify(tijelo) }));
const obradi = async () => { while (await obradiJedan(pool, kljucevi, domacin, (g) => { throw g; }, null, web)); };

test("bez tajne nema odgovora, a prekratka se tajna odbija", async () => {
  assert.equal((await zovi("stanje", poziv("a"), "x".repeat(32))).status, 401);
  assert.throws(() => napraviUgradnju(pool, kljucevi, domacin, "kratka"), /32/);
});

test("neispravan poziv je 400, a nepoznata radnja 404", async () => {
  for (const t of ["{", "null", poziv("a", { odnos: "admin" }), poziv("a", { ustanovaId: "x" }), poziv(""), poziv("a", { datoteka: "" }), poziv("a", { predan: 1 })]) assert.equal((await zovi("stanje", t)).status, 400);
  assert.equal((await zovi("izvor", poziv("a"))).status, 400);
  assert.equal((await zovi("obrisi", poziv("a"))).status, 404);
});

test("stanje nista ne pokrece, a izvjestaj je isti za studenta i nastavnika", async () => {
  assert.deepEqual(await (await zovi("stanje", poziv("rad-1"))).json(), { stanje: "nema" });
  assert.equal((await zovi("provjera", poziv("rad-1"))).status, 202);
  assert.equal((await (await zovi("stanje", poziv("rad-1"))).json()).stanje, "u-redu");
  await obradi();
  const student = await (await zovi("stanje", poziv("rad-1"))).json(), nastavnik = await (await zovi("stanje", poziv("rad-1", { odnos: "nastavnik" }))).json();
  assert.deepEqual(student, nastavnik);
  const i = student.izvori.find((x: any) => x.poveznica === URL_VIJESTI);
  assert.ok(i && student.izvjestaj.postotak > 0);
  assert.equal(student.znacenje, null);
  const r = await zovi("izvor", poziv("rad-1", { izvor: i.id }));
  assert.equal(r.status, 200);
  assert.match(await r.text(), /<mark class="ductura"[^>]*>Pčelari/);
});

test("nastavnik ne vidi ni da postoji provjera prije predaje, niti je moze pokrenuti", async () => {
  assert.equal((await zovi("provjera", poziv("rad-2", { predan: false }))).status, 202);
  await obradi();
  assert.equal((await (await zovi("stanje", poziv("rad-2", { predan: false }))).json()).stanje, "gotovo");
  assert.deepEqual(await (await zovi("stanje", poziv("rad-2", { odnos: "nastavnik" }))).json(), { stanje: "nema" });
  assert.equal((await zovi("stanje", poziv("rad-2", { odnos: "nastavnik", predan: false }))).status, 404);
  assert.equal((await zovi("provjera", poziv("rad-2", { odnos: "nastavnik", predan: false }))).status, 404);
});

test("rad ne ulazi u zbirku i druga ustanova ga ne vidi", async () => {
  const { rows } = await pool.query("select count(*)::int as n from podudarnost.dokumenti where ustanova_id = $1", [USTANOVA]);
  assert.equal(rows[0].n, 0);
  assert.deepEqual(await (await zovi("stanje", poziv("rad-1", { ustanovaId: USTANOVA.replace("b", "c") }))).json(), { stanje: "nema" });
});

test("rad i kopije istjecu iz memorije", async () => {
  assert.ok(await domacin.rad(USTANOVA, "rad-1"));
  sat += 2 * 3_600_000 + 1;
  assert.equal(await domacin.rad(USTANOVA, "rad-1"), null);
  assert.equal(await domacin.webKopije.citaj({ ustanovaId: USTANOVA, radId: "rad-1", prijePredaje: false }), null);
});

test("uz izvjestaj idu navedeni radovi iz popisa, a kvar popisa ga ne rusi", async () => {
  const stavka = "Barišić, T. (2019). Gradska mobilnost i svakodnevica na obali. Izmišljeni časopis, 4(1), 10-20.";
  const rad = `${RAD}\n\nLiteratura\n\n${stavka}\n\nNitko, N. (2020). Naslov koji u popisu radova ne postoji. Zagreb.`, p = poziv("rad-lit", { datoteka: Buffer.from(rad).toString("base64") });
  const popis = new LokalniPopis();
  popis.dodaj([{ url: "https://hrcak.example/1", naslov: "Gradska mobilnost i svakodnevica na obali", autori: "Barišić, Tena", godina: 2019 }]);
  let upita = 0;
  const pita = (u: (z: Request) => Promise<Response>) => u(new Request("http://x/ugradnja/v1/stanje", { method: "POST", headers: { authorization: `Bearer ${TAJNA}` }, body: JSON.stringify(p) })).then((o) => o.json());
  const s = napraviUgradnju(pool, kljucevi, domacin, TAJNA, { trazi: (x) => { upita++; return popis.trazi(x); } });
  assert.equal((await pita(s)).literatura, undefined);
  await zovi("provjera", p); await obradi();
  const x = await pita(s), [n] = x.literatura.nadeno;
  assert.deepEqual([x.literatura.stavki, x.literatura.nadeno.length, n.url, x.tekst.slice(n.pocetak, n.kraj)], [2, 1, "https://hrcak.example/1", stavka]);
  await pita(s);
  assert.equal(upita, 1);
  assert.equal((await pita(ulaz)).literatura, null);
  const kvar = await pita(napraviUgradnju(pool, kljucevi, domacin, TAJNA, { trazi: async () => { throw new Error("503"); } }));
  assert.equal(kvar.literatura, null);
  assert.equal(kvar.izvjestaj.postotak, x.izvjestaj.postotak);
});

test("strani se radovi pitaju samo uz pretragu interneta i dolaze naknadno", async () => {
  const rad = `${RAD}\n\nLiteratura\n\nHorvat, I. (2015). Navike putnika u izmišljenom gradu. Časopis, 3, 1-9.`, p = poziv("rad-strani", { datoteka: Buffer.from(rad).toString("base64") });
  let upita = 0, pusti = () => {};
  const vrata = new Promise<void>((r) => { pusti = r; });
  const crossref = new Crossref(async () => { upita++; await vrata; return Response.json({ message: { items: [{ DOI: "10.1234/abc", title: ["Navike putnika u izmišljenom gradu"], author: [{ family: "Horvat" }], issued: { "date-parts": [[2015]] } }] } }); }, async () => {});
  const s = napraviUgradnju(pool, kljucevi, domacin, TAJNA, null, crossref);
  const pita = () => s(new Request("http://x/ugradnja/v1/stanje", { method: "POST", headers: { authorization: `Bearer ${TAJNA}` }, body: JSON.stringify(p) })).then((o) => o.json());
  await zovi("provjera", p);
  while (await obradiJedan(pool, kljucevi, domacin, (g) => { throw g; }, null, null));
  assert.equal((await pita()).literatura, null);
  assert.equal(upita, 0);
  p.radId = "rad-strani-web";
  await zovi("provjera", p); await obradi();
  assert.deepEqual((await pita()).literatura, { stavki: 1, nadeno: [], strani: "traje" });
  await pita(); pusti(); await new Promise((r) => setTimeout(r, 50));
  const { literatura } = await pita();
  assert.deepEqual([literatura.strani, literatura.nadeno[0].url, upita], ["gotovo", "https://doi.org/10.1234/abc", 1]);
});

test("stanje preuzimanja literature stize uz izvjestaj, a preuzeti navedeni izvor je oznacen", async () => {
  const stavka = `Horvat, I. (2015). Navike putnika u izmišljenom gradu. ${URL_VIJESTI}`, rad = `${RAD}\n\nLiteratura\n\n${stavka}`, p = poziv("rad-dohvat", { datoteka: Buffer.from(rad).toString("base64") });
  let cijeli: string | undefined;
  const pretraga: WebPretraga = async (t, prvi, c) => { cijeli = c; const od = c!.indexOf("Horvat"); return { ...await web(t, prvi, c), dohvat: [{ pocetak: od, kraj: c!.length, stanje: "tekst", url: URL_VIJESTI }] }; };
  await zovi("provjera", p);
  while (await obradiJedan(pool, kljucevi, domacin, (g) => { throw g; }, null, pretraga));
  const x = await zovi("stanje", p).then((o: any) => o.x ?? o.json?.() ?? o);
  assert.ok(cijeli!.includes("Literatura"));
  assert.deepEqual(x.literatura.dohvat.map((d: any) => [x.tekst.slice(d.pocetak, d.kraj), d.stanje]), [[stavka, "tekst"]]);
  assert.equal(x.izvori.find((i: any) => i.web).uLiteraturi, stavka);
});
