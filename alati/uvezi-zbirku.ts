// Uvozi gotovu zbirku tekstova u ormar (src/zbirke/ormar.ts), u dijelovima koji se mogu prekinuti i nastaviti.
//   node alati/uvezi-zbirku.ts <znanje|finepdfs|fineweb|classla|hplt|hrwac|wikipedija> <mapa> [--istodobno 3] [--samo 0,1] [--poznato datoteka]
// S --poznato (samo zbirke koje se citaju redom) stranice koje vec imamo ne ulaze ponovno.
// Izvorna datoteka se ne sprema: cita se s interneta u hodu.
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { createGunzip, createZstdDecompress } from "node:zlib";
import { clanak } from "../src/agent/wikipedija.ts";
import { Poznato } from "../src/agent/poznato.ts";
import { Pisac, type Dokument } from "../src/zbirke/ormar.ts";

type Red = Record<string, string>;
/** `retci`: JSONL koji se dijeli po bajtovima. `parquet`: dijeli se po skupinama redaka. `tok`: stisnute datoteke, citaju se redom. */
interface Izvor { oblik: "retci" | "parquet" | "tok"; url: string; dijelova: number; pretvori: (r: Red) => Dokument | null; datoteke?: () => Promise<string[]>; slozi?: (r: AsyncIterable<string>) => AsyncIterable<string> }
const HF = "https://huggingface.co/datasets/", CLARIN = "https://www.clarin.si/repository/xmlui/bitstream/handle/11356/", WIKI = "https://dumps.wikimedia.org/other/cirrus_search_index/";
export const ZBIRKE: Record<string, Izvor> = {
  znanje: { oblik: "retci", dijelova: 24, url: `${HF}procesaur/znanje/resolve/main/dabar_hr.jsonl`, pretvori: izZnanja },
  finepdfs: { oblik: "parquet", dijelova: 60, url: "HuggingFaceFW/finepdfs", pretvori: sWeba },
  fineweb: { oblik: "parquet", dijelova: 80, url: "HuggingFaceFW/fineweb-2", pretvori: sWeba },
  classla: { oblik: "tok", dijelova: 0, url: `${CLARIN}2079/CLASSLA-web.hr.2.0.jsonl.gz?sequence=14&isAllowed=y`, pretvori: sWeba },
  // Razredi 8 do 10: bolji dio HPLT-a. Nizi razredi su uglavnom popisi, oglasi i strojni tekst.
  hplt: { oblik: "tok", dijelova: 0, url: "", datoteke: async () => [10, 9, 8].map((n) => `https://data.hplt-project.org/three/sorted/hrv_Latn/${n}_1.jsonl.zst`), pretvori: (r) => sWeba({ url: r.u, text: r.text }) },
  hrwac: { oblik: "tok", dijelova: 0, url: `${CLARIN}1064`, datoteke: popisHrwaca, slozi: izVertikale, pretvori: (r) => sWeba(r, 200) },
  wikipedija: { oblik: "tok", dijelova: 0, url: WIKI, datoteke: zadnjaWikipedija, pretvori: izWikipedije },
};
export function sWeba(r: Red, najmanje = 300): Dokument | null {
  const tekst = (r.text ?? "").trim();
  return tekst.length < najmanje || !/^https?:/.test(r.url ?? "") ? null : { url: r.url, ...(r.title ? { naslov: r.title } : {}), tekst };
}
export function izWikipedije(r: Red): Dokument | null { const c = clanak(JSON.stringify(r)); return c ? { url: c.url, naslov: c.naslov, tekst: c.tekst } : null; }
const tekstS = async (u: string) => { const o = await fetch(u, { headers: { "user-agent": "podudarnost-uvoz/0.1" } }); if (!o.ok) throw new Error(`${u}: HTTP ${o.status}`); return o.text(); };
async function zadnjaWikipedija(): Promise<string[]> {
  const dani = [...(await tekstS(WIKI)).matchAll(/href="(\d{8})\/"/g)].map((m) => m[1]).sort().reverse();
  for (const dan of dani) {
    const mapa = `${WIKI}${dan}/index_name=hrwiki_content/`, popis = await tekstS(mapa).catch(() => ""), imena = [...popis.matchAll(/href="(hrwiki_content-[^"]*\.json\.bz2)"/g)].map((m) => mapa + m[1]);
    if (imena.length && popis.includes("_SUCCESS")) return imena; // bez oznake se kopija jos zapisuje
  }
  throw new Error("nema gotove kopije Wikipedije");
}
async function popisHrwaca(): Promise<string[]> {
  const s = await tekstS("https://www.clarin.si/repository/xmlui/handle/11356/1064"), po = new Map<string, string>();
  for (const [, ime, n] of s.matchAll(/1064\/(hrWaC2\.1\.\d+\.xml\.gz)\?sequence=(\d+)/g)) if (!po.has(ime)) po.set(ime, `${CLARIN}1064/${ime}?sequence=${n}&isAllowed=y`);
  if (!po.size) throw new Error("hrWaC: popis datoteka je prazan");
  return [...po.keys()].sort().map((k) => po.get(k)!);
}
/** hrWaC ima jednu rijec po retku; `<g/>` znaci da ispred sljedece nema razmaka. Izlaz je jedan odlomak po retku, kao JSON. */
export async function* izVertikale(retci: AsyncIterable<string>): AsyncGenerator<string> {
  const cisto = (x: string) => x.replace(/&(lt|gt|quot|apos|amp);/g, (_, k: string) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[k]!);
  let url = "", tekst = "", spoji = true;
  for await (const r of retci) {
    if (r[0] === "<" && !r.includes("\t")) {
      if (r.startsWith("<p ")) { url = cisto(/ url="([^"]*)"/.exec(r)?.[1] ?? ""); tekst = ""; spoji = true; }
      else if (r.startsWith("<g")) spoji = true;
      else if (r.startsWith("</p>")) yield JSON.stringify({ url, text: tekst });
      continue;
    }
    tekst += (spoji ? "" : " ") + cisto(r.slice(0, r.indexOf("\t") < 0 ? undefined : r.indexOf("\t"))); spoji = false;
  }
}

export function izZnanja(r: Red): Dokument | null {
  const tekst = (r.text ?? "").replace(/<\/?s>/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (tekst.length < 500) return null;
  // Zbirka ne prenosi oznaku prava, ali je naslovna stranica repozitorija najcesce nosi.
  const p = /In copyright|Za[sš]ti[cć]eno autorskim pravom|Attribution[\w -]*|Imenovanje[\w -]*|Public domain/i.exec(tekst.slice(0, 4000));
  return { url: r.pdf_url || r.id, naslov: r["dc.title"], autor: r["dc.creator"], izvor: r["dc.source"], prava: p ? p[0].trim() : "nepoznato", tekst };
}

/** Retci jedne cestine datoteke. Redak pripada cestini u kojoj pocinje; prekinuta veza nastavlja se od zadnjeg bajta. */
export async function* retci(url: string, od: number, kraj: number, dohvati: typeof fetch = fetch): AsyncGenerator<string> {
  let gdje = od ? od - 1 : 0, ostatak: Buffer[] = [], preskoci = od > 0, pocetak = gdje, padova = 0;
  for (;;) {
    try {
      const o = await dohvati(url, { headers: { range: `bytes=${gdje}-` } });
      if (o.status === 416) break;
      if (o.status !== 206) throw new Error(`HTTP ${o.status}`);
      for await (const x of o.body as unknown as AsyncIterable<Uint8Array>) {
        padova = 0; let b = Buffer.from(x.buffer, x.byteOffset, x.length);
        for (let n; (n = b.indexOf(10)) >= 0;) {
          const redak = Buffer.concat([...ostatak, b.subarray(0, n)]); ostatak = [];
          gdje += n + 1; b = b.subarray(n + 1);
          if (!preskoci && redak.length) yield redak.toString("utf8");
          preskoci = false; pocetak = gdje;
          if (pocetak >= kraj) return;
        }
        ostatak.push(Buffer.from(b)); gdje += b.length;
      }
      break;
    } catch (e) {
      if (++padova > 6) throw e;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** padova));
    }
  }
  if (!preskoci && ostatak.length) { const r = Buffer.concat(ostatak).toString("utf8"); if (r.trim()) yield r; }
}

type Cestina = { url: string; od: number; kraj: number };
const omotnica = (url: string, n: number) => ({
  byteLength: n,
  async slice(od: number, kraj = n): Promise<ArrayBuffer> {
    for (let i = 1; ; i++) try {
      const o = await fetch(url, { headers: { range: `bytes=${od}-${kraj - 1}` } });
      if (o.status !== 206) throw new Error(`HTTP ${o.status}`);
      const b = await o.arrayBuffer();
      if (b.byteLength !== kraj - od) throw new Error("krnji odgovor");
      return b;
    } catch (e) { if (i > 6) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** i)); }
  },
});
async function velicina(url: string): Promise<number> {
  const g = await fetch(url, { headers: { range: "bytes=0-0" } }), n = Number(g.headers.get("content-range")?.split("/")[1]);
  await g.body?.cancel();
  if (!n) throw new Error("izvor ne daje velicinu datoteke");
  return n;
}
async function* izParqueta(c: Cestina): AsyncGenerator<Red> {
  const { parquetMetadataAsync, parquetReadObjects } = await import("hyparquet"), { compressors } = await import("hyparquet-compressors");
  const file = omotnica(c.url, await velicina(c.url)), metadata = await parquetMetadataAsync(file);
  let red = 0;
  for (const [i, g] of metadata.row_groups.entries()) {
    const n = Number(g.num_rows);
    if (i >= c.od && i < c.kraj) yield* (await parquetReadObjects({ file, metadata, compressors, columns: ["url", "text"], rowStart: red, rowEnd: red + n })) as Red[];
    red += n;
  }
}
async function* parsirani(retci: AsyncIterable<string>): AsyncGenerator<Red> { for await (const r of retci) { let x: Red | null = null; try { x = JSON.parse(r) as Red; } catch { /* krnji redak */ } if (x) yield x; } }

const gotov = (mapa: string) => existsSync(join(mapa, "zbirka.json"));
function zakljuci(p: Pisac, ime: string, mapa: string, c: object, t: number): void {
  const o = { ...p.zavrsi(), sekundi: Math.round((Date.now() - t) / 1000) };
  writeFileSync(join(mapa, "zbirka.json"), JSON.stringify({ zbirka: ime, ...c, ...o }));
  console.log(`${mapa}: ${JSON.stringify(o)}`);
}
export async function uveziDio(ime: string, mapa: string, c: Cestina): Promise<void> {
  const z = ZBIRKE[ime], p = new Pisac(mapa), t = Date.now();
  for await (const r of z.oblik === "parquet" ? izParqueta(c) : parsirani(retci(c.url, c.od, c.kraj))) { const d = z.pretvori(r); if (d) p.dodaj(d); }
  zakljuci(p, ime, mapa, c, t);
}
/** Radnik za tok: prima retke na ulazu i pise jedan dio. */
async function uveziUlaz(ime: string, mapa: string, c: { poznato?: string }): Promise<void> {
  const p = new Pisac(mapa), t = Date.now(), poznato = c.poznato ? Poznato.procitaj(c.poznato) : undefined;
  let potpun = false;
  for await (const r of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    if (r === KRAJ) { potpun = true; continue; }
    let d: Dokument | null = null;
    try { d = ZBIRKE[ime].pretvori(JSON.parse(r) as Red); } catch { /* krnji redak */ }
    if (d && !poznato?.ima(d.url)) p.dodaj(d);
  }
  if (!potpun) throw new Error("ulaz je prekinut"); // krnji dio ne smije izgledati gotov
  zakljuci(p, ime, mapa, c, t);
}
const KRAJ = "#kraj";
/**
 * Stisnuta datoteka se ne moze citati od sredine, pa je citamo jednom, a retke naizmjence dijelimo radnicima.
 * Pri nastavku se gotovi dijelovi samo procitaju i preskoce.
 */
export async function uveziTok(ime: string, korijen: string, retci: AsyncIterable<string>, poDijelu: number, radnika = 3, poznato?: string): Promise<void> {
  if (poznato && !existsSync(poznato)) throw new Error("--poznato: datoteka ne postoji");
  const mapa = (i: number) => join(korijen, ime, String(i).padStart(3, "0"));
  type Radnik = { p: ChildProcess; kraj: Promise<void> };
  let radnici: (Radnik | null)[] = [], n = 0;
  const pokreni = (i: number): Radnik | null => {
    if (gotov(mapa(i))) return null;
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), ime, mapa(i), "--ulaz", JSON.stringify({ dio: i, radnika, poDijelu, poznato })], { stdio: ["pipe", "inherit", "inherit"] });
    const kraj = new Promise<void>((da, ne) => { p.on("error", ne); p.on("exit", (k) => (k ? ne(new Error(`dio ${i} nije uspio (${k})`)) : da())); });
    kraj.catch(() => {}); p.stdin!.on("error", () => {});
    return { p, kraj };
  };
  const zavrsi = async () => { for (const r of radnici) r?.p.stdin!.end(`${KRAJ}\n`); await Promise.all(radnici.map((r) => r?.kraj)); radnici = []; };
  try {
    for await (const r of retci) {
      if (n % (poDijelu * radnika) === 0) { await zavrsi(); radnici = Array.from({ length: radnika }, (_, k) => pokreni(n / poDijelu + k)); }
      const x = radnici[n++ % radnika];
      if (x && !x.p.stdin!.write(`${r}\n`)) await Promise.race([once(x.p.stdin!, "drain"), x.kraj]);
    }
    await zavrsi();
  } finally { for (const r of radnici) r?.p.kill(); }
}
/** Bajtovi cijele datoteke; prekinuta veza nastavlja se od zadnjeg primljenog bajta. */
export async function* bajtovi(url: string, dohvati: typeof fetch = fetch): AsyncGenerator<Uint8Array> {
  let gdje = 0, ukupno = Infinity, padova = 0;
  while (gdje < ukupno) try {
    const o = await dohvati(url, { headers: { range: `bytes=${gdje}-`, "user-agent": "podudarnost-uvoz/0.1" } });
    if (o.status !== 206) throw new Error(`HTTP ${o.status}`);
    ukupno = Number(o.headers.get("content-range")?.split("/")[1]);
    if (!ukupno) throw new Error("izvor ne daje velicinu datoteke");
    for await (const b of o.body as unknown as AsyncIterable<Uint8Array>) { yield b; gdje += b.length; padova = 0; }
  } catch (e) { if (++padova > 6) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** padova)); }
}
async function* izStisnutih(datoteke: string[]): AsyncGenerator<string> {
  for (const url of datoteke) {
    const ulaz = Readable.from(bajtovi(url)), ime = new URL(url).pathname;
    let izlaz: Readable;
    if (ime.endsWith(".bz2")) { // Node ne cita bzip2
      const py = spawn("python3", ["-I", "-c", "import bz2,shutil,sys; shutil.copyfileobj(bz2.open(sys.stdin.buffer), sys.stdout.buffer, 1<<20)"], { stdio: ["pipe", "pipe", "inherit"] });
      izlaz = py.stdout; pipeline(ulaz, py.stdin).catch((e) => izlaz.destroy(e as Error));
    } else { const d = ime.endsWith(".zst") ? createZstdDecompress() : createGunzip(); izlaz = d; pipeline(ulaz, d).catch(() => {}); }
    let greska: Error | null = null;
    izlaz.on("error", (e: Error) => { greska = e; });
    yield* createInterface({ input: izlaz, crlfDelay: Infinity });
    if (greska) throw greska;
  }
}

async function cestine(z: Izvor): Promise<Cestina[]> {
  if (z.oblik === "retci") { const v = await velicina(z.url); return Array.from({ length: z.dijelova }, (_, i) => ({ url: z.url, od: Math.floor((v * i) / z.dijelova), kraj: Math.floor((v * (i + 1)) / z.dijelova) })); }
  const { parquetMetadataAsync } = await import("hyparquet");
  const popis = (await (await fetch(`https://huggingface.co/api/datasets/${z.url}/tree/main/data/hrv_Latn/train`)).json()) as { path: string; size: number }[];
  const datoteke = await Promise.all(popis.filter((x) => x.path.endsWith(".parquet")).map(async (x) => { const url = `${HF}${z.url}/resolve/main/${x.path}`; return { url, skupina: (await parquetMetadataAsync(omotnica(url, x.size))).row_groups.length }; }));
  const korak = Math.ceil(datoteke.reduce((a, d) => a + d.skupina, 0) / z.dijelova);
  return datoteke.flatMap((d) => Array.from({ length: Math.ceil(d.skupina / korak) }, (_, i) => ({ url: d.url, od: i * korak, kraj: Math.min(d.skupina, (i + 1) * korak) })));
}

async function glavno(a: string[]): Promise<void> {
  const [ime, korijen] = a, opcija = (x: string, y: string) => { const i = a.indexOf(x); return i < 0 ? y : a[i + 1]; };
  const z = ZBIRKE[ime];
  if (!z || !korijen) throw new Error(`koristenje: uvezi-zbirku.ts <${Object.keys(ZBIRKE).join("|")}> <mapa>`);
  if (a[2] === "--dio") return uveziDio(ime, korijen, JSON.parse(a[3]) as Cestina);
  if (a[2] === "--ulaz") return uveziUlaz(ime, korijen, JSON.parse(a[3]) as { poznato?: string });
  if (z.oblik === "tok") { const r = izStisnutih(z.datoteke ? await z.datoteke() : [z.url]); return uveziTok(ime, korijen, z.slozi ? z.slozi(r) : r, ime === "hrwac" ? 600_000 : 100_000, 3, opcija("--poznato", "") || undefined); }
  const sve = await cestine(z), samo = opcija("--samo", "").split(",").filter(Boolean).map(Number);
  const mapa = (i: number) => join(korijen, ime, String(i).padStart(3, "0")), red = sve.map((_, i) => i).filter((i) => (!samo.length || samo.includes(i)) && !gotov(mapa(i)));
  let palo = 0;
  await Promise.all(Array.from({ length: Number(opcija("--istodobno", "3")) }, async () => {
    for (let i; (i = red.shift()) !== undefined;)
      if (await new Promise((r) => spawn(process.execPath, [fileURLToPath(import.meta.url), ime, mapa(i!), "--dio", JSON.stringify(sve[i!])], { stdio: "inherit" }).on("exit", r))) palo++;
  }));
  if (palo) throw new Error(`nedovrsenih dijelova: ${palo}; pokreni ponovno, gotovi se preskacu`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await glavno(process.argv.slice(2));
