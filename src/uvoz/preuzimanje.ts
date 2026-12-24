// Radovi iz Dabra uz osobu za racunalom. Repozitoriji traze potvrdu da datoteku
// preuzima covjek, pa je preuzima covjek u svojem pregledniku. Program slaze
// popis dopustenih radova i prepoznaje preuzete datoteke; stranice repozitorija
// ne otvara, ne klika i ne koristi prijavu ni kolacice osobe.
import { mkdir, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { procitajRad } from "../citanje/index.ts";
import { dozvolaIzvora } from "./dozvola.ts";
import { citajKatalog, type Mreza } from "./katalog.ts";
import type { StavkaPopisa } from "./mapa.ts";
import { adreseTeksta } from "./uvoz.ts";

const POPIS = "popis.json", STRANICA = "preuzmi.html";
const NAJVISE_BAJTOVA = 60_000_000;

export async function popisDabra(mreza: Mreza, o: { od: string; broj: number; najviseStranica?: number; host?: string }): Promise<StavkaPopisa[]> {
  const out = new Map<string, StavkaPopisa>();
  for await (const { zapisi } of citajKatalog("dabar", mreza, { od: o.od, najviseStranica: o.najviseStranica ?? 10 })) {
    for (const z of zapisi) {
      const d = dozvolaIzvora(z.prava ?? []), [adresa] = adreseTeksta(z), oznaka = /:([a-z0-9]+)_(\d+)$/i.exec(z.identifikator);
      if (!d.ok || !adresa || !oznaka || (o.host && new URL(adresa).host !== o.host)) continue;
      out.set(z.identifikator, {
        datoteka: `${oznaka[1]}-${oznaka[2]}.pdf`, id: z.identifikator, naslov: z.naslov, autori: z.autori.join("; ") || undefined, godina: z.godina,
        poveznica: adresa.replace(/\/FILE0$/, ""), licenca: z.prava!.find((p) => dozvolaIzvora([p]).ok)!,
      });
      if (out.size >= o.broj) return [...out.values()];
    }
  }
  return [...out.values()];
}

const slova = (t: string) => t.normalize("NFKD").toLowerCase().replace(/đ/g, "d").replace(/[^\p{L}\d]/gu, "");
/** Rad ciji su naslov i prezime prvog autora na pocetku teksta. Dva moguca rada su nepoznato. */
export function prepoznaj(tekst: string, cekaju: readonly StavkaPopisa[]): StavkaPopisa | null {
  const pocetak = slova(tekst.slice(0, 6000));
  const moguci = cekaju.filter((s) => {
    const naslov = slova(s.naslov.replace(/\s*:\s*(?:završni|diplomski|specijalistički|doktorski)\s+rad.*$/iu, "")), prezime = slova((s.autori ?? "").split(/[,;]/)[0]);
    return naslov.length >= 12 && prezime !== "" && pocetak.includes(naslov) && pocetak.includes(prezime);
  });
  return moguci.length === 1 ? moguci[0] : null;
}

export async function ucitajPopis(mapa: string): Promise<StavkaPopisa[]> {
  try { return JSON.parse(await readFile(join(mapa, POPIS), "utf8")); }
  catch (g) { if ((g as NodeJS.ErrnoException).code === "ENOENT") return []; throw g; }
}
export async function imena(mapa: string): Promise<Set<string>> { return new Set(await readdir(mapa).catch(() => [])); }

/** Novi se zapisi dodaju, a postojeci i vec preuzete datoteke ostaju. */
export async function spremiPopis(mapa: string, novi: readonly StavkaPopisa[]): Promise<StavkaPopisa[]> {
  await mkdir(mapa, { recursive: true });
  const svi = [...new Map([...novi, ...await ucitajPopis(mapa)].map((s) => [s.id, s])).values()];
  await writeFile(join(mapa, POPIS), JSON.stringify(svi, null, 2) + "\n");
  return svi;
}

const html = (t: string) => t.replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`);
export async function spremiStranicu(mapa: string, popis: readonly StavkaPopisa[]): Promise<string> {
  const ima = await imena(mapa), cekaju = popis.filter((s) => !ima.has(s.datoteka)), put = join(mapa, STRANICA);
  await writeFile(put, `<!doctype html><html lang="hr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Radovi za preuzimanje</title>
<style>body{font:16px/1.5 Georgia,serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#22221f;background:#fcfbf7}li{margin:0 0 1rem}a{color:inherit}small{display:block}</style>
<h1>Radovi za preuzimanje</h1><p>Preuzeto ${popis.length - cekaju.length} od ${popis.length}. Otvorite rad, potvrdite da ste čovjek ako stranica to traži i spremite PDF. Osvježite ovu stranicu za novo stanje.</p>
<ol>${cekaju.map((s) => `<li><a href="${html(s.poveznica)}/FILE0" target="_blank" rel="noreferrer">${html(s.naslov)}</a><small>${html([s.autori, s.godina].filter(Boolean).join(", "))}, <a href="${html(s.poveznica)}" target="_blank" rel="noreferrer">stranica rada</a></small></li>`).join("\n")}</ol></html>
`);
  return put;
}

export interface Pregled { spremljeno: StavkaPopisa[]; neprepoznato: string[] }
/**
 * Jedan prolaz kroz mapu preuzimanja. Gledaju se samo PDF-ovi noviji od `od`;
 * prepoznati se kopira, a izvorna datoteka ostaje netaknuta.
 */
export async function pokupi(preuzimanja: string, mapa: string, od: number, videno: Set<string>): Promise<Pregled> {
  const popis = await ucitajPopis(mapa), r: Pregled = { spremljeno: [], neprepoznato: [] };
  for (const ime of await readdir(preuzimanja)) {
    if (!/\.pdf$/i.test(ime)) continue;
    const put = join(preuzimanja, ime), s = await stat(put).catch(() => null);
    const oznaka = `${ime}:${s?.size}:${s?.mtimeMs}`;
    if (!s?.isFile() || s.size === 0 || s.size > NAJVISE_BAJTOVA || s.ctimeMs < od || videno.has(oznaka)) continue;
    const b = await readFile(put);
    // Preglednik jos pise: sljedeci prolaz.
    if ((await stat(put).catch(() => null))?.mtimeMs !== s.mtimeMs || b.length !== s.size) continue;
    videno.add(oznaka);
    const ima = await imena(mapa), c = await procitajRad(b);
    const rad = c.ok ? prepoznaj(c.rad.tekst, popis.filter((x) => !ima.has(x.datoteka))) : null;
    if (!rad) { r.neprepoznato.push(ime); continue; }
    const cilj = join(mapa, rad.datoteka);
    await writeFile(`${cilj}.dio`, b);
    await rename(`${cilj}.dio`, cilj);
    r.spremljeno.push(rad);
  }
  return r;
}
