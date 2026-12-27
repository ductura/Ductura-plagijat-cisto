// Jedan dio velike zbirke na disku: stisnuti tekstovi, mjesto svakog dokumenta i zbijeni indeks (indeks.ts).
// Dio je gotov tek kad postoji indeks/opis.json, pa se prekinut uvoz prepozna i ponovi samo za taj dio.
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, rmSync, statSync, writeFileSync, writeSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { constants, zstdCompressSync, zstdDecompressSync } from "node:zlib";
import { Graditelj, VelikiIndeks, type Kandidat } from "./indeks.ts";

export interface Dokument { url: string; naslov?: string; autor?: string; izvor?: string; prava?: string; tekst: string }

const BLOK = 1_000_000, MJESTO = 16; // mjesto: pocetak bloka (8 B), duljina bloka (4 B), redak u bloku (4 B)

export class Pisac {
  #mapa: string; #f: number; #g: Graditelj; #blok: string[] = []; #znakova = 0; #pocetak = 0; #mjesta: Buffer[] = []; #vec = new Set<string>();
  rijeci = 0; dokumenata = 0; ponovljenih = 0;
  constructor(mapa: string) {
    rmSync(mapa, { recursive: true, force: true });
    mkdirSync(this.#mapa = mapa, { recursive: true });
    this.#f = openSync(join(mapa, "tekst.zst"), "w");
    this.#g = new Graditelj(join(mapa, "indeks"));
  }
  dodaj(d: Dokument): void {
    const otisak = createHash("sha1").update(d.tekst).digest("base64").slice(0, 16);
    if (this.#vec.has(otisak)) { this.ponovljenih++; return; }
    this.#vec.add(otisak);
    this.#g.dodaj(d.tekst); this.dokumenata++; this.rijeci += d.tekst.split(/\s+/).length;
    const r = JSON.stringify(d);
    this.#blok.push(r);
    if ((this.#znakova += r.length) >= BLOK) this.#isprazni();
  }
  #isprazni(): void {
    if (!this.#blok.length) return;
    const b = zstdCompressSync(Buffer.from(this.#blok.join("\n")), { params: { [constants.ZSTD_c_compressionLevel]: 9 } });
    writeSync(this.#f, b);
    const m = Buffer.alloc(MJESTO * this.#blok.length);
    for (let i = 0; i < this.#blok.length; i++) { m.writeDoubleLE(this.#pocetak, i * MJESTO); m.writeUInt32LE(b.length, i * MJESTO + 8); m.writeUInt32LE(i, i * MJESTO + 12); }
    this.#mjesta.push(m); this.#pocetak += b.length; this.#blok = []; this.#znakova = 0;
  }
  zavrsi(): { dokumenata: number; rijeci: number; ponovljenih: number; zapisa: number } {
    this.#isprazni(); closeSync(this.#f);
    writeFileSync(join(this.#mapa, "mjesta.bin"), Buffer.concat(this.#mjesta));
    return { dokumenata: this.dokumenata, rijeci: this.rijeci, ponovljenih: this.ponovljenih, zapisa: this.#g.zavrsi().zapisa };
  }
}

export interface Nalaz extends Kandidat { dio: string }

/** Arhiva na daljinu: ondje su isti dijelovi pod istim putanjama. Kljuc ide samo toj adresi, ne i posluziteljima na koje ona preusmjeri. */
export interface Arhiva { adresa: string; kljuc?: string; dohvati?: typeof fetch }

/** Svi gotovi dijelovi ispod jedne mape (npr. znanje/000, finepdfs/001). Na disku moraju biti indeks i mjesta.bin; tekst moze ostati u arhivi. */
export class Ormar {
  #dijelovi = new Map<string, { indeks: VelikiIndeks; mapa: string; uvezeno: number }>(); #arhiva?: Arhiva;
  constructor(korijen: string, arhiva?: Arhiva) {
    this.#arhiva = arhiva;
    for (const p of readdirSync(korijen, { recursive: true, encoding: "utf8" }).sort()) if (/(^|[\\/])indeks[\\/]opis\.json$/.test(p)) {
      const dio = p.replace(/[\\/]?indeks[\\/]opis\.json$/, "").replaceAll("\\", "/"), mapa = join(korijen, dio), mjesta = join(mapa, "mjesta.bin");
      if (existsSync(mjesta)) this.#dijelovi.set(dio, { indeks: new VelikiIndeks(join(mapa, "indeks")), mapa, uvezeno: statSync(mjesta).mtimeMs });
    }
  }
  get dokumenata(): number { return [...this.#dijelovi.values()].reduce((a, d) => a + d.indeks.opis.dokumenata, 0); }
  get dijelova(): number { return this.#dijelovi.size; }
  kandidati(rad: string, najvise = 60, poDijelu = 3): Nalaz[] {
    const sve: Nalaz[] = [], broj = new Map<number, number>();
    for (const [dio, d] of this.#dijelovi) for (const k of d.indeks.kandidati(rad, najvise, poDijelu)) sve.push({ ...k, dio });
    return sve.sort((a, b) => b.tezina - a.tezina).filter((k) => { const m = Math.floor(k.mjesto / 100), n = broj.get(m) ?? 0; broj.set(m, n + 1); return n < poDijelu; }).slice(0, najvise);
  }
  async dokument(dio: string, i: number): Promise<Dokument & { uvezeno: number }> {
    const { mapa, uvezeno } = this.#dijelovi.get(dio)!, m = Buffer.alloc(MJESTO), fm = openSync(join(mapa, "mjesta.bin"), "r");
    try { if (readSync(fm, m, 0, MJESTO, i * MJESTO) !== MJESTO) throw new Error(`nema dokumenta ${dio}/${i}`); } finally { closeSync(fm); }
    const b = await this.#blok(dio, mapa, m.readDoubleLE(0), m.readUInt32LE(8));
    return { ...(JSON.parse(zstdDecompressSync(b).toString("utf8").split("\n")[m.readUInt32LE(12)]) as Dokument), uvezeno };
  }
  async #blok(dio: string, mapa: string, od: number, n: number): Promise<Buffer> {
    const put = join(mapa, "tekst.zst");
    if (existsSync(put)) {
      const b = Buffer.alloc(n), f = openSync(put, "r");
      try { if (readSync(f, b, 0, n, od) !== n) throw new Error(`${put} je krnji`); } finally { closeSync(f); }
      return b;
    }
    if (!this.#arhiva) throw new Error("tekst nije na disku, a arhiva nije zadana");
    const { adresa, kljuc, dohvati = fetch } = this.#arhiva;
    const o = await dohvati(`${adresa}/${dio}/tekst.zst`, { headers: { range: `bytes=${od}-${od + n - 1}`, ...(kljuc && { authorization: `Bearer ${kljuc}` }) } });
    if (o.status !== 206) { await o.body?.cancel(); throw new Error(`arhiva: HTTP ${o.status}`); }
    const b = Buffer.from(await o.arrayBuffer());
    if (b.length !== n) throw new Error("arhiva: krnji odgovor");
    return b;
  }
  zatvori(): void { for (const d of this.#dijelovi.values()) d.indeks.zatvori(); }
}

/** Arhiva se zadaje okolinom, da kljuc ne prolazi kroz naredbeni redak. */
export const otvoriOrmar = (mapa: string): Ormar => new Ormar(mapa, process.env.ZBIRKE_ARHIVA ? { adresa: process.env.ZBIRKE_ARHIVA, kljuc: process.env.ZBIRKE_KLJUC } : undefined);
