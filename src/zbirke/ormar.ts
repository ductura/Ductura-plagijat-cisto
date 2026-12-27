// Jedan dio velike zbirke na disku: stisnuti tekstovi, mjesto svakog dokumenta i zbijeni indeks (indeks.ts).
// Dio je gotov tek kad postoji indeks/opis.json, pa se prekinut uvoz prepozna i ponovi samo za taj dio.
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, writeSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { constants, zstdCompressSync, zstdDecompressSync } from "node:zlib";
import { Citac, type Arhiva } from "./arhiva.ts";
import { SpojeniIndeks } from "./veliki.ts";
import { Graditelj, poDijelovima, VelikiIndeks, type Kandidat } from "./indeks.ts";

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

export const VELIKI = "veliki";
const zadano = (rad: string): number => Math.min(300, Math.max(40, Math.round(rad.length / 250)));

/**
 * Zbirke ispod jedne mape (npr. znanje/000, finepdfs/001). S mapom `veliki` trazi se po spojenom indeksu, pa na racunalu
 * moraju biti samo ona dva mala popisa iz nje; bez nje svaki dio mora imati svoj indeks. Tekst u oba slucaja moze ostati u arhivi.
 */
export class Ormar {
  #dijelovi = new Map<string, VelikiIndeks>(); #uvezeno = new Map<string, number>(); #veliki?: SpojeniIndeks; #c: Citac;
  constructor(korijen: string, arhiva?: Arhiva) {
    this.#c = new Citac(korijen, arhiva);
    if (existsSync(join(korijen, VELIKI, "opis.json"))) {
      this.#veliki = SpojeniIndeks.otvori(korijen, VELIKI, this.#c);
      for (const d of this.#veliki.opis.dijelovi) this.#uvezeno.set(d.dio, d.uvezeno);
    } else for (const dio of dovrseniDijelovi(korijen)) {
      this.#dijelovi.set(dio, new VelikiIndeks(join(korijen, dio, "indeks")));
      this.#uvezeno.set(dio, statSync(join(korijen, dio, "indeks", "opis.json")).mtimeMs);
    }
  }
  get dokumenata(): number { return this.#veliki?.opis.dokumenata ?? [...this.#dijelovi.values()].reduce((a, d) => a + d.opis.dokumenata, 0); }
  /** Koliko je dokumenata iz koje zbirke, za prikaz opsega provjere. */
  opseg(): { zbirka: string; dokumenata: number }[] {
    const z = new Map<string, number>(), dodaj = (dio: string, n: number) => { const ime = dio.split("/")[0]; z.set(ime, (z.get(ime) ?? 0) + n); };
    if (this.#veliki) for (const d of this.#veliki.opis.dijelovi) dodaj(d.dio, d.dokumenata);
    else for (const [dio, d] of this.#dijelovi) dodaj(dio, d.opis.dokumenata);
    return [...z].map(([zbirka, dokumenata]) => ({ zbirka, dokumenata }));
  }
  get dijelova(): number { return this.#veliki?.opis.dijelovi.length ?? this.#dijelovi.size; }
  async kandidati(rad: string, najvise = zadano(rad), poDijelu = 5): Promise<Nalaz[]> {
    if (this.#veliki) return (await this.#veliki.kandidati(rad, najvise, poDijelu)).map((k) => ({ ...k, ...this.#veliki!.gdje(k.dokument) }));
    const sve: Nalaz[] = [];
    for (const [dio, d] of this.#dijelovi) for (const k of d.kandidati(rad, najvise, poDijelu)) sve.push({ ...k, dio });
    return poDijelovima(sve, najvise, poDijelu);
  }
  async dokument(dio: string, i: number): Promise<Dokument & { uvezeno: number }> {
    const m = await this.#c.citaj(`${dio}/mjesta.bin`, i * MJESTO, MJESTO), b = await this.#c.citaj(`${dio}/tekst.zst`, m.readDoubleLE(0), m.readUInt32LE(8));
    return { ...(JSON.parse(zstdDecompressSync(b).toString("utf8").split("\n")[m.readUInt32LE(12)]) as Dokument), uvezeno: this.#uvezeno.get(dio) ?? 0 };
  }
  zatvori(): void { this.#c.zatvori(); for (const d of this.#dijelovi.values()) d.zatvori(); }
}
/** Dijelovi kojima je indeks dovrsen. */
export const dovrseniDijelovi = (korijen: string): string[] => readdirSync(korijen, { recursive: true, encoding: "utf8" }).sort()
  .filter((p) => /[\\/]indeks[\\/]opis\.json$/.test(p)).map((p) => p.replace(/[\\/]indeks[\\/]opis\.json$/, "").replaceAll("\\", "/")).filter((d) => existsSync(join(korijen, d, "mjesta.bin")));

/** Arhiva se zadaje okolinom, da kljuc ne prolazi kroz naredbeni redak. */
export const otvoriOrmar = (mapa: string): Ormar => new Ormar(mapa, process.env.ZBIRKE_ARHIVA ? { adresa: process.env.ZBIRKE_ARHIVA, kljuc: process.env.ZBIRKE_KLJUC } : undefined);

const NAZIVI: Record<string, string> = { znanje: "Radovi iz hrvatskih repozitorija (ZNANJE)", wikipedija: "Hrvatska Wikipedija", finepdfs: "Hrvatski PDF-ovi s interneta (FinePDFs)", fineweb: "Hrvatske web-stranice (FineWeb-2)", classla: "Hrvatske web-stranice (CLASSLA-web)", hrwac: "Hrvatske web-stranice (hrWaC)", hplt: "Hrvatske web-stranice (HPLT)", skupljeno: "Hrvatske web-stranice (vlastiti skupljač)", literatura: "Izvori otvoreni u ranijim provjerama" };
const broj = new Intl.NumberFormat("hr-HR");
export const opisOpsega = (o: ReturnType<Ormar["opseg"]>): string[] => o.map((x) => `${NAZIVI[x.zbirka.replace(/[-_\d].*$/, "")] ?? x.zbirka}: ${broj.format(x.dokumenata)} dokumenata`);
