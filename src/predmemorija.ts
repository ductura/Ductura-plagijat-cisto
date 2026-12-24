// Predmemorija embeddinga, jedanaesti krug, izvan produkcije.
// Isti odlomak provjerava se više puta: prema više kandidata, u više
// krugova, kod ponovne predaje. Vektor se računa jednom po hashu
// normalizirane rečenice. LRU s granicom, ključ je SHA-256 hash, pa
// sadržaj teksta ne ostaje u ključu. U produkciji ovo je tablica
// vektora uz rad, ovdje samo memorija procesa.

import { createHash } from "node:crypto";
import type { Vektor } from "./semantika.ts";

export function hashRecenice(recenica: string): string {
  const normalizirana = recenica.toLowerCase().replace(/\s+/g, " ").trim();
  return createHash("sha256").update(normalizirana).digest("hex");
}

export class PredmemorijaVektora {
  #mapa = new Map<string, Vektor>();
  #granica: number;
  pogodaka = 0;
  promasaja = 0;

  constructor(granica = 50000) {
    this.#granica = granica;
  }

  get velicina(): number {
    return this.#mapa.size;
  }

  dohvati(recenica: string): Vektor | undefined {
    const kljuc = hashRecenice(recenica);
    const v = this.#mapa.get(kljuc);
    if (v === undefined) {
      this.promasaja++;
      return undefined;
    }
    // LRU: pogodak pomiče unos na kraj.
    this.#mapa.delete(kljuc);
    this.#mapa.set(kljuc, v);
    this.pogodaka++;
    return v;
  }

  spremi(recenica: string, vektor: Vektor): void {
    const kljuc = hashRecenice(recenica);
    this.#mapa.delete(kljuc);
    this.#mapa.set(kljuc, vektor);
    while (this.#mapa.size > this.#granica) {
      const najstariji = this.#mapa.keys().next().value;
      if (najstariji === undefined) break;
      this.#mapa.delete(najstariji);
    }
  }

  // Rečenice razdvoji na spremljene i nove, nove grupiraj u batch
  // veličine koju model najbrže obrađuje (mjerenje u bench/brzina-11).
  razdvoji(recenice: string[], velicinaBatcha = 32): {
    vektori: (Vektor | undefined)[];
    batchovi: { indeksi: number[]; recenice: string[] }[];
  } {
    const vektori: (Vektor | undefined)[] = recenice.map((r) => this.dohvati(r));
    const batchovi: { indeksi: number[]; recenice: string[] }[] = [];
    let trenutni: { indeksi: number[]; recenice: string[] } = { indeksi: [], recenice: [] };
    vektori.forEach((v, i) => {
      if (v !== undefined) return;
      trenutni.indeksi.push(i);
      trenutni.recenice.push(recenice[i]);
      if (trenutni.recenice.length >= velicinaBatcha) {
        batchovi.push(trenutni);
        trenutni = { indeksi: [], recenice: [] };
      }
    });
    if (trenutni.recenice.length) batchovi.push(trenutni);
    return { vektori, batchovi };
  }
}

// Vektori za popis rečenica uz predmemoriju, šesnaesti krug.
// Duplikati unutar istog popisa računaju se jednom: prije je svaki
// duplikat bio promašaj jer se predmemorija puni tek nakon batcha,
// pa je rad s ponovljenim rečenicama plaćao embedding više puta.
// embedBatch prima popis rečenica i vraća vektore istim redom.
export async function vektoriUzPredmemoriju(
  pred: PredmemorijaVektora,
  recenice: string[],
  embedBatch: (popis: string[]) => Promise<Vektor[]>,
  velicinaBatcha = 8,
): Promise<Vektor[]> {
  const jedinstvene: string[] = [];
  const indeksJedinstvene = new Map<string, number>();
  const preslikavanje = recenice.map((r) => {
    const kljuc = hashRecenice(r);
    let i = indeksJedinstvene.get(kljuc);
    if (i === undefined) {
      i = jedinstvene.length;
      indeksJedinstvene.set(kljuc, i);
      jedinstvene.push(r);
    }
    return i;
  });
  const { vektori, batchovi } = pred.razdvoji(jedinstvene, velicinaBatcha);
  for (const b of batchovi) {
    const lista = await embedBatch(b.recenice);
    b.indeksi.forEach((idx, k) => {
      vektori[idx] = lista[k];
      pred.spremi(jedinstvene[idx], lista[k]);
    });
  }
  return preslikavanje.map((i) => vektori[i] as Vektor);
}
