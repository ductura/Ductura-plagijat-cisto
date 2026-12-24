// Spajanje podudaranja rečenica u odlomke, izvan produkcije.
//
// Semantički sloj vraća parove rečenica. Nastavniku ne treba dvadeset
// pojedinačnih rečenica nego odlomci: susjedne rečenice u radu koje se
// podudaraju sa susjednim rečenicama u izvoru čine jedan odlomak.
// Spajanje dopušta rupu od jedne rečenice (ubačena vlastita rečenica
// usred prepisanog odlomka ne smije ga prekinuti), a odlomak dobiva
// duljinom ponderiranu sličnost i udio pokrivenosti.

import type { ParRecenica } from "./semantika.ts";

export interface Odlomak {
  pocetakA: number;
  krajA: number; // uključivo
  pocetakB: number;
  krajB: number; // uključivo
  brojParova: number;
  // Prosječna sličnost parova u odlomku, 0 do 1.
  prosjecnaSlicnost: number;
  najjacaSlicnost: number;
}

export interface OpcijeSpajanja {
  // Najniža sličnost para da uđe u odlomak.
  prag?: number;
  // Koliko se rečenica smije preskočiti u svakom tekstu, a da se
  // odlomak ne prekine. Zadano 1.
  dopustenaRupa?: number;
}

// Spajanje parova u odlomke. Parovi se sortiraju po položaju u A;
// par nastavlja odlomak kad je sljedeći u A i u B unutar dopuštene
// rupe od kraja odlomka. Par koji skače unatrag u B počinje novi
// odlomak, jer prepisivanje obično prati redoslijed izvora.
export function spojiOdlomke(
  parovi: ParRecenica[],
  opcije: OpcijeSpajanja = {},
): Odlomak[] {
  const prag = opcije.prag ?? 0.75;
  const rupa = opcije.dopustenaRupa ?? 1;
  const kandidati = parovi
    .filter((p) => p.slicnost >= prag)
    .sort((x, y) => x.indeksA - y.indeksA || x.indeksB - y.indeksB);

  const odlomci: (Odlomak & { zbroj: number })[] = [];
  for (const p of kandidati) {
    const zadnji = odlomci[odlomci.length - 1];
    const nastavlja = zadnji &&
      p.indeksA > zadnji.krajA && p.indeksA - zadnji.krajA <= rupa + 1 &&
      p.indeksB > zadnji.krajB && p.indeksB - zadnji.krajB <= rupa + 1;
    if (nastavlja) {
      zadnji.krajA = p.indeksA;
      zadnji.krajB = p.indeksB;
      zadnji.brojParova++;
      zadnji.zbroj += p.slicnost;
      zadnji.najjacaSlicnost = Math.max(zadnji.najjacaSlicnost, p.slicnost);
    } else if (zadnji && p.indeksA === zadnji.krajA) {
      // Ista rečenica iz A ne ulazi dvaput; jači par je već unutra
      // jer je sortiranje po A, a za isti A redoslijed nije jamčen,
      // pa se zadržava jača sličnost.
      if (p.slicnost > zadnji.najjacaSlicnost) {
        zadnji.zbroj += p.slicnost - zadnji.najjacaSlicnost;
        zadnji.najjacaSlicnost = p.slicnost;
      }
    } else {
      odlomci.push({
        pocetakA: p.indeksA, krajA: p.indeksA,
        pocetakB: p.indeksB, krajB: p.indeksB,
        brojParova: 1, prosjecnaSlicnost: p.slicnost,
        najjacaSlicnost: p.slicnost, zbroj: p.slicnost,
      });
    }
  }
  return odlomci.map(({ zbroj, ...o }) => ({
    ...o,
    prosjecnaSlicnost: Math.round((zbroj / o.brojParova) * 1000) / 1000,
  }));
}

// Udio rečenica rada pokriven odlomcima, 0 do 1. Ovo je broj koji
// nastavnik čita kao "toliki dio rada sliči ovom izvoru".
export function pokrivenostOdlomcima(
  odlomci: Odlomak[],
  ukupnoRecenicaA: number,
): number {
  if (ukupnoRecenicaA <= 0) return 0;
  const pokrivene = new Set<number>();
  for (const o of odlomci) {
    for (let i = o.pocetakA; i <= o.krajA; i++) pokrivene.add(i);
  }
  return Math.round((pokrivene.size / ukupnoRecenicaA) * 1000) / 1000;
}
