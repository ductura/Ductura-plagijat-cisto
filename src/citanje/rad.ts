// Oblik procitanog rada, isti za DOCX, PDF i obican tekst.
import { jeBiljeskaSIzvorom, type Raspon } from "../navodi.ts";
import type { Zapazanje } from "../tekst.ts";

export type RazlogNecitanja = "nepoznat-format" | "zasticena-datoteka" | "ostecena-datoteka" | "prevelika-datoteka" | "preslozena-datoteka" | "bez-teksta";

/** Gdje je dio teksta u izvornoj datoteci. PDF: tocke od donjeg lijevog kuta. */
export type Mjesto =
  | { vrsta: "odlomak"; odlomak: number }
  | { vrsta: "biljeska"; biljeska: string; odlomak: number }
  | { vrsta: "stranica"; stranica: number; x: number; y: number; sirina: number; visina: number };

export interface Dio { pocetak: number; kraj: number; mjesto: Mjesto }

export interface ProcitanRad {
  format: "docx" | "pdf" | "tekst";
  tekst: string;
  /** Dijelovi teksta redom, s mjestom u datoteci. Obican tekst ih nema. */
  dijelovi: Dio[];
  /** Kraj glavnog teksta; iza njega su biljeske. */
  tijeloDo: number;
  blokCitati: Raspon[];
  /** Biljeske koje sadrze samo podatke o izvoru. */
  biljeskeSIzvorom: Raspon[];
  zapazanja: Zapazanje[];
  /** Samo PDF. */
  stranica?: number;
  /** PDF sadrzi skriptu, pa se kao izvornik ne izdaje. */
  skripta?: boolean;
  neprocitaneStranice: number[];
  /** Skenirane stranice s prepoznatim tekstom; u njemu su moguce pogreske. */
  prepoznateStranice?: number[];
}
export interface Izvornik { datoteka: Uint8Array; stranice: number[] }
export type Citanje = { ok: true; rad: ProcitanRad } | { ok: false; razlog: RazlogNecitanja };

export const GRANICE = { bajtova: 60_000_000, dioDatoteke: 80_000_000, stranica: 1500, znakova: 6_000_000,
  /** Raspakirano iz PDF-a, bez slika: jedan dio i ukupno. */
  dioPdfa: 30_000_000, pdfUkupno: 200_000_000,
  /** Citanje jedne datoteke, u zasebnom procesu. */
  vrijemeMs: 60_000, hrpaMb: 1024, memorijaMb: 1536 } as const;
/** Skenirane stranice traju nekoliko sekunda po stranici, pa imaju svoj broj i rok. */
export const SLIKE = { stranica: 40, vrijemeMs: 360_000 } as const;

/** Slaze tekst iz dijelova i pamti gdje je koji. */
export class Slagac {
  private komadi: string[] = [];
  private duljina = 0;
  readonly dijelovi: Dio[] = [];
  readonly blokCitati: Raspon[] = [];
  readonly biljeskeSIzvorom: Raspon[] = [];
  tijeloDo = 0;

  get kraj(): number { return this.duljina; }
  tekst(t: string): void { this.komadi.push(t); this.duljina += t.length; }
  dio(t: string, mjesto: Mjesto): Raspon {
    const od = this.duljina;
    this.tekst(t);
    this.dijelovi.push({ pocetak: od, kraj: this.duljina, mjesto });
    return [od, this.duljina];
  }
  biljeska(t: string, r: Raspon): void {
    if (jeBiljeskaSIzvorom(t)) this.biljeskeSIzvorom.push(r);
  }
  gotovo(): string { return this.komadi.join(""); }
}

const GORNJI = "⁰¹²³⁴⁵⁶⁷⁸⁹";
export const gornjiBroj = (n: string): string => n.replace(/\d/g, (z) => GORNJI[Number(z)]);

// Prosjecne sirine slova u uobicajenim pismima. PDF daje samo sirinu cijelog retka, a "ili" je uze od "mom".
const SIRINE: [RegExp, number][] = [[/[ijl.,:;'|!]/, 27], [/[ tfI()[\]"/-]/, 32], [/r/, 40], [/[sczkvxyJ]/, 48], [/w/, 76], [/m/, 86], [/[MW]/, 90], [/[A-Z]/, 68]];
const sirinaZnaka = new Map<string, number>();
function sirina(t: string): number {
  let s = 0;
  for (const z of t) {
    let w = sirinaZnaka.get(z);
    if (w === undefined) {
      const slovo = z === "đ" ? "d" : z.normalize("NFD")[0];
      sirinaZnaka.set(z, w = SIRINE.find(([r]) => r.test(slovo))?.[1] ?? 55);
    }
    s += w;
  }
  return s;
}

/** Mjesta u datoteci koja pokriva raspon teksta. */
export function mjestaRaspona(rad: ProcitanRad, [od, do_]: Raspon): Dio[] {
  let a = 0, b = rad.dijelovi.length;
  while (a < b) { const s = (a + b) >> 1; if (rad.dijelovi[s].kraj <= od) a = s + 1; else b = s; }
  const out: Dio[] = [];
  for (; a < rad.dijelovi.length && rad.dijelovi[a].pocetak < do_; a++) {
    const d = rad.dijelovi[a];
    const pocetak = Math.max(od, d.pocetak), kraj = Math.min(do_, d.kraj);
    let mjesto = d.mjesto;
    if (mjesto.vrsta === "stranica") {
      // Dio retka: polozaj se racuna iz sirine slova, razmjerno sirini retka.
      const s = (x: number, y: number) => sirina(rad.tekst.slice(x, y)), u = s(d.pocetak, d.kraj) || 1;
      if (pocetak > d.pocetak || kraj < d.kraj) mjesto = { ...mjesto, x: mjesto.x + mjesto.sirina * s(d.pocetak, pocetak) / u, sirina: mjesto.sirina * s(pocetak, kraj) / u };
    }
    out.push({ pocetak, kraj, mjesto });
  }
  return out;
}

/** Pocetak svake stranice PDF-a u tekstu; stranica bez teksta pocinje gdje i sljedeca. */
export function pocetciStranica(rad: ProcitanRad): number[] {
  const od = new Array<number>(rad.stranica ?? 0).fill(rad.tijeloDo);
  for (const { pocetak, mjesto: m } of rad.dijelovi) if (m.vrsta === "stranica" && pocetak < rad.tijeloDo) od[m.stranica - 1] = Math.min(od[m.stranica - 1], pocetak);
  for (let i = od.length - 2; i >= 0; i--) od[i] = Math.min(od[i], od[i + 1]);
  return od;
}
/** Izvornik koji se moze otvoriti na pravoj stranici; samo PDF bez skripte. */
export const izvornikPdf = (rad: ProcitanRad, datoteka: Uint8Array): Izvornik | undefined =>
  rad.format === "pdf" && !rad.skripta ? { datoteka, stranice: pocetciStranica(rad) } : undefined;

// Stariji hrvatski PDF-ovi imaju nasa slova na mjestu zagrada i tilde:
// "op}a i anorganska". Mijenja se samo tekst u kojem je to ocito, znak za znak.
const STARI_ZAPIS: Record<string, string> = { "~": "č", "}": "ć", "{": "š", "|": "đ", "`": "ž", "^": "Č", "]": "Ć", "[": "Š", "\\": "Đ", "@": "Ž" };
export const jeStariZapis = (t: string): boolean =>
  (t.match(/\p{L}[~}{|`]\p{Ll}/gu) ?? []).length >= 5 && !/[čćžšđ]/i.test(t);
export const izStarogZapisa = (t: string): string =>
  t.replace(/(?<=\p{L}|[~}{|`])[~}{|`]|[~}{|`^[\\@](?=\p{Ll})/gu, (z) => STARI_ZAPIS[z]);
