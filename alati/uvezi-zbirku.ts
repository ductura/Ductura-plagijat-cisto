// Uvozi gotovu zbirku tekstova u ormar (src/zbirke/ormar.ts), u dijelovima koji se mogu prekinuti i nastaviti.
//   node alati/uvezi-zbirku.ts znanje <mapa> [--dijelova 9] [--istodobno 3] [--samo 0,1]
// Izvorna datoteka se ne sprema: cita se s interneta u hodu.
import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Pisac, type Dokument } from "../src/zbirke/ormar.ts";

type Red = Record<string, string>;
export const ZBIRKE: Record<string, { url: string; pretvori: (r: Red) => Dokument | null }> = {
  znanje: { url: "https://huggingface.co/datasets/procesaur/znanje/resolve/main/dabar_hr.jsonl", pretvori: izZnanja },
};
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

export async function uveziDio(ime: string, mapa: string, od: number, kraj: number): Promise<void> {
  const z = ZBIRKE[ime], p = new Pisac(mapa), t = Date.now();
  let losih = 0;
  for await (const r of retci(z.url, od, kraj)) {
    let d: Dokument | null = null;
    try { d = z.pretvori(JSON.parse(r) as Red); } catch { losih++; }
    if (d) p.dodaj(d);
  }
  const o = { ...p.zavrsi(), losih, sekundi: Math.round((Date.now() - t) / 1000) };
  writeFileSync(join(mapa, "zbirka.json"), JSON.stringify({ zbirka: ime, od, kraj, ...o }));
  console.log(`${mapa}: ${JSON.stringify(o)}`);
}

async function glavno(a: string[]): Promise<void> {
  const [ime, korijen] = a, opcija = (x: string, y: string) => { const i = a.indexOf(x); return i < 0 ? y : a[i + 1]; };
  if (!ZBIRKE[ime] || !korijen) throw new Error(`koristenje: uvezi-zbirku.ts <${Object.keys(ZBIRKE).join("|")}> <mapa>`);
  if (a[2] === "--dio") return uveziDio(ime, korijen, Number(a[3]), Number(a[4]));
  const g = await fetch(ZBIRKE[ime].url, { headers: { range: "bytes=0-0" } }), velicina = Number(g.headers.get("content-range")?.split("/")[1]);
  await g.body?.cancel();
  if (!velicina) throw new Error("izvor ne daje velicinu datoteke");
  const n = Number(opcija("--dijelova", "9")), samo = opcija("--samo", "").split(",").filter(Boolean).map(Number);
  const red = Array.from({ length: n }, (_, i) => i).filter((i) => (!samo.length || samo.includes(i)) && !existsSync(join(korijen, ime, String(i).padStart(2, "0"), "zbirka.json")));
  let palo = 0;
  await Promise.all(Array.from({ length: Number(opcija("--istodobno", "3")) }, async () => {
    for (let i; (i = red.shift()) !== undefined;) {
      const mapa = join(korijen, ime, String(i).padStart(2, "0"));
      const kod = await new Promise((r) => spawn(process.execPath, [fileURLToPath(import.meta.url), ime, mapa, "--dio", String(Math.floor(velicina * i / n)), String(Math.floor(velicina * (i + 1) / n))], { stdio: "inherit" }).on("exit", r));
      if (kod) palo++;
    }
  }));
  if (palo) throw new Error(`nedovrsenih dijelova: ${palo}; pokreni ponovno, gotovi se preskacu`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await glavno(process.argv.slice(2));
