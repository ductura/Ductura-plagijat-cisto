// Jedan indeks spojen iz svih dijelova. Isti pretinci iz svih dijelova stoje jedan do drugoga, pa jedan niz iz rada
// trazi jedno citanje, i kad indeks nije na racunalu. Zapis je 4 bajta: 4 bita otiska i 28 bitova rednog broja.
import { closeSync, mkdirSync, openSync, readFileSync, renameSync, statSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { Citac } from "./arhiva.ts";
import { bodovi, DIJELOVA, DOKUMENATA, nizovi, type Kandidat, type Opis } from "./indeks.ts";

const SVIH = 2 ** 28, U_CITANJU = 64;
/** Niz koji je u vise dokumenata ne govori odakle je tekst. */
const CEST = 5000;
export interface OpisVelikog { inacica: 1; bitova: number; zapisa: number; dokumenata: number; dijelovi: { dio: string; prvi: number; dokumenata: number; uvezeno: number }[] }

/** Spaja indekse dijelova iz `korijen` u mapu `cilj`. Jedan od 64 odsjecka je u memoriji odjednom. */
export function spojiIndekse(korijen: string, dijelovi: readonly string[], cilj: string, bitova = 13): OpisVelikog {
  const opisi = dijelovi.map((d) => JSON.parse(readFileSync(join(korijen, d, "indeks", "opis.json"), "utf8")) as Opis);
  let prvi = 0, zapisa = 0;
  const popis = dijelovi.map((dio, i) => { const x = { dio, prvi, dokumenata: opisi[i].dokumenata, uvezeno: Math.round(statSync(join(korijen, dio, "indeks", "opis.json")).mtimeMs) }; prvi += x.dokumenata; return x; });
  if (prvi > SVIH) throw new Error("previse dokumenata za jedan indeks");
  mkdirSync(cilj, { recursive: true });
  const skupina = 2 ** (bitova + 4), fk = openSync(join(cilj, "kraj.bin"), "w");
  for (let d = 0; d < DIJELOVA; d++) {
    const ulaz = opisi.map((o, i) => { const b = readFileSync(join(korijen, dijelovi[i], "indeks", `dio-${d}.idx`)), sve = new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), p = 2 ** o.bitova; return { bitova: o.bitova, kraj: sve.subarray(0, p + 1), z: sve.subarray(p + 1), prvi: popis[i].prvi }; });
    // Dio s manje pretinaca ne zna u koji manji pretinac zapis ide, pa ga upisuje u svaki moguci.
    const prodi = (radi: (s: number, zapis: number) => void): void => {
      for (const u of ulaz) for (let p = 0; p < u.kraj.length - 1; p++) for (let i = u.kraj[p]; i < u.kraj[p + 1]; i++) {
        const z = u.z[i], zapis = ((z >>> 24 & 15) * SVIH + (z % DOKUMENATA) + u.prvi), visi = z >>> 28;
        if (u.bitova >= bitova) radi((p >>> (u.bitova - bitova)) * 16 + visi, zapis);
        else for (let k = 0, n = 2 ** (bitova - u.bitova); k < n; k++) radi((p * n + k) * 16 + visi, zapis);
      }
    };
    const kraj = new Uint32Array(skupina + 1);
    prodi((s) => { kraj[s + 1]++; });
    for (let i = 1; i <= skupina; i++) kraj[i] += kraj[i - 1];
    const mjesto = kraj.slice(), z = new Uint32Array(kraj[skupina]);
    prodi((s, x) => { z[mjesto[s]++] = x; });
    for (let i = 0; i < skupina; i++) z.subarray(kraj[i], kraj[i + 1]).sort();
    const f = openSync(join(cilj, `dio-${d}.idx`), "w");
    for (let i = 0; i < z.length; i += 2 ** 26) writeSync(f, z.subarray(i, i + 2 ** 26)); // jedan upis ne smije prijeci 2 GB
    closeSync(f); writeSync(fk, kraj); zapisa += z.length;
  }
  closeSync(fk);
  const opis: OpisVelikog = { inacica: 1, bitova, zapisa, dokumenata: prvi, dijelovi: popis };
  writeFileSync(join(cilj, "opis.novo"), JSON.stringify(opis)); renameSync(join(cilj, "opis.novo"), join(cilj, "opis.json"));
  return opis;
}

export class SpojeniIndeks {
  readonly opis: OpisVelikog; #kraj: Uint32Array; #c: Citac; #put: string;
  private constructor(opis: OpisVelikog, kraj: Uint32Array, c: Citac, put: string) { this.opis = opis; this.#kraj = kraj; this.#c = c; this.#put = put; }
  /** `opis.json` i `kraj.bin` (oko 34 MB) moraju biti na racunalu; zapisi mogu ostati u arhivi. */
  static otvori(korijen: string, put: string, c: Citac): SpojeniIndeks {
    const opis = JSON.parse(readFileSync(join(korijen, put, "opis.json"), "utf8")) as OpisVelikog, b = readFileSync(join(korijen, put, "kraj.bin"));
    if (opis.inacica !== 1 || b.length !== DIJELOVA * (2 ** (opis.bitova + 4) + 1) * 4) throw new Error(`${put}: spojeni indeks nije cijel`);
    return new SpojeniIndeks(opis, new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), c, put);
  }
  async #dokumenti(v: number, n: number): Promise<number[]> {
    const { bitova } = this.opis, d = v >>> 26, s = ((v << 6) >>> (32 - bitova)) * 16 + (n >>> 4), k = d * (2 ** (bitova + 4) + 1) + s;
    const od = this.#kraj[k], broj = this.#kraj[k + 1] - od;
    if (!broj) return [];
    const b = await this.#c.citaj(`${this.#put}/dio-${d}.idx`, od * 4, broj * 4), izlaz: number[] = [];
    for (let i = 0; i < broj; i++) { const z = b.readUInt32LE(i * 4); if (z >>> 28 === (n & 15)) izlaz.push(z % SVIH); }
    return izlaz;
  }
  async kandidati(rad: string, najvise: number, poDijelu: number): Promise<Kandidat[]> {
    const jedinstveni = new Map(nizovi(rad).reverse().map((x) => [x.v * 256 + x.n, x])), svi = [...jedinstveni.values()].sort((a, b) => a.mjesto - b.mjesto);
    const nadeno: number[][] = new Array(svi.length);
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(U_CITANJU, svi.length) }, async () => { while (i < svi.length) { const k = i++; nadeno[k] = await this.#dokumenti(svi[k].v, svi[k].n); } }));
    return bodovi(svi.map((x, k) => ({ mjesto: x.mjesto, dokumenti: nadeno[k] })), CEST, najvise, poDijelu);
  }
  /** Dio i redni broj u njemu. */
  gdje(dokument: number): { dio: string; dokument: number } {
    const p = this.opis.dijelovi;
    let a = 0, b = p.length - 1;
    while (a < b) { const s = (a + b + 1) >> 1; if (p[s].prvi <= dokument) a = s; else b = s - 1; }
    return { dio: p[a].dio, dokument: dokument - p[a].prvi };
  }
}
