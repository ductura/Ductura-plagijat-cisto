// Zbijeni indeks za velike zbirke (milijarde rijeci): staticne datoteke bez posluzitelja baze.
// Jedan zapis je 4 bajta: 8 bitova otiska i 24 bita rednog broja dokumenta. Ostatak otiska kaze u kojem je pretincu.
// Otisak je niz od tri korijena bez sitnih rijeci, isti niz kojim motor (provjera.ts) prepoznaje i izmijenjen tekst.
// Indeks samo predlaze dokumente; o podudaranju odlucuje motor nad cijelim tekstom.
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, renameSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { korijenRijeci, STOP_RIJECI } from "../parafraza.ts";
import { normalizeWords } from "../plagijat.ts";

/** Upisuje se svaki UZORAK-ti niz, po vrijednosti otiska, pa isti niz u radu i u izvoru uvijek dobije istu odluku. */
export const UZORAK = 3;
export const DIJELOVA = 64, DOKUMENATA = 2 ** 24;
const PROZOR = 100, U_PRETINCU = 16, CEST = 500;

const poznati = new Map<string, [number, number]>();
function hashKorijena(r: string): [number, number] {
  let x = poznati.get(r);
  if (x) return x;
  const k = STOP_RIJECI.has(r) ? "" : korijenRijeci(r);
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < k.length; i++) { const c = k.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
  x = k ? [a >>> 0, b >>> 0] : [0, 0];
  if (poznati.size > 500_000) poznati.clear();
  poznati.set(r, x);
  return x;
}
/** Rijec kako pise u tekstu, s velikim slovima i kvacicama. */
const sirove = new Map<string, [number, number]>();
function hashSirove(r: string): [number, number] {
  let x = sirove.get(r);
  if (!x) {
    if (sirove.size > 500_000) sirove.clear();
    sirove.set(r, x = hashKorijena(normalizeWords(r, true)[0] ?? ""));
  }
  return x;
}
const mijesaj = (h: number): number => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };

/** Otisak: `v` (32 bita) bira pretinac, `n` (8 bitova) ostaje u zapisu. */
export interface Niz { v: number; n: number; mjesto: number }
export const nizovi = (tekst: string, uzorak = UZORAK): Niz[] => nizoviRijeci(normalizeWords(tekst, true), uzorak);
function nizoviRijeci(r: string[], uzorak: number, hash = hashKorijena): Niz[] {
  const izlaz: Niz[] = [];
  let a1 = 0, a2 = 0, b1 = 0, b2 = 0, m1 = 0, m2 = 0, n = 0;
  for (let i = 0; i < r.length; i++) {
    const [a, b] = hash(r[i]);
    if (!a && !b) continue;
    if (++n >= 3) {
      const h = mijesaj(Math.imul(Math.imul(a1, 31) + a2, 0x2545f491) + a | 0);
      if (h % uzorak === 0) izlaz.push({ v: mijesaj(Math.imul(Math.imul(b1, 37) + b2, 0x6c078965) + b | 0), n: h >>> 24, mjesto: m1 });
    }
    a1 = a2; b1 = b2; m1 = m2; a2 = a; b2 = b; m2 = i;
  }
  return izlaz;
}

const RUB = 40;
/**
 * Dijelovi izvora koji s radom dijele barem jedan niz, sa cetrdesetak rijeci sa svake strane. Knjiga od sto tisuca rijeci
 * tako se svede na nekoliko odlomaka prije skupe usporedbe. Ovdje se gleda svaki niz, ne samo uzorak.
 */
export function zajednickiDijelovi(nizoviRada: ReadonlySet<number>, tekst: string): string {
  // Lagano citanje: puna priprema teksta (tekst.ts) ide tek nad dijelovima koji ostanu.
  const rijeci: string[] = [], mjesta: number[] = [], dijelovi: [number, number][] = [];
  for (const m of tekst.matchAll(/[\p{L}\p{N}\p{M}\p{Cf}]+/gu)) { rijeci.push(m[0]); mjesta.push(m.index); }
  for (const { v, n, mjesto } of nizoviRijeci(rijeci, 1, hashSirove)) {
    if (!nizoviRada.has(v * 256 + n)) continue;
    const od = Math.max(0, mjesto - RUB), do_ = Math.min(rijeci.length, mjesto + RUB), z = dijelovi.at(-1);
    if (z && od <= z[1]) z[1] = do_; else dijelovi.push([od, do_]);
  }
  return dijelovi.map(([a, b]) => tekst.slice(mjesta[a], mjesta[b - 1] + rijeci[b - 1].length)).join("\n\n");
}
export const skupNizova = (tekst: string): Set<number> => new Set(nizovi(tekst, 1).map((x) => x.v * 256 + x.n));

export interface Opis { inacica: 1; bitova: number; dokumenata: number; zapisa: number; dijelovi: number[] }

/** Gradi indeks: zapisi idu u 64 privremene datoteke po otisku, a svaka se na kraju slozi zasebno, pa memorija ne raste sa zbirkom. */
export class Graditelj {
  #mapa: string; #f: number[]; #b: Uint32Array[]; #u = new Uint32Array(DIJELOVA); #n = new Float64Array(DIJELOVA); #dokumenata = 0;
  constructor(mapa: string, medjuspremnik = 32_768) {
    mkdirSync(this.#mapa = mapa, { recursive: true });
    this.#f = Array.from({ length: DIJELOVA }, (_, i) => openSync(join(mapa, `dio-${i}.priv`), "w"));
    this.#b = Array.from({ length: DIJELOVA }, () => new Uint32Array(medjuspremnik * 2));
  }
  #isprazni(d: number): void { writeSync(this.#f[d], this.#b[d], 0, this.#u[d] * 4); this.#u[d] = 0; }
  /** Vraca redni broj dokumenta. */
  dodaj(tekst: string): number {
    const id = this.#dokumenata++;
    if (id >= DOKUMENATA) throw new Error("indeks je pun: otvori novi");
    const vec = new Set<number>();
    for (const { v, n } of nizovi(tekst)) {
      const kljuc = v * 256 + n;
      if (vec.has(kljuc)) continue;
      vec.add(kljuc);
      const d = v >>> 26, b = this.#b[d];
      b[this.#u[d]++] = v; b[this.#u[d]++] = n * DOKUMENATA + id;
      this.#n[d]++;
      if (this.#u[d] === b.length) this.#isprazni(d);
    }
    return id;
  }
  zavrsi(): Opis {
    const zapisa = this.#n.reduce((a, x) => a + x, 0), bitova = Math.min(26, Math.max(0, Math.round(Math.log2(Math.max(1, zapisa / DIJELOVA / U_PRETINCU)))));
    for (let d = 0; d < DIJELOVA; d++) {
      this.#isprazni(d); closeSync(this.#f[d]);
      const priv = join(this.#mapa, `dio-${d}.priv`), n = this.#n[d], sirovo = readFileSync(priv), p = new Uint32Array(sirovo.buffer, sirovo.byteOffset, n * 2);
      const pretinaca = 2 ** bitova, kraj = new Uint32Array(pretinaca + 1), zapisi = new Uint32Array(n), pretinac = (v: number) => (bitova ? (v << 6) >>> (32 - bitova) : 0);
      for (let i = 0; i < n; i++) kraj[pretinac(p[2 * i]) + 1]++;
      for (let i = 1; i <= pretinaca; i++) kraj[i] += kraj[i - 1];
      const mjesto = kraj.slice();
      for (let i = 0; i < n; i++) zapisi[mjesto[pretinac(p[2 * i])]++] = p[2 * i + 1];
      for (let i = 0; i < pretinaca; i++) zapisi.subarray(kraj[i], kraj[i + 1]).sort();
      const f = openSync(join(this.#mapa, `dio-${d}.idx`), "w");
      writeSync(f, kraj); if (n) writeSync(f, zapisi);
      closeSync(f); rmSync(priv);
    }
    const opis: Opis = { inacica: 1, bitova, dokumenata: this.#dokumenata, zapisa, dijelovi: [...this.#n] };
    writeFileSync(join(this.#mapa, "opis.novo"), JSON.stringify(opis)); renameSync(join(this.#mapa, "opis.novo"), join(this.#mapa, "opis.json"));
    return opis;
  }
}

export interface Kandidat { dokument: number; pogodaka: number; tezina: number; mjesto: number }

/**
 * Svaki dio rada prvo dobiva svoj najbolji dokument, zatim svaki svoj drugi. Bez toga odlomak iz zakona ili natjecaja,
 * koji stoji u stotinama dokumenata, zauzme sva mjesta i istisne izvor slabije podudarnog odlomka.
 */
export function poDijelovima<T extends Kandidat>(k: T[], najvise: number, poDijelu: number): T[] {
  const broj = new Map<number, number>();
  return k.sort((a, b) => b.tezina - a.tezina || a.dokument - b.dokument)
    .map((x) => { const d = Math.floor(x.mjesto / PROZOR), red = broj.get(d) ?? 0; broj.set(d, red + 1); return { x, red }; })
    .filter((y) => y.red < poDijelu).sort((a, b) => a.red - b.red).slice(0, najvise).map((y) => y.x);
}

/** Dokumenti s barem dva niza u istih stotinjak rijeci rada; rijedak niz vrijedi vise. `nadeno` ide redom kroz rad. */
export function bodovi(nadeno: readonly { mjesto: number; dokumenti: ArrayLike<number> }[], cest: number, najvise: number, poDijelu: number, modul = 2 ** 32): Kandidat[] {
  const mjesta = new Map<number, { mjesto: number; tezina: number }[]>();
  for (const { mjesto, dokumenti: s } of nadeno) {
    if (!s.length || s.length > cest) continue;
    const x = { mjesto, tezina: Math.log2((2 * cest) / s.length) };
    for (let i = 0; i < s.length; i++) { const id = s[i] % modul, m = mjesta.get(id); if (m) m.push(x); else mjesta.set(id, [x]); }
  }
  const izlaz: Kandidat[] = [];
  for (const [dokument, p] of mjesta) {
    if (p.length < 2) continue;
    const g: Kandidat = { dokument, pogodaka: 0, tezina: 0, mjesto: 0 };
    for (let a = 0, b = 0, t = 0; b < p.length; b++) {
      t += p[b].tezina;
      while (p[b].mjesto - p[a].mjesto > PROZOR) t -= p[a++].tezina;
      if (b > a && t > g.tezina) { g.pogodaka = b - a + 1; g.tezina = t; g.mjesto = p[a].mjesto; }
    }
    if (g.pogodaka) izlaz.push(g);
  }
  return poDijelovima(izlaz, najvise, poDijelu);
}

export class VelikiIndeks {
  readonly opis: Opis;
  #mapa: string; #f = new Map<number, number>();
  constructor(mapa: string) {
    if (!existsSync(join(mapa, "opis.json"))) throw new Error(`${mapa}: indeks nije dovrsen`);
    this.#mapa = mapa;
    this.opis = JSON.parse(readFileSync(join(mapa, "opis.json"), "utf8")) as Opis;
    if (this.opis.inacica !== 1) throw new Error("nepoznata inacica indeksa");
  }
  #citaj(d: number, od: number, n: number): Uint32Array {
    let f = this.#f.get(d);
    if (f === undefined) this.#f.set(d, f = openSync(join(this.#mapa, `dio-${d}.idx`), "r"));
    const b = new Uint32Array(n);
    if (n && readSync(f, b, 0, n * 4, od * 4) !== n * 4) throw new Error(`dio-${d}.idx je krnji`);
    return b;
  }
  #dokumenti(v: number, n: number): Uint32Array {
    const { bitova } = this.opis, d = v >>> 26, p = bitova ? (v << 6) >>> (32 - bitova) : 0;
    const [od, kraj] = this.#citaj(d, p, 2), z = this.#citaj(d, 2 ** bitova + 1 + od, kraj - od);
    // Zapisi u pretincu slozeni su po vrijednosti, pa su oni s istim ostatkom otiska zajedno.
    let a = 0, b = z.length;
    while (a < b) { const s = (a + b) >> 1; if (z[s] < n * DOKUMENATA) a = s + 1; else b = s; }
    for (b = a; b < z.length && z[b] >>> 24 === n;) b++;
    return z.subarray(a, b);
  }
  /** Dokumenti koji s radom dijele barem dva niza u istih stotinjak rijeci, po dijelu rada najvise `poDijelu`. */
  kandidati(rad: string, najvise = 60, poDijelu = 3): Kandidat[] {
    const vec = new Set<number>(), nadeno: { mjesto: number; dokumenti: ArrayLike<number> }[] = [];
    for (const { v, n, mjesto } of nizovi(rad)) {
      if (vec.has(v * 256 + n)) continue;
      vec.add(v * 256 + n);
      nadeno.push({ mjesto, dokumenti: this.#dokumenti(v, n) });
    }
    return bodovi(nadeno, CEST, najvise, poDijelu, DOKUMENATA);
  }
  zatvori(): void { for (const f of this.#f.values()) closeSync(f); this.#f.clear(); }
}
