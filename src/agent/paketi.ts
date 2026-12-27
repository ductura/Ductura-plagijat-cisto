// Paketi: skupljene stranice kao stisnute datoteke koje se sele na drugi disk (npr. Google Drive), pa se ne gomilaju
// na racunalu koje skuplja. U paketu je samo tekst, oko 2 KB po stranici; otisci se racunaju pri spajanju u bazu.
import { createHash, randomBytes } from "node:crypto";
import { closeSync, createReadStream, createWriteStream, existsSync, fstatSync, ftruncateSync, mkdirSync, openSync, readdirSync, readSync, renameSync, rmSync, statfsSync, writeSync } from "node:fs";
import { copyFile, rename, rm, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { constants, createBrotliCompress, createBrotliDecompress } from "node:zlib";

export interface Zapis { url: string; tekst: string; naslov?: string; licenca?: string; procitano: number }
const SIROVO = ".jsonl", GOTOVO = ".jsonl.br";
const zbroj = async (put: string) => { const h = createHash("sha256"); await pipeline(createReadStream(put), h); return h.digest("hex"); };

export class Paketi {
  #mapa: string; #odrediste?: string; #najvise: number; #sada: () => number; #slobodno: (put: string) => number;
  #f = -1; #velicina = 0; #posao: Promise<void> = Promise.resolve();
  /** Zadnja zapreka pri slanju; paket tada ostaje ovdje i salje se ponovno. */
  zapreka: string | undefined;
  poslano = 0;
  constructor(mapa: string, o: { odrediste?: string; najvise?: number; sada?: () => number; slobodno?: (put: string) => number } = {}) {
    this.#mapa = mapa; this.#odrediste = o.odrediste; this.#najvise = o.najvise ?? 100_000_000; this.#sada = o.sada ?? Date.now;
    this.#slobodno = o.slobodno ?? ((p) => { const d = statfsSync(p); return d.bavail * d.bsize; });
    mkdirSync(mapa, { recursive: true });
    this.#otvori();
  }
  get #tekuci(): string { return join(this.#mapa, `tekuci${SIROVO}`); }
  #otvori(): void {
    const f = this.#f = openSync(this.#tekuci, "a+");
    // Prekid usred upisa ostavlja pola retka; ono se odbacuje.
    let kraj = fstatSync(f).size;
    const b = Buffer.alloc(65_536);
    while (kraj > 0) {
      const od = Math.max(0, kraj - b.length), n = readSync(f, b, 0, kraj - od, od), i = b.subarray(0, n).lastIndexOf(10);
      if (i >= 0) { kraj = od + i + 1; break; }
      kraj = od;
    }
    if (kraj !== fstatSync(f).size) ftruncateSync(f, kraj);
    this.#velicina = kraj;
  }
  zapamti(url: string, tekst: string, naslov?: string, licenca?: string): void {
    const b = Buffer.from(JSON.stringify({ url, tekst, naslov, licenca, procitano: this.#sada() } satisfies Zapis) + "\n");
    writeSync(this.#f, b);
    if ((this.#velicina += b.length) >= this.#najvise) this.zakljuci();
  }
  /** Zatvara tekuci paket; stiskanje i slanje idu u pozadini. */
  zakljuci(): void {
    if (!this.#velicina) return;
    closeSync(this.#f);
    renameSync(this.#tekuci, join(this.#mapa, `paket-${new Date(this.#sada()).toISOString().replace(/[-:]|\..*/g, "")}-${randomBytes(3).toString("hex")}${SIROVO}`));
    this.#otvori();
    void this.posalji();
  }
  /** Stisne zakljucene pakete i preseli ih na odrediste. Ovdje se brisu tek kad se procitana kopija podudara. */
  posalji(): Promise<void> { return this.#posao = this.#posao.then(() => this.#posalji()).then(() => { this.zapreka = undefined; }, (g) => { this.zapreka = (g as Error).message; }); }
  async #posalji(): Promise<void> {
    const paketi = (n: string) => readdirSync(this.#mapa).filter((x) => x.startsWith("paket-") && x.endsWith(n)).map((x) => join(this.#mapa, x));
    for (const p of paketi(SIROVO)) {
      const cilj = p.slice(0, -SIROVO.length) + GOTOVO;
      await pipeline(createReadStream(p), createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 6, [constants.BROTLI_PARAM_LGWIN]: 24 } }), createWriteStream(`${cilj}.dio`));
      await rename(`${cilj}.dio`, cilj);
      await rm(p);
    }
    const o = this.#odrediste;
    if (!o) return;
    for (const p of paketi(GOTOVO)) {
      if (!existsSync(o)) throw new Error(`odredište nije dostupno: ${o}`);
      const cilj = join(o, basename(p));
      if (this.#slobodno(o) < (await stat(p)).size + 200_000_000) throw new Error("na odredištu nema mjesta");
      await copyFile(p, `${cilj}.dio`);
      if (await zbroj(p) !== await zbroj(`${cilj}.dio`)) { await rm(`${cilj}.dio`); throw new Error("kopija na odredištu nije ispravna"); }
      await rename(`${cilj}.dio`, cilj);
      rmSync(p);
      this.poslano++;
    }
  }
  async zatvori(): Promise<void> { await this.posalji(); closeSync(this.#f); }
}

export const popisPaketa = (mapa: string): string[] => readdirSync(mapa).filter((x) => x.startsWith("paket-") && x.endsWith(GOTOVO)).sort().map((x) => join(mapa, x));
export async function* citajPaket(put: string): AsyncGenerator<Zapis> {
  const izvor = createReadStream(put), raspakirano = createBrotliDecompress();
  izvor.on("error", (g) => raspakirano.destroy(g)).pipe(raspakirano);
  for await (const r of createInterface({ input: raspakirano, crlfDelay: Infinity })) if (r) yield JSON.parse(r) as Zapis;
}
