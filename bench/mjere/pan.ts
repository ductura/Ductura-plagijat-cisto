// Mjere po PAN 2014 (Potthast i dr.): preciznost, odziv, granularnost, plagdet.
// Racuna se na strani rada: nalaz pogada stvarni odlomak samo kad je i izvor isti.
// Rasponi su [pocetak, kraj) u Unicode kodnim tockama, kao u mjernom skupu.

export type Raspon = readonly [number, number];
export interface Odlomak { izvor: string; raspon: Raspon }
export interface Otkriveno extends Odlomak {
  /** Trazi li nalaz paznju nastavnika. Uredan citat je nalaz bez upozorenja. */
  upozorenje: boolean;
}
export interface SlucajMjerenja { id: string; stvarni: Odlomak[]; otkriveni: Otkriveno[] }
export interface Mjere {
  slucajeva: number;
  stvarnih: number;
  otkrivenih: number;
  preciznost: number | null;
  odziv: number | null;
  granularnost: number | null;
  plagdet: number | null;
  /** Udio stvarnih izvora koji su imenovani u nalazima svojeg slucaja. */
  izvora: number;
  nadenihIzvora: number;
  krivihIzvora: number;
  slucajevaSUpozorenjem: number;
}

export function presjek(a: Raspon, b: Raspon): number {
  return Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
}

/** Koliko tocaka raspona pokriva unija ostalih; preklapanja se broje jednom. */
export function pokriveno(cilj: Raspon, drugi: readonly Raspon[]): number {
  const dijelovi = drugi
    .map((d): [number, number] => [Math.max(cilj[0], d[0]), Math.min(cilj[1], d[1])])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  let zbroj = 0;
  let do_ = cilj[0];
  for (const [a, b] of dijelovi) {
    if (b <= do_) continue;
    zbroj += b - Math.max(a, do_);
    do_ = b;
  }
  return zbroj;
}

const prosjek = (x: number[]): number | null =>
  x.length === 0 ? null : x.reduce((a, b) => a + b, 0) / x.length;

export function izmjeri(slucajevi: readonly SlucajMjerenja[]): Mjere {
  const preciznosti: number[] = [];
  const odzivi: number[] = [];
  const nalazaPoOdlomku: number[] = [];
  let izvora = 0, nadenihIzvora = 0, krivihIzvora = 0, slucajevaSUpozorenjem = 0;
  for (const s of slucajevi) {
    for (const x of [...s.stvarni, ...s.otkriveni]) {
      if (!(x.raspon[1] > x.raspon[0])) throw new Error(`${s.id}: prazan raspon`);
    }
    const isti = (a: Odlomak, b: Odlomak) => a.izvor === b.izvor && presjek(a.raspon, b.raspon) > 0;
    for (const o of s.otkriveni) {
      const r = s.stvarni.filter((x) => isti(x, o)).map((x) => x.raspon);
      preciznosti.push(pokriveno(o.raspon, r) / (o.raspon[1] - o.raspon[0]));
    }
    for (const x of s.stvarni) {
      const r = s.otkriveni.filter((o) => isti(x, o)).map((o) => o.raspon);
      odzivi.push(pokriveno(x.raspon, r) / (x.raspon[1] - x.raspon[0]));
      if (r.length > 0) nalazaPoOdlomku.push(r.length);
    }
    const stvarni = new Set(s.stvarni.map((x) => x.izvor));
    const nadeni = new Set(s.otkriveni.map((x) => x.izvor));
    izvora += stvarni.size;
    for (const i of nadeni) if (stvarni.has(i)) nadenihIzvora++; else krivihIzvora++;
    if (s.otkriveni.some((o) => o.upozorenje)) slucajevaSUpozorenjem++;
  }
  const preciznost = prosjek(preciznosti);
  const odziv = prosjek(odzivi);
  const granularnost = prosjek(nalazaPoOdlomku);
  let plagdet: number | null = null;
  if (odziv !== null) {
    const p = preciznost ?? 0;
    const f1 = p + odziv === 0 ? 0 : (2 * p * odziv) / (p + odziv);
    plagdet = f1 / Math.log2(1 + (granularnost ?? 1));
  }
  return {
    slucajeva: slucajevi.length, stvarnih: odzivi.length, otkrivenih: preciznosti.length,
    preciznost, odziv, granularnost, plagdet,
    izvora, nadenihIzvora, krivihIzvora, slucajevaSUpozorenjem,
  };
}
