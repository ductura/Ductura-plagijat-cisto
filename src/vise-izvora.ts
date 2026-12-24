// Miješanje izvora, izvan produkcije. Rad prepisan iz više izvora
// ne vidi se usporedbom s jednim izvorom: svaka rečenica rada
// dodjeljuje se najboljem izvoru iznad praga, pa se pokrivenost
// zbraja po izvorima. Rečenica s dvama gotovo jednakim izvorima
// označava se kao dvosmislena, jer je možda opća tvrdnja.
// Sličnost nije plagijat. Nastavnik odlučuje.
import { kosinus, type Vektor } from "./semantika.ts";

export interface IzvorVektora {
  id: string;
  vektori: Vektor[];
}

export interface DodjelaRecenice {
  indeks: number;
  izvorId: string | null;
  slicnost: number;
  drugiIzvorId: string | null;
  drugaSlicnost: number;
  dvosmisleno: boolean;
}

export interface SegmentIzvora {
  izvorId: string;
  odRecenice: number;
  doRecenice: number;
  prosjecnaSlicnost: number;
}

export interface RezultatViseIzvora {
  dodjele: DodjelaRecenice[];
  pokrivenostUkupno: number; // udio rečenica dodijeljenih nekom izvoru
  pokrivenostPoIzvoru: Record<string, number>;
  brojIzvora: number;
  segmenti: SegmentIzvora[];
  dvosmislenih: number;
}

export function dodijeliIzvore(
  vektoriRada: Vektor[],
  izvori: IzvorVektora[],
  opcije: { prag?: number; margina?: number } = {},
): RezultatViseIzvora {
  const prag = opcije.prag ?? 0.75;
  const margina = opcije.margina ?? 0.03;
  const dodjele: DodjelaRecenice[] = vektoriRada.map((v, i) => {
    const poIzvoru = izvori.map((iz) => ({
      id: iz.id,
      s: iz.vektori.length ? Math.max(...iz.vektori.map((u) => kosinus(v, u))) : 0,
    })).sort((x, y) => y.s - x.s);
    const prvi = poIzvoru[0], drugi = poIzvoru[1];
    const dodijeljen = prvi && prvi.s >= prag;
    return {
      indeks: i,
      izvorId: dodijeljen ? prvi.id : null,
      slicnost: prvi ? Math.round(prvi.s * 1000) / 1000 : 0,
      drugiIzvorId: drugi ? drugi.id : null,
      drugaSlicnost: drugi ? Math.round(drugi.s * 1000) / 1000 : 0,
      dvosmisleno: Boolean(dodijeljen && drugi && drugi.s >= prag &&
        prvi.s - drugi.s < margina),
    };
  });

  const ukupno = vektoriRada.length || 1;
  const poIzvoru: Record<string, number> = {};
  for (const d of dodjele) {
    if (d.izvorId) poIzvoru[d.izvorId] = (poIzvoru[d.izvorId] ?? 0) + 1;
  }
  for (const k of Object.keys(poIzvoru)) {
    poIzvoru[k] = Math.round(poIzvoru[k] / ukupno * 1000) / 1000;
  }

  const segmenti: SegmentIzvora[] = [];
  for (const d of dodjele) {
    if (!d.izvorId) continue;
    const zadnji = segmenti[segmenti.length - 1];
    if (zadnji && zadnji.izvorId === d.izvorId &&
        d.indeks - zadnji.doRecenice <= 2) {
      const n = zadnji.doRecenice - zadnji.odRecenice + 1;
      zadnji.prosjecnaSlicnost =
        Math.round((zadnji.prosjecnaSlicnost * n + d.slicnost) / (n + 1) * 1000) / 1000;
      zadnji.doRecenice = d.indeks;
    } else {
      segmenti.push({
        izvorId: d.izvorId, odRecenice: d.indeks, doRecenice: d.indeks,
        prosjecnaSlicnost: d.slicnost,
      });
    }
  }

  const dodijeljenih = dodjele.filter((d) => d.izvorId).length;
  return {
    dodjele,
    pokrivenostUkupno: Math.round(dodijeljenih / ukupno * 1000) / 1000,
    pokrivenostPoIzvoru: poIzvoru,
    brojIzvora: Object.keys(poIzvoru).length,
    segmenti,
    dvosmislenih: dodjele.filter((d) => d.dvosmisleno).length,
  };
}

// ------------------------------------------------------------------
// Ponderirana procjena udjela po izvoru, sedmi krug. Brojanje
// rečenica precjenjuje kratke rečenice: rad sastavljen od tri
// izvora i vlastitog teksta mjeri se riječima. Svaka rečenica nosi
// svoju duljinu u riječima, dvosmislene se dijele po pola između
// dvaju izvora umjesto da pripadnu prvom, a ostatak je vlastiti
// ili neprepoznat dio. Zbroj udjela i ostatka je 1.
export interface PonderiraniUdjeli {
  udioPoIzvoru: Record<string, number>; // udio riječi rada
  udioVlastiti: number;                  // nedodijeljene riječi
  udioDvosmislen: number;                // riječi s dvama izvorima
  rijeciUkupno: number;
  recenicaPoIzvoru: Record<string, number>;
}

export function ponderiraniUdjeli(
  rezultat: RezultatViseIzvora,
  rijeciPoRecenici: number[],
): PonderiraniUdjeli {
  const ukupno = rijeciPoRecenici.reduce((s, x) => s + x, 0) || 1;
  const rijeciPoIzvoru: Record<string, number> = {};
  const recenicaPoIzvoru: Record<string, number> = {};
  let vlastite = 0, dvosmislene = 0;
  for (const d of rezultat.dodjele) {
    const rijeci = rijeciPoRecenici[d.indeks] ?? 0;
    if (!d.izvorId) { vlastite += rijeci; continue; }
    recenicaPoIzvoru[d.izvorId] = (recenicaPoIzvoru[d.izvorId] ?? 0) + 1;
    if (d.dvosmisleno && d.drugiIzvorId) {
      dvosmislene += rijeci;
      rijeciPoIzvoru[d.izvorId] = (rijeciPoIzvoru[d.izvorId] ?? 0) + rijeci / 2;
      rijeciPoIzvoru[d.drugiIzvorId] =
        (rijeciPoIzvoru[d.drugiIzvorId] ?? 0) + rijeci / 2;
    } else {
      rijeciPoIzvoru[d.izvorId] = (rijeciPoIzvoru[d.izvorId] ?? 0) + rijeci;
    }
  }
  const r3 = (x: number) => Math.round(x / ukupno * 1000) / 1000;
  const udioPoIzvoru: Record<string, number> = {};
  for (const [k, v] of Object.entries(rijeciPoIzvoru)) udioPoIzvoru[k] = r3(v);
  return {
    udioPoIzvoru,
    udioVlastiti: r3(vlastite),
    udioDvosmislen: r3(dvosmislene),
    rijeciUkupno: ukupno,
    recenicaPoIzvoru,
  };
}
