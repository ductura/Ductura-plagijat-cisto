// Uvozi gotovu zbirku tekstova u ormar (src/zbirke/ormar.ts), u dijelovima koji se mogu prekinuti i nastaviti.
//   node alati/uvezi-zbirku.ts <znanje|finepdfs|fineweb|classla> <mapa> [--istodobno 3] [--samo 0,1]
// Izvorna datoteka se ne sprema: cita se s interneta u hodu.
import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import { createGunzip } from "node:zlib";
import { Pisac, type Dokument } from "../src/zbirke/ormar.ts";

type Red = Record<string, string>;
/** `retci`: JSONL koji se dijeli po bajtovima. `parquet`: dijeli se po skupinama redaka. `gz`: jedan tok, dijelovi nastaju redom. */
interface Izvor { oblik: "retci" | "parquet" | "gz"; url: string; dijelova: number; pretvori: (r: Red) => Dokument | null }
const HF = "https://huggingface.co/datasets/";
export const ZBIRKE: Record<string, Izvor> = {
  znanje: { oblik: "retci", dijelova: 24, url: `${HF}procesaur/znanje/resolve/main/dabar_hr.jsonl`, pretvori: izZnanja },
  finepdfs: { oblik: "parquet", dijelova: 60, url: "HuggingFaceFW/finepdfs", pretvori: sWeba },
  fineweb: { oblik: "parquet", dijelova: 80, url: "HuggingFaceFW/fineweb-2", pretvori: sWeba },
  classla: { oblik: "gz", dijelova: 40, url: "https://www.clarin.si/repository/xmlui/bitstream/handle/11356/2079/CLASSLA-web.hr.2.0.jsonl.gz?sequence=14&isAllowed=y", pretvori: sWeba },
};
export function sWeba(r: Red): Dokument | null {
  const tekst = (r.text ?? "").trim();
  return tekst.length < 300 || !/^https?:/.test(r.url ?? "") ? null : { url: r.url, ...(r.title ? { naslov: r.title } : {}), tekst };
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
/** Stisnuta datoteka se ne moze citati od sredine: gotovi dijelovi se pri nastavku samo procitaju i preskoce. */
export async function uveziTok(ime: string, korijen: string, retci: AsyncIterable<string>, poDijelu: number): Promise<void> {
  let p: Pisac | null = null, n = 0, t = Date.now();
  const mapa = (i: number) => join(korijen, ime, String(i).padStart(3, "0"));
  const kraj = () => { const i = Math.floor((n - 1) / poDijelu); if (p) zakljuci(p, ime, mapa(i), { od: i * poDijelu, kraj: n }, t); p = null; };
  for await (const r of retci) {
    if (n % poDijelu === 0) { if (n) kraj(); const m = mapa(n / poDijelu); t = Date.now(); if (!gotov(m)) p = new Pisac(m); }
    n++;
    if (!p) continue;
    let d: Dokument | null = null;
    try { d = ZBIRKE[ime].pretvori(JSON.parse(r) as Red); } catch { /* krnji redak */ }
    if (d) (p as Pisac).dodaj(d);
  }
  if (n) kraj();
}
async function* izGz(url: string): AsyncGenerator<string> {
  const o = await fetch(url);
  if (!o.ok || !o.body) throw new Error(`HTTP ${o.status}`);
  yield* createInterface({ input: Readable.fromWeb(o.body as never).pipe(createGunzip()), crlfDelay: Infinity });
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
  if (z.oblik === "gz") return uveziTok(ime, korijen, izGz(z.url), 100_000);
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
