// Rezervna kopija stranice iz javne arhive Common Crawl, kad je izvorna stranica nestala ili ne radi.
// Arhiva se ne moze pretrazivati po tekstu, pa ne sluzi za trazenje izvora, nego samo za vec poznatu adresu.
// Ne treba lokalna baza: imenik izdanja sortiran je po adresi, pa se trazi binarno, po nekoliko kilobajta.
// robots.txt arhive zabranjuje obilazak, ali izrijekom dopusta preuzimanje ("you are welcome to download our data via https").
import { gunzipSync } from "node:zlib";

const OSNOVA = "https://data.commoncrawl.org/", KORAK = 262_144, REDAK = 8_192, NAJVISE_BAJTOVA = 20_000_000, PAUZA_MS = 1000;
/** Raspon bajtova datoteke arhive i njezina ukupna velicina. */
export type Raspon = (put: string, od?: number, duljina?: number) => Promise<{ bajtovi: Uint8Array; ukupno: number }>;
export interface Snimka { bajtovi: Uint8Array; snimljeno: string }

export class ArhivaOdbila extends Error {}
const httpRaspon: Raspon = async (put, od, duljina) => {
  const r = await fetch(OSNOVA + put, { headers: { "user-agent": "podudarnost-uvoz/0.1", ...(od === undefined ? {} : { range: `bytes=${od}-${od + duljina! - 1}` }) }, signal: AbortSignal.timeout(30_000) });
  if (r.status !== (od === undefined ? 200 : 206)) {
    await r.body?.cancel();
    if ([403, 429, 503].includes(r.status)) throw new ArhivaOdbila(`arhiva: ${r.status}`);
    throw new Error(`arhiva: ${r.status}`);
  }
  const bajtovi = new Uint8Array(await r.arrayBuffer());
  return { bajtovi, ukupno: Number(r.headers.get("content-range")?.split("/")[1] ?? bajtovi.length) };
};

/** Kljuc adrese kakav koristi imenik: hr,srce,hrcak)/clanak/1 */
export function kljucArhive(url: string): string {
  const u = new URL(url), put = u.pathname.replace(/(.)\/$/, "$1"), upit = u.search.slice(1).split("&").filter(Boolean).sort().join("&");
  return `${u.hostname.replace(/^www\d*\./, "").split(".").reverse().join(",")})${put}${upit && `?${upit}`}`.toLowerCase();
}

export class Arhiva {
  #raspon: Raspon;
  #izdanja?: Promise<string[]>;
  #red: Promise<unknown> = Promise.resolve();
  #odbila = false;
  #pauza: number;
  constructor(raspon: Raspon = httpRaspon, pauza = PAUZA_MS) { this.#raspon = raspon; this.#pauza = pauza; }

  /** Zadnja uspjesna snimka iz tri najnovija izdanja, ili nista. Trazi se jedna po jedna adresa. */
  dohvati(url: string): Promise<Snimka | undefined> {
    const r = this.#red.then(() => this.#dohvati(url));
    this.#red = r.catch(() => {});
    return r;
  }
  async #citaj(...a: Parameters<Raspon>): ReturnType<Raspon> {
    if (this.#odbila) throw new ArhivaOdbila("arhiva je odbila zahtjev");
    try { return await this.#raspon(...a); }
    catch (g) { if (g instanceof ArhivaOdbila) this.#odbila = true; throw g; }
    finally { await new Promise((r) => setTimeout(r, this.#pauza)); }
  }
  async #dohvati(url: string): Promise<Snimka | undefined> {
    let izdanja: string[];
    try { izdanja = await this.izdanja(); } catch (g) { this.#izdanja = undefined; throw g; }
    const kljuc = kljucArhive(url);
    for (const izdanje of izdanja) {
      const s = await this.#snimka(`cc-index/collections/${izdanje}/indexes/`, kljuc);
      if (!s) continue;
      const { bajtovi } = await this.#citaj(s.filename, Number(s.offset), Number(s.length));
      const tijelo = izWarca(gunzipSync(bajtovi, { maxOutputLength: NAJVISE_BAJTOVA }));
      if (tijelo) return { bajtovi: tijelo, snimljeno: `${s.kad.slice(0, 4)}-${s.kad.slice(4, 6)}-${s.kad.slice(6, 8)}` };
    }
    return undefined;
  }
  izdanja(): Promise<string[]> { return this.#izdanja ??= this.#citaj("cc-index/collections/index.html").then(({ bajtovi }) =>
    [...new Set(tekst(bajtovi).match(/CC-MAIN-\d{4}-\d\d(?!\d)/g) ?? [])].sort().reverse().slice(0, 3)); }
  /**
   * Adrese hrvatskih stranica jedne domene (npr. "hr") iz imenika izdanja. Susjedni blokovi citaju se jednim zahtjevom,
   * pa cijela drzavna domena stane u nekoliko desetaka zahtjeva. Same stranice se ne preuzimaju.
   */
  async *adrese(izdanje: string, domena: string, najvise = 16_000_000): AsyncGenerator<string[]> {
    const mapa = `cc-index/collections/${izdanje}/indexes/`, imenik = `${mapa}cluster.idx`, od = await this.#mjesto(imenik, `${domena},`), do_ = await this.#mjesto(imenik, `${domena}-`);
    const redci: string[] = [];
    // `do_` je iza prvog retka sljedece domene, pa se visak odbacuje po kljucu.
    for (let i = od.od; i < do_.do_ + REDAK; i += najvise) redci.push(tekst((await this.#citaj(imenik, i, Math.min(najvise, do_.do_ + REDAK - i))).bajtovi));
    const svi = redci.join("").split("\n").slice(0, -1), prvi = svi.findLastIndex((x) => x < `${domena},`);
    const blokovi = svi.slice(Math.max(0, prvi)).filter((x, i) => i === 0 || x.startsWith(`${domena},`)).map((x) => { const [, d, a, n] = x.split("\t"); return { d, a: Number(a), n: Number(n) }; });
    for (let i = 0; i < blokovi.length;) {
      const p = blokovi[i]; let kraj = p.a + p.n; i++;
      while (i < blokovi.length && blokovi[i].d === p.d && blokovi[i].a === kraj && kraj + blokovi[i].n - p.a <= najvise) kraj += blokovi[i++].n;
      const cdx = gunzipSync((await this.#citaj(mapa + p.d, p.a, kraj - p.a)).bajtovi).toString("utf8"), izlaz: string[] = [];
      for (const z of cdx.split("\n")) {
        if (!z.startsWith(`${domena},`)) continue;
        const o = JSON.parse(z.slice(z.indexOf("{"))) as { url: string; status: string; languages?: string };
        if (o.status === "200" && o.languages?.split(",").includes("hrv")) izlaz.push(o.url);
      }
      yield izlaz;
    }
  }
  /** Raspon imenika u kojem pocinje cilj; `od` je uvijek pocetak retka koji nije iza cilja. */
  async #mjesto(imenik: string, cilj: string): Promise<{ od: number; do_: number }> {
    let od = 0, do_ = (await this.#citaj(imenik, 0, 1)).ukupno;
    while (do_ - od > KORAK) {
      const sredina = od + Math.floor((do_ - od) / 2), t = tekst((await this.#citaj(imenik, sredina, REDAK)).bajtovi), a = t.indexOf("\n") + 1, b = t.indexOf("\n", a);
      if (a === 0 || b < 0) throw new Error("neocekivan imenik arhive");
      if (t.slice(a, b) < cilj) od = sredina + a; else do_ = sredina;
    }
    return { od, do_ };
  }
  async #snimka(mapa: string, kljuc: string): Promise<{ filename: string; offset: string; length: string; kad: string } | undefined> {
    const imenik = `${mapa}cluster.idx`, cilj = `${kljuc} `, { od, do_ } = await this.#mjesto(imenik, cilj);
    const redci = tekst((await this.#citaj(imenik, od, do_ - od + 2 * REDAK)).bajtovi).split("\n").slice(0, -1), i = redci.findLastIndex((r) => r < cilj);
    // Ista adresa moze poceti u jednom bloku i nastaviti se u sljedecem.
    const blokovi = redci.slice(Math.max(0, i), i + 1).concat(redci.slice(i + 1).filter((r) => r.startsWith(cilj)));
    const snimke = [];
    for (const r of blokovi) {
      const [, datoteka, pocetak, duljina] = r.split("\t");
      const cdx = gunzipSync((await this.#citaj(mapa + datoteka, Number(pocetak), Number(duljina))).bajtovi).toString("utf8");
      for (const z of cdx.split("\n")) if (z.startsWith(cilj)) snimke.push({ kad: z.slice(cilj.length, cilj.length + 14), ...JSON.parse(z.slice(cilj.length + 15)) });
    }
    return snimke.filter((s) => s.status === "200" && !s.truncated && Number(s.length) <= NAJVISE_BAJTOVA).at(-1);
  }
}

const tekst = (b: Uint8Array) => Buffer.from(b).toString("latin1");
/** Zapis je: zaglavlje WARC-a, zaglavlje HTTP-a, sadrzaj. Arhiva sadrzaj sprema raspakiran. */
function izWarca(z: Buffer): Uint8Array | undefined {
  const warc = z.indexOf("\r\n\r\n"), http = z.indexOf("\r\n\r\n", warc + 4);
  if (warc < 0 || http < 0) return undefined;
  const duljina = Number(/^content-length:\s*(\d+)/im.exec(z.toString("latin1", 0, warc))?.[1]);
  return z.subarray(http + 4, duljina ? warc + 4 + duljina : undefined);
}
