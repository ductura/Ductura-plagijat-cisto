// Slicnost po znacenju kroz cijeli put proizvoda i stvarnu bazu:
//   1. dev dio mjernog skupa, uz stvarne clanke kao smetnju
//   2. svaki stvarni clanak prema ostalima, gdje nema poznatog preuzimanja
//   node bench/mjerenje-znacenje-baza.ts [--clanaka 12 --od 2023-06-07] [--ispis 20] [--zapisi <json>]
// Clanci su samo oni s dozvolom; tekst ostaje u memoriji, a baza se na kraju brise.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { upisiJavniIzvor, upisiRad, zbirkaZaRad } from "../src/baza/pg-zbirka.ts";
import { traziPoZnacenju, vektoriIzvora } from "../src/baza/znacenje.ts";
import { procitajRad } from "../src/citanje/index.ts";
import { ucitajLabse } from "../src/model-labse.ts";
import { provjeriPodudarnost, rasponiPredloska } from "../src/provjera.ts";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";
import { uvezi } from "../src/uvoz/uvoz.ts";
import { receniceZaUsporedbu, type ModelZnacenja, type Vektor } from "../src/znacenje.ts";
import { lokalniPostgres } from "../test-baza/lokalni-postgres.ts";

const { values: o } = parseArgs({ options: {
  lab: { type: "string", default: "mjerni-skup" }, zapisi: { type: "string" },
  clanaka: { type: "string", default: "0" }, od: { type: "string", default: "2023-06-07" }, kao: { type: "string", default: "javni-izvor" }, ispis: { type: "string", default: "0" },
} });
const PRAGOVI = [0.76, 0.78, 0.8, 0.82];
const U = "aaaaaaaa-0000-4000-8000-000000000001";
const labse = await ucitajLabse();
// Ista recenica racuna se jednom, a prag se mijenja samo u upitu.
const pamti = new Map<string, Vektor>();
const model = (prag: number): ModelZnacenja => ({ oznaka: labse.oznaka, prag, vektori: async (t) => {
  const nove = [...new Set(t.filter((x) => !pamti.has(x)))];
  (await labse.vektori(nove)).forEach((v, i) => pamti.set(nove[i], v));
  return t.map((x) => pamti.get(x)!);
} });
const { ucitaj } = await import(resolve(o.lab, "podaci.ts"));
const { izgradi, tekstIzvora } = await import(resolve(o.lab, "skup.ts"));
const { izvori, specs } = ucitaj();
const kljucevi = new Kljucevi(Buffer.alloc(32, 7), 1);
const { pool, ugasi } = await lokalniPostgres();
await pool.query("insert into podudarnost.ustanove values ($1, 365, true)", [U]);
try {
  const upisi = async (id: string, tekst: string) =>
    upisiJavniIzvor(pool, kljucevi, { id, naslov: id, poveznica: "https://primjer.hr", licenca: "CC BY 4.0" }, tekst, await vektoriIzvora(model(1), tekst));
  const clanci = new Map<string, string>();
  if (Number(o.clanaka) > 0) {
    const ishod = await uvezi("hrcak", new PristojnaMreza(), {
      upisi: async (i, t) => { clanci.set(i.id, t); await upisi(i.id, t); }, obrisi: async () => false,
    }, { od: o.od, najviseIzvora: Number(o.clanaka), najviseStranica: 6 });
    console.log(JSON.stringify(ishod));
  }
  for (const i of izvori.filter((i: { uIndeksu: boolean }) => i.uIndeksu)) {
    const t = tekstIzvora(i);
    if (o.kao === "javni-izvor") await upisi(i.id, t);
    else await upisiRad(pool, kljucevi, U, { vrsta: "zadana-literatura", id: i.id, naslov: i.id, kolegijDo: new Date(Date.now() + 86_400_000) }, t, await vektoriIzvora(model(1), t));
  }
  await pool.query("analyze podudarnost.vektori");
  const brojevi = new Map<string, string>((await pool.query("select id, vanjski_id from podudarnost.dokumenti")).rows.map((d) => [d.vanjski_id, d.id]));

  /** Isti redoslijed kao u radniku: prvo rijeci, zatim znacenje za ostatak. */
  async function provjeri(tekst: string, bez?: string) {
    const c = await procitajRad(Buffer.from(tekst));
    if (!c.ok) throw new Error(c.razlog);
    const z = await zbirkaZaRad(pool, kljucevi, U, { id: "x", studentId: U }, tekst);
    const van = bez && brojevi.get(bez);
    const p = provjeriPodudarnost(tekst, { trazi: (h) => new Map([...z.trazi(h)].map(([k, m]) => [k, m.filter((x) => x.izvorId !== van)])), vrsta: z.vrsta });
    return { pokriveno: [...p.podudaranja.map((n) => [n.pocetak, n.kraj] as const), ...rasponiPredloska(tekst)],
      po: async (prag: number, pokriveno: readonly (readonly [number, number])[]) => (await traziPoZnacenju(pool, model(prag), U, { id: "x", studentId: U }, c.rad, pokriveno, (id) => id === van))! };
  }
  const naslov = (r: { opisi: Map<string, unknown> }, id: string) => (r.opisi.get(id) as { naslov: string }).naslov;

  const slucajevi = izgradi(izvori, specs).filter((s: { podjela: string }) => s.podjela === "dev");
  const dev = PRAGOVI.map((prag) => ({ prag, parafraza: [0, 0], prijevod: [0, 0], laznih: 0, cistih: 0, izClanaka: 0 }));
  for (const s of slucajevi) {
    const { pokriveno, po } = await provjeri(s.tekst);
    const pravi = new Set<string>(s.nalazi.filter((x: { uIndeksu: boolean }) => x.uIndeksu).map((x: { izvor: string }) => x.izvor));
    for (const z of dev) {
      const r = await po(z.prag, pokriveno), nadeni = new Set(r.nalazi.map((x) => naslov(r, x.izvorId)));
      const v = z[s.kategorija as "parafraza"];
      if (Array.isArray(v)) { v[1] += pravi.size; for (const i of pravi) if (nadeni.has(i)) v[0]++; }
      if (pravi.size === 0) { z.cistih++; if (nadeni.size > 0) z.laznih++; }
      z.izClanaka += r.nalazi.filter((x) => clanci.has(naslov(r, x.izvorId))).length;
    }
  }
  console.table(dev.map((z) => ({ ...z, parafraza: z.parafraza.join("/"), prijevod: z.prijevod.join("/") })));

  // Uredni radovi kolega na istu temu i s istim obrascem: oznaka medju njima je lazna.
  const uredni = slucajevi.filter((s: { nalazi: unknown[] }) => s.nalazi.length === 0) as { id: string; kategorija: string; tekst: string }[];
  await pool.query("delete from podudarnost.dokumenti");
  for (const s of uredni) await upisiRad(pool, kljucevi, U, { vrsta: "predani-rad", id: s.id, studentId: U, kolegij: "K", akademskaGodina: "2026./2027.", predano: new Date() }, s.tekst, await vektoriIzvora(model(1), s.tekst, rasponiPredloska(s.tekst)))
    .catch((g: Error) => { if (g.message !== "premalo teksta za upis") throw g; });
  const kolege = PRAGOVI.map((prag) => ({ prag, radova: uredni.length, sOznakom: 0 }));
  for (const s of uredni) {
    const c = await procitajRad(Buffer.from(s.tekst));
    if (!c.ok) continue;
    const z = await zbirkaZaRad(pool, kljucevi, U, { id: s.id, studentId: U }, s.tekst);
    const pokriveno = [...provjeriPodudarnost(s.tekst, z).podudaranja.map((n) => [n.pocetak, n.kraj] as const), ...rasponiPredloska(s.tekst)];
    for (const k of kolege) {
      const r = (await traziPoZnacenju(pool, model(k.prag), U, { id: s.id, studentId: U }, c.rad, pokriveno))!;
      if (r.nalazi.length > 0) k.sOznakom++;
      if (k.prag === labse.prag) for (const n of r.nalazi) console.log(`${s.id} ${r.opisi.size}: ${s.tekst.slice(n.pocetak, n.kraj)}`);
    }
  }
  console.table(kolege);

  const stvarni = PRAGOVI.map((prag) => ({ prag, oznacenih: 0, recenica: 0, clanakaSOznakom: 0, clanaka: clanci.size }));
  const primjeri: string[] = [];
  for (const [id, t] of clanci) {
    const { pokriveno, po } = await provjeri(t, id);
    for (const z of stvarni) {
      const r = await po(z.prag, pokriveno);
      z.oznacenih += r.nalazi.length;
      z.recenica += receniceZaUsporedbu(t, { pokriveno }).length;
      if (r.nalazi.length > 0) z.clanakaSOznakom++;
      if (z.prag === labse.prag) for (const n of r.nalazi) {
        primjeri.push(`${t.slice(n.pocetak, n.kraj)}\n   ${clanci.get(naslov(r, n.izvorId))?.slice(n.uIzvoru.pocetak, n.uIzvoru.kraj)}`.replace(/ *\n(?! {3})/g, " "));
      }
    }
  }
  if (clanci.size > 0) console.table(stvarni);
  for (const p of primjeri.slice(0, Number(o.ispis))) console.log(p.slice(0, 420));
  if (o.zapisi) writeFileSync(o.zapisi, JSON.stringify({ skup: "podudarnost-hr, dev", model: labse.oznaka, od: o.od, kao: o.kao, dev, kolege, stvarni }, null, 2) + "\n");
} finally { await ugasi(); }
