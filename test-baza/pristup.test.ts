import { postaviPretraguVektora } from "../src/baza/pretraga-vektora.ts";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import type pg from "pg";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { obrisiIstekle, obrisiRad, upisiJavniIzvor, upisiRad, uTransakciji, zbirkaZaRad, type PredaniRad } from "../src/baza/pg-zbirka.ts";
import { vektoriIzvora } from "../src/baza/znacenje.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { lazniModel } from "./lazni-model.ts";
import { lokalniPostgres } from "./lokalni-postgres.ts";

const A = "aaaaaaaa-0000-4000-8000-000000000001", B = "bbbbbbbb-0000-4000-8000-000000000002";
const S1 = "11111111-0000-4000-8000-000000000001", S2 = "22222222-0000-4000-8000-000000000002";
const I = "Građani srednje velikih gradova sve rjeđe koriste autobus za svakodnevne odlaske na posao.";
const J = "Vlaga i hrđa na površini uzrokuju poroznost zavara te bitno smanjuju njegovu ukupnu čvrstoću.";
const K = "Obitelji višeg imovinskog stanja troše na dodatnu nastavu gotovo četiri puta više od ostalih.";
const kljucevi = new Kljucevi(Buffer.alloc(32, 7), 1);
const rad = (id: string, studentId: string, predano = new Date()): PredaniRad =>
  ({ vrsta: "predani-rad", id, studentId, kolegij: "Uvod u promet", akademskaGodina: "2026./2027.", predano });

let pool: pg.Pool, ugasi: () => Promise<void>;
before(async () => {
  ({ pool, ugasi } = await lokalniPostgres());
  await pool.query("insert into podudarnost.ustanove values ($1, 365, true), ($2, 30, true)", [A, B]);
  await upisiJavniIzvor(pool, kljucevi, { id: "javni-1", naslov: "Zavarivanje", poveznica: "https://primjer.hr/1", licenca: "CC BY 4.0" }, J, await vektoriIzvora(lazniModel(), J));
  await upisiRad(pool, kljucevi, A, rad("rad-A1", S1), I);
  await upisiRad(pool, kljucevi, B, rad("rad-B1", S2), K);
});
after(() => ugasi());

/** Upit pod zadanom ulogom i ustanovom, uvijek ponisten. */
async function kao(uloga: string, ustanova: string | null, sql: string, p: unknown[] = []): Promise<pg.QueryResult> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('role', $1, true), set_config('app.ustanova_id', $2, true)", [uloga, ustanova ?? ""]);
    return await c.query(sql, p);
  } finally { await c.query("rollback"); c.release(); }
}
const odbijeno = (uloga: string, ustanova: string | null, sql: string) => assert.rejects(kao(uloga, ustanova, sql), { code: "42501" });
const provjeri = async (ustanova: string, r: { id: string; studentId: string }, tekst: string) => {
  const z = await zbirkaZaRad(pool, kljucevi, ustanova, r, tekst);
  const x = provjeriPodudarnost(tekst, z);
  return x.podudaranja.map((n) => ({ kategorija: n.kategorija, opis: z.opis(n.izvorId), uIzvoru: n.uIzvoru }));
};

test("baza daje isti izvjestaj kao zbirka u memoriji", async () => {
  const tekst = `${J} ${I} ${K}`;
  const z = await zbirkaZaRad(pool, kljucevi, A, { id: "novi", studentId: S2 }, tekst);
  const m = new ZbirkaUMemoriji([{ id: "J", vrsta: "izvor", tekst: J }, { id: "I", vrsta: "izvor", tekst: I }]);
  const bez = (r: ReturnType<typeof provjeriPodudarnost>) => ({ ...r, izvori: r.izvori.map((x) => x.rijeci), podudaranja: r.podudaranja.map(({ izvorId: _, ...x }) => x) });
  assert.deepEqual(bez(provjeriPodudarnost(tekst, z)), bez(provjeriPodudarnost(tekst, m)));
});

test("ustanova vidi javne izvore i svoje radove, nikad tudje", async () => {
  assert.equal((await provjeri(A, { id: "x", studentId: S2 }, I)).length, 1);
  assert.equal((await provjeri(B, { id: "x", studentId: S2 }, I)).length, 0);
  assert.equal((await provjeri(B, { id: "x", studentId: S1 }, J)).length, 1);
  for (const [u, ocekivano] of [[A, ["javni-1", "rad-A1"]], [B, ["javni-1", "rad-B1"]], [null, ["javni-1"]]] as const) {
    const r = await kao("podudarnost_api", u, "select id from podudarnost.dokumenti");
    const oznake = await pool.query("select vanjski_id from podudarnost.dokumenti where id = any($1) order by 1", [r.rows.map((x) => x.id)]);
    assert.deepEqual(oznake.rows.map((x) => x.vanjski_id), ocekivano);
    const o = await kao("podudarnost_api", u, "select count(distinct dokument_id)::int n from podudarnost.otisci");
    assert.equal(o.rows[0].n, ocekivano.length);
  }
});

test("matrica pristupa: tablice", async () => {
  for (const t of ["ustanove", "dokumenti", "otisci", "revizija", "provjere", "iskljucenja"]) {
    for (const u of ["podudarnost_uvoz", "podudarnost_brisanje", "podudarnost_radnik"]) await odbijeno(u, A, `select 1 from podudarnost.${t}`);
    for (const u of ["podudarnost_api", "podudarnost_uvoz", "podudarnost_brisanje", "podudarnost_radnik"]) {
      await odbijeno(u, A, `delete from podudarnost.${t}`);
      await odbijeno(u, A, `insert into podudarnost.${t} default values`);
      await odbijeno(u, A, `truncate podudarnost.${t}`);
    }
    const rls = await pool.query("select relrowsecurity r from pg_class where oid = $1::regclass", [`podudarnost.${t}`]);
    assert.equal(rls.rows[0].r, true, `${t} ima RLS`);
  }
  await odbijeno("podudarnost_api", A, "update podudarnost.ustanove set rok_dana = 1");
  assert.deepEqual((await kao("podudarnost_api", A, "select ustanova_id from podudarnost.ustanove")).rows, [{ ustanova_id: A }]);
  assert.equal((await kao("podudarnost_api", A, "select from podudarnost.revizija where ustanova_id is distinct from $1", [A])).rowCount, 0);
});

test("matrica pristupa: funkcije", async () => {
  const smije: Record<string, string[]> = {
    podudarnost_api: ["dokumenti_radova", "drzi_posao", "iskljuci_izvor", "obrisi_rad", "oznake_izvora", "radovi_studenta", "trenutna_ustanova", "upisi_rad", "upisi_vektore_rada", "vrati_izvor", "zatrazi_provjeru"],
    podudarnost_uvoz: ["obrisi_javni_izvor", "upisi_javni_izvor", "upisi_vektore"],
    podudarnost_brisanje: ["obrisi_istekle", "obrisi_istekle_provjere"],
    podudarnost_radnik: ["uzmi_posao", "zavrsi_posao"],
    public: [],
  };
  for (const [u, f] of Object.entries(smije)) {
    const r = await pool.query(`select proname from pg_proc where pronamespace = 'podudarnost'::regnamespace and has_function_privilege($1, oid, 'execute') order by 1`, [u]);
    assert.deepEqual(r.rows.map((x) => x.proname), f, u);
  }
});

test("aplikacija ne cita oznake studenta i rada, a odgovore dobiva samo za svoju ustanovu", async () => {
  for (const s of ["student_id", "vanjski_id", "*"]) await odbijeno("podudarnost_api", A, `select ${s} from podudarnost.dokumenti`);
  await odbijeno("podudarnost_api", A, "select vanjski_id from podudarnost.revizija");
  const [{ id }] = (await pool.query("select id from podudarnost.dokumenti where vanjski_id = 'rad-A1'")).rows;
  for (const [u, n] of [[A, 1], [B, 0], [null, 0]] as const) {
    assert.equal((await kao("podudarnost_api", u, "select podudarnost.dokumenti_radova('{rad-A1,javni-1}')")).rowCount, n);
    assert.equal((await kao("podudarnost_api", u, "select podudarnost.radovi_studenta($1, $2)", [S1, [id]])).rowCount, n);
  }
  assert.equal((await kao("podudarnost_api", A, "select podudarnost.radovi_studenta($1, $2)", [S2, [id]])).rowCount, 0);
  const [{ id: provjera }] = (await pool.query(`insert into podudarnost.provjere (ustanova_id, rad_id, prije_predaje, izvjestaj)
    values ($1, 'p', true, jsonb_build_object('izvori', jsonb_build_array(jsonb_build_object('dokument', $2::text)))) returning id`, [A, id])).rows;
  for (const [u, n] of [[A, 1], [B, 0], [null, 0]] as const) assert.equal((await kao("podudarnost_api", u, "select * from podudarnost.oznake_izvora($1)", [provjera])).rowCount, n);
  await pool.query("delete from podudarnost.provjere where id = $1", [provjera]);
});

test("zadana literatura vrijedi dok traje kolegij, a zatim se brise s otiscima i vektorima", async () => {
  const lit = (kolegijDo: Date) => ({ vrsta: "zadana-literatura" as const, id: "skripta", naslov: "Skripta", kolegijDo });
  const dan = 86_400_000, tekst = "Zimska služba posipa ceste solju čim temperatura kolnika padne ispod nule i najavi se snijeg.";
  await assert.rejects(upisiRad(pool, kljucevi, A, lit(new Date(Date.now() - dan)), tekst), /kolegij ne traje/);
  await assert.rejects(upisiRad(pool, kljucevi, A, lit(undefined as unknown as Date), tekst), /kolegij ne traje/);
  await upisiRad(pool, kljucevi, A, lit(new Date(Date.now() + dan)), tekst, await vektoriIzvora(lazniModel(), tekst));
  const nadeno = async () => (await provjeri(A, { id: "x", studentId: S1 }, tekst)).length;
  const vektora = async () => (await kao("podudarnost_api", A, "select from podudarnost.vektori where ustanova_id is not null")).rowCount;
  assert.equal(await obrisiIstekle(pool), 0);
  assert.deepEqual([await nadeno(), await vektora()], [1, 1]);
  const [{ id }] = (await pool.query("update podudarnost.dokumenti set kolegij_do = now() - interval '1 second' where vanjski_id = 'skripta' returning id")).rows;
  assert.deepEqual([await nadeno(), await vektora()], [0, 0], "prestaje vrijediti i prije brisanja");
  await pool.query("update podudarnost.ustanove set rok_dana = null where ustanova_id = $1", [A]);
  try { assert.equal(await obrisiIstekle(pool), 1, "brise se i bez roka ustanove"); }
  finally { await pool.query("update podudarnost.ustanove set rok_dana = 365 where ustanova_id = $1", [A]); }
  for (const t of ["otisci", "vektori"]) assert.equal((await pool.query(`select from podudarnost.${t} where dokument_id = $1`, [id])).rowCount, 0);
});

test("drugi rad pokazuje samo kolegij i akademsku godinu", async () => {
  const [n] = await provjeri(A, { id: "x", studentId: S2 }, I);
  assert.deepEqual(n.opis, { vrsta: "predani-rad", kolegij: "Uvod u promet", akademskaGodina: "2026./2027.", vlastiti: false });
  assert.deepEqual(n.uIzvoru, { od: 0, do: 13 });
});

test("rad se ne usporedjuje sam sa sobom, a raniji rad istog studenta je vlastiti", async () => {
  assert.equal((await provjeri(A, { id: "rad-A1", studentId: S1 }, I)).length, 0);
  const z = await zbirkaZaRad(pool, kljucevi, A, { id: "druga-verzija", studentId: S1, ostaleVerzije: ["rad-A1"] }, I);
  assert.equal(provjeriPodudarnost(I, z).podudaranja.length, 0, "ni s ranijom verzijom istog rada");
  assert.deepEqual((await provjeri(A, { id: "novi", studentId: S1 }, I)).map((x) => x.kategorija), ["own-earlier"]);
  assert.deepEqual((await provjeri(A, { id: "novi", studentId: S2 }, I)).map((x) => x.kategorija), ["uncited"]);
});

test("u bazi nema teksta, a isti tekst dviju ustanova ima razlicite otiske", async () => {
  await upisiRad(pool, kljucevi, B, rad("rad-B2", S1), I);
  const r = await pool.query(`select o.otisak from podudarnost.otisci o join podudarnost.dokumenti d on d.id = o.dokument_id where d.vanjski_id = any('{rad-A1,rad-B2}') group by 1 having count(distinct d.id) > 1`);
  assert.equal(r.rowCount, 0);
  const sve = JSON.stringify((await pool.query("select * from podudarnost.dokumenti, podudarnost.revizija")).rows);
  assert.doesNotMatch(sve, /autobus|poroznost|imovinskog/);
  const drugi = new Kljucevi(Buffer.alloc(32, 8), 1);
  const z = await zbirkaZaRad(pool, drugi, A, { id: "x", studentId: S2 }, I);
  assert.equal(provjeriPodudarnost(I, z).podudaranja.length, 0, "bez pravog kljuca nema pogodaka");
  assert.equal(await obrisiRad(pool, B, "predani-rad", "rad-B2"), true);
});

test("bez pravne osnove, roka ili licence nema upisa", async () => {
  const C = "cccccccc-0000-4000-8000-000000000003", D = "dddddddd-0000-4000-8000-000000000004";
  await pool.query("insert into podudarnost.ustanove (ustanova_id, usporedba_radova) values ($1, false), ($2, true)", [C, D]);
  await assert.rejects(upisiRad(pool, kljucevi, C, rad("r", S1), I), /nije ukljucena/);
  await assert.rejects(upisiRad(pool, kljucevi, D, rad("r", S1), I), /rok cuvanja/);
  await assert.rejects(upisiRad(pool, kljucevi, "eeeeeeee-0000-4000-8000-000000000005", rad("r", S1), I), /nije odabrana/);
  await assert.rejects(upisiJavniIzvor(pool, kljucevi, { id: "x", naslov: "X", poveznica: "https://primjer.hr", licenca: undefined as unknown as string }, I), { code: "23514" });
  await upisiRad(pool, kljucevi, C, { vrsta: "zadana-literatura", id: "knjiga", naslov: "Udžbenik", kolegijDo: new Date(Date.now() + 86_400_000) }, I);
  assert.equal((await provjeri(C, { id: "x", studentId: S1 }, I)).length, 1);
});

test("iskljucena usporedba i istekao rok vrijede odmah i za vec upisane radove", async () => {
  const nadeno = async () => (await provjeri(A, { id: "x", studentId: S2 }, I)).length;
  const postavi = (rok: number | null, ukljuceno: boolean) => pool.query("update podudarnost.ustanove set rok_dana = $2, usporedba_radova = $3 where ustanova_id = $1", [A, rok, ukljuceno]);
  await pool.query("update podudarnost.dokumenti set predano = now() - interval '5 days' where vanjski_id = 'rad-A1'");
  assert.equal(await nadeno(), 1);
  for (const [rok, ukljuceno] of [[365, false], [4, true], [null, true]] as const) {
    await postavi(rok, ukljuceno);
    assert.equal(await nadeno(), 0, `rok ${rok}, ukljuceno ${ukljuceno}`);
    assert.equal((await provjeri(A, { id: "x", studentId: S1 }, J)).length, 1, "javni izvori ostaju");
  }
  await postavi(365, true);
  assert.equal(await nadeno(), 1);
});

test("druga verzija kljuca je greska, a ne cist rad; UUID velikim slovima je ista ustanova", async () => {
  await assert.rejects(zbirkaZaRad(pool, new Kljucevi(Buffer.alloc(32, 7), 2), A, { id: "x", studentId: S2 }, I), /verzij/);
  assert.equal((await provjeri(A.toUpperCase(), { id: "x", studentId: S2 }, I)).length, 1);
});

test("istek roka brise otiske i ostavlja zapis, promjena roka vrijedi odmah", async () => {
  const prije = new Date(Date.now() - 40 * 86_400_000);
  await upisiRad(pool, kljucevi, A, rad("stari-A", S1, prije), K);
  await upisiRad(pool, kljucevi, B, rad("stari-B", S1, prije), J);
  assert.equal(await obrisiIstekle(pool), 1, "B cuva 30 dana, A 365");
  assert.equal((await pool.query("select from podudarnost.dokumenti where vanjski_id = 'stari-B'")).rowCount, 0);
  assert.equal((await pool.query("select from podudarnost.otisci o where not exists (select from podudarnost.dokumenti d where d.id = o.dokument_id)")).rowCount, 0);
  const z = (await pool.query("select radnja, otisaka from podudarnost.revizija where vanjski_id = 'stari-B' order by id")).rows;
  assert.deepEqual(z.map((x) => x.radnja), ["upis", "brisanje-istek-roka"]);
  assert.equal(z[0].otisaka, z[1].otisaka);
  await pool.query("update podudarnost.ustanove set rok_dana = 35 where ustanova_id = $1", [A]);
  assert.equal(await obrisiIstekle(pool), 1);
});

test("brisanje na zahtjev ne dira tudji rad ni javni izvor", async () => {
  assert.equal(await obrisiRad(pool, B, "predani-rad", "rad-A1"), false);
  await odbijeno("podudarnost_api", A, "select podudarnost.obrisi_javni_izvor('javni-1')");
  assert.equal(await obrisiRad(pool, A, "predani-rad", "rad-A1"), true);
  assert.equal((await provjeri(A, { id: "x", studentId: S2 }, I)).length, 0);
});

test("neispravan upis ne ostavlja trag", async () => {
  const n = async () => (await pool.query("select (select count(*) from podudarnost.dokumenti) d, (select count(*) from podudarnost.revizija) r")).rows[0];
  const prije = await n();
  await assert.rejects(upisiRad(pool, kljucevi, A, { ...rad("x", S1), akademskaGodina: "nekad" }, I), { code: "23514" });
  await assert.rejects(upisiJavniIzvor(pool, kljucevi, { id: "javni-1", naslov: "Dvaput", poveznica: "https://primjer.hr", licenca: "CC0" }, J), { code: "23505" });
  assert.deepEqual(await n(), prije);
});

test("vektore radova vidi i upisuje samo njihova ustanova, a javne svi", async () => {
  const v = (o = "") => `'m', '{0}', '{5}', array['[1${",0".repeat(767)}${o}]'])`;
  const javni = `select podudarnost.upisi_vektore('javni-1', ${v()}`, radB = `select podudarnost.upisi_vektore_rada('predani-rad', 'rad-B1', ${v()}`;
  await uTransakciji(pool, "podudarnost_api", B, (c) => c.query(radB));
  const vidi = async (u: string | null) => (await kao("podudarnost_api", u, "select count(*)::int n from podudarnost.vektori")).rows[0].n;
  assert.deepEqual([await vidi(A), await vidi(B), await vidi(null)], [1, 2, 1]);
  await odbijeno("podudarnost_api", A, radB);
  await odbijeno("podudarnost_api", null, radB);
  await odbijeno("podudarnost_api", A, radB.replace("predani-rad", "javni-izvor").replace("rad-B1", "javni-1"));
  await assert.rejects(kao("podudarnost_api", B, radB.replace("'{5}'", "'{5,6}'")), { code: "22023" });
  for (const uloga of ["podudarnost_uvoz", "podudarnost_radnik", "podudarnost_brisanje"]) {
    await odbijeno(uloga, B, "select * from podudarnost.vektori");
    await odbijeno(uloga, B, radB);
  }
  for (const uloga of ["podudarnost_api", "podudarnost_radnik", "podudarnost_brisanje"]) {
    await odbijeno(uloga, A, javni);
    await odbijeno(uloga, A, `select podudarnost.zamijeni_vektore(1, ${v()}`);
  }
  for (const sql of ["insert into podudarnost.vektori select * from podudarnost.vektori", "delete from podudarnost.vektori", "update podudarnost.vektori set model = 'x'"]) {
    for (const uloga of ["podudarnost_api", "podudarnost_uvoz"]) await odbijeno(uloga, A, sql);
  }
  await odbijeno("podudarnost_uvoz", null, javni.replace("javni-1", "rad-A1"));
  assert.equal((await kao("podudarnost_uvoz", null, javni)).rowCount, 1);
});

test("HNSW postavke ostaju unutar transakcije i ne mijenjaju ustanovu", async () => {
  const c = await pool.connect();
  try {
    const {extversion} = (await c.query("select extversion from pg_extension where extname='vector'")).rows[0];
    const [glavna, sporedna] = extversion.split(".").map(Number);
    const podrzano = glavna > 0 || sporedna >= 8;
    await c.query("select '[1,2]'::vector");
    const stanje = async () => (await c.query(`select current_setting('hnsw.ef_search',true) as ef,
      current_setting('hnsw.iterative_scan',true) as nacin`)).rows[0];
    const prije = await stanje();
    await c.query("begin");
    try {
      await c.query("set local role podudarnost_api");
      await c.query("select set_config('app.ustanova_id',$1,true)", [A]);
      assert.equal(await postaviPretraguVektora(c), podrzano);
      assert.equal((await stanje()).ef, "200");
      if (podrzano) assert.equal((await stanje()).nacin, "strict_order");
      assert.equal((await c.query("select current_setting('app.ustanova_id') as id")).rows[0].id, A);
    } finally { await c.query("rollback"); }
    assert.deepEqual(await stanje(), prije);
  } finally { c.release(); }
});
