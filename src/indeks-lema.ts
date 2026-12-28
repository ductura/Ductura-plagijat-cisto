// Eksperiment. Analizator izvana daje leme i raspon [pocetak, kraj) u UTF-16
// izvornog dokumenta. ID vrijedi unutar jedne instance, ne između ustanova.
// Pozivatelj iz ovlaštenog konteksta bira ustanovu i dopuštene dokumente.
export interface TokenLeme { lema: string; pocetak: number; kraj: number }
export interface OdlomakLema {
  ustanova: string;
  dokument: string;
  odlomak: number;
  tokeni: readonly TokenLeme[];
}
interface Položaj { id: number; pocetak: number; kraj: number }
export interface KandidatLema {
  dokument: string;
  odlomak: number;
  bodovi: number;
  mjesta: Položaj[];
}
interface Zapis { dokument: string; odlomak: number; duljina: number }

function oblik(lema: string): string {
  const x = lema.trim().normalize("NFC").toLowerCase();
  if (!x || x === "_") throw new Error("Nedostaje lema analizatora");
  return x;
}

export class IndeksLema {
  #ustanova: string;
  #rjecnik = new Map<string, number>();
  #poLemi = new Map<number, Map<Zapis, Položaj[]>>();
  #odlomci = new Set<string>();
  #rijeci = 0;

  constructor(ustanova: string) {
    if (!ustanova?.trim()) throw new Error("Nedostaje ustanova");
    this.#ustanova = ustanova;
  }

  #provjeri(ustanova: string) {
    if (ustanova !== this.#ustanova) throw new Error("Pogrešna ustanova");
  }

  dodaj({ ustanova, dokument, odlomak, tokeni }: OdlomakLema): void {
    this.#provjeri(ustanova);
    if (!dokument?.trim() || !Number.isSafeInteger(odlomak) || odlomak < 0 || !tokeni.length)
      throw new Error("Neispravan odlomak");
    const kljuc = JSON.stringify([dokument, odlomak]);
    if (this.#odlomci.has(kljuc)) throw new Error("Odlomak već postoji");
    // Validacija cijelog odlomka prije promjene rječnika i statistike.
    let doSada = 0;
    const stavke = Array.from(tokeni, ({ lema, pocetak, kraj }) => {
      if (!Number.isSafeInteger(pocetak) || !Number.isSafeInteger(kraj) || pocetak < doSada || kraj <= pocetak)
        throw new Error("Neispravan položaj");
      doSada = kraj;
      return { lema: oblik(lema), pocetak, kraj };
    });
    const zapis = { dokument, odlomak, duljina: stavke.length };
    this.#odlomci.add(kljuc);
    this.#rijeci += zapis.duljina;
    for (const { lema, pocetak, kraj } of stavke) {
      let id = this.#rjecnik.get(lema);
      if (id === undefined) {
        id = this.#rjecnik.size + 1;
        this.#rjecnik.set(lema, id);
        this.#poLemi.set(id, new Map());
      }
      const popis = this.#poLemi.get(id)!;
      if (!popis.has(zapis)) popis.set(zapis, []);
      popis.get(zapis)!.push({ id, pocetak, kraj });
    }
  }

  // BM25 po odlomku, svaki različit pojam upita samo jednom.
  // Bodovi služe izboru kandidata, ne izračunu postotka podudarnosti.
  trazi(ustanova: string, leme: readonly string[], limit = 20): KandidatLema[] {
    this.#provjeri(ustanova);
    if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("Neispravan limit");
    const n = this.#odlomci.size;
    if (!n) return [];
    const prosjek = this.#rijeci / n, k1 = 1.2, b = 0.75;
    const bodovi = new Map<Zapis, number>();
    const popisi: Map<Zapis, Položaj[]>[] = [];
    for (const lema of new Set(leme.map(oblik))) {
      const id = this.#rjecnik.get(lema);
      if (id === undefined) continue;
      const popis = this.#poLemi.get(id)!;
      popisi.push(popis);
      const idf = Math.log1p((n - popis.size + 0.5) / (popis.size + 0.5));
      for (const [z, mjesta] of popis) {
        const tf = mjesta.length;
        const bm25 = idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * z.duljina / prosjek));
        bodovi.set(z, (bodovi.get(z) ?? 0) + bm25);
      }
    }
    return [...bodovi].sort(([x, a], [y, c]) => c - a ||
      (x.dokument === y.dokument ? x.odlomak - y.odlomak : x.dokument < y.dokument ? -1 : 1))
      .slice(0, limit).map(([z, bodovi]) => ({
        dokument: z.dokument, odlomak: z.odlomak, bodovi,
        mjesta: popisi.flatMap((p) => p.get(z) ?? []).sort((a, b) => a.pocetak - b.pocetak).map((m) => ({ ...m })),
      }));
  }
}
