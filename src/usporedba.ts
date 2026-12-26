// Koje su rijeci izvora bas one koje su u radu oznacene kao jednake. Racuna se pri prikazu,
// iz dvaju odlomaka, pa vrijedi i za izvjestaje spremljene prije ove datoteke.
import type { Raspon } from "./navodi.ts";
import { korijenRijeci } from "./parafraza.ts";
import { pripremiTekst, type RijecTeksta } from "./tekst.ts";

const D: Record<string, string> = { č: "c", ć: "c", ž: "z", š: "s", đ: "d" };
const oblik = (r: RijecTeksta) => r.rijec.replace(/[čćžšđ]/g, (z) => D[z]);
/** Veca se tablica ne racuna; tada je oznacen cijeli odlomak. */
const NAJVISE = 4_000_000;

/** Rasponi znakova u odlomku izvora. `jednako` su rasponi u tekstu rada. */
export function jednakoUIzvoru(rad: string, jednako: readonly Raspon[], odlomak: string): Raspon[] {
  const a = jednako.flatMap(([x, y]) => pripremiTekst(rad.slice(x, y)).rijeci.map(oblik)), izvor = pripremiTekst(odlomak).rijeci, b = izvor.map(oblik);
  const m = a.length, n = b.length;
  let od = 0;
  while (od < m && od < n && a[od] === b[od]) od++;
  // Brzi put samo kad je sve isto; inace bi ponovljena rijec na pocetku odvukla oznaku od svog niza.
  if (od < m) od = 0;
  const uzeto = new Set<number>(Array.from({ length: od }, (_, i) => i));
  const r = m - od, s = n - od;
  if (r * s > NAJVISE) return odlomak ? [[0, odlomak.length]] : [];
  if (r && s) {
    // Najdulji zajednicki niz istim redom, s prednoscu za rijeci koje stoje jedna do druge.
    const k = (x: string[]) => x.slice(od).map((w) => korijenRijeci(w) || w), ka = k(a), kb = k(b), W = s + 1;
    const naj = new Float32Array((r + 1) * W), par = new Float32Array((r + 1) * W);
    for (let i = 1; i <= r; i++) for (let j = 1; j <= s; j++) {
      const c = i * W + j, d = c - W - 1;
      if (ka[i - 1] === kb[j - 1]) par[c] = 1 + Math.max(naj[d], par[d] ? par[d] + 0.5 : 0);
      naj[c] = Math.max(par[c], naj[c - 1], naj[c - W]);
    }
    for (let i = r, j = s, niz = false; i > 0 && j > 0;) {
      const c = i * W + j, d = c - W - 1;
      if (niz || (par[c] && par[c] === naj[c])) { uzeto.add(od + j - 1); niz = par[d] > 0 && par[d] + 0.5 >= naj[d]; i--; j--; }
      else if (naj[c - 1] >= naj[c - W]) j--; else i--;
    }
  }
  const out: [number, number][] = [];
  for (const i of [...uzeto].sort((x, y) => x - y)) {
    if (uzeto.has(i - 1)) out[out.length - 1][1] = izvor[i].kraj; else out.push([izvor[i].pocetak, izvor[i].kraj]);
  }
  return out;
}
