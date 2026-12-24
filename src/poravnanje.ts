// Poravnanje rada i izvora iz zajednickih otisaka: jednaki nizovi i nizovi s
// manjim izmjenama. Radi samo s rednim brojevima, pa tekst izvora ne treba.

/** Pogodak: redni broj u radu i redni broj u izvoru na kojem pocinje isti niz. */
export type Par = readonly [number, number];
/** Neprekinut jednak niz [od, do) u radu i njegov pocetak u izvoru. */
export interface Niz { od: number; do: number; izvorOd: number }

/** Jednaki nizovi; kod ponavljanja u izvoru ostaje najdulji. n je duljina otiska. */
export function jednakiNizovi(pogoci: readonly Par[], n: number, najmanje: number): Niz[] {
  const poDijagonali = new Map<number, number[]>();
  for (const [i, j] of pogoci) {
    const d = poDijagonali.get(j - i);
    if (d) d.push(i); else poDijagonali.set(j - i, [i]);
  }
  const svi: Niz[] = [];
  for (const [pomak, mjesta] of poDijagonali) {
    mjesta.sort((a, b) => a - b);
    let od = mjesta[0], zadnji = od;
    const zatvori = () => { if (zadnji - od + n >= najmanje) svi.push({ od, do: zadnji + n, izvorOd: od + pomak }); };
    for (const m of mjesta.slice(1)) {
      if (m > zadnji + 1) { zatvori(); od = m; }
      zadnji = m;
    }
    zatvori();
  }
  svi.sort((a, b) => (b.do - b.od) - (a.do - a.od) || a.od - b.od || a.izvorOd - b.izvorOd);
  const out: Niz[] = [];
  for (const s of svi) {
    let { od, do: do_ } = s;
    for (const o of out) {
      if (o.od <= od && o.do > od) od = o.do;
      if (o.od < do_ && o.do >= do_) do_ = o.od;
    }
    if (do_ - od >= najmanje) out.push({ od, do: do_, izvorOd: s.izvorOd + od - s.od });
  }
  return out.sort((a, b) => a.od - b.od);
}

export interface Lanac {
  /** Raspon u radu i u izvoru, [od, do). */
  od: number; do: number; izvorOd: number; izvorDo: number;
  /** Jednaki dijelovi u radu, redom. */
  dijelovi: Raspon[];
  /** Broj jednakih jedinica. */
  jednako: number;
}
type Raspon = [number, number];
export interface PostavkeLanca {
  n: number;
  /** Najveci razmak izmedju dva jednaka dijela, u radu i u izvoru. */
  razmak: number;
  najmanjeJednakih: number;
  /** Najmanji udio jednakih jedinica u duljem od dvaju raspona. */
  najmanjiUdio: number;
}

/**
 * Lanci jednakih dijelova istim redom, s malim razmacima gdje je tekst mijenjan.
 * Dinamicko programiranje po pogocima; preklopljeni lanci u radu se ne vracaju.
 */
export function lanci(pogoci: readonly Par[], p: PostavkeLanca): Lanac[] {
  const h = [...pogoci].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const doseg = p.n + p.razmak;
  const ocjena = new Float64Array(h.length), prethodni = new Int32Array(h.length).fill(-1);
  let pocetak = 0;
  for (let k = 0; k < h.length; k++) {
    ocjena[k] = p.n;
    while (h[pocetak][0] < h[k][0] - doseg) pocetak++;
    for (let m = k - 1; m >= pocetak; m--) {
      const di = h[k][0] - h[m][0], dj = h[k][1] - h[m][1];
      if (di <= 0 || dj <= 0 || dj > doseg) continue;
      const praznina = Math.max(0, di - p.n, dj - p.n) + Math.abs(di - dj);
      const o = ocjena[m] + Math.min(di, dj, p.n) - 0.5 * praznina;
      if (o > ocjena[k]) { ocjena[k] = o; prethodni[k] = m; }
    }
  }
  const redom = Array.from(h.keys()).sort((a, b) => ocjena[b] - ocjena[a] || a - b);
  const uzeto = new Uint8Array(h.length);
  const out: Lanac[] = [];
  for (const kraj of redom) {
    const clanovi: number[] = [];
    for (let k = kraj; k >= 0 && !uzeto[k]; k = prethodni[k]) clanovi.push(k);
    if (clanovi.length === 0) continue;
    for (const k of clanovi) uzeto[k] = 1;
    clanovi.reverse();
    const dijelovi: Raspon[] = [];
    for (const k of clanovi) {
      const i = h[k][0], z = dijelovi[dijelovi.length - 1];
      if (z && i <= z[1]) z[1] = i + p.n; else dijelovi.push([i, i + p.n]);
    }
    const prvi = h[clanovi[0]], zadnji = h[clanovi[clanovi.length - 1]];
    const l: Lanac = {
      od: prvi[0], do: zadnji[0] + p.n, izvorOd: prvi[1], izvorDo: zadnji[1] + p.n,
      dijelovi, jednako: dijelovi.reduce((a, [x, y]) => a + y - x, 0),
    };
    const duljina = Math.max(l.do - l.od, l.izvorDo - l.izvorOd);
    if (l.jednako < p.najmanjeJednakih || l.jednako < p.najmanjiUdio * duljina) continue;
    if (out.some((o) => o.od < l.do && l.od < o.do)) continue;
    out.push(l);
  }
  return out.sort((a, b) => a.od - b.od);
}
