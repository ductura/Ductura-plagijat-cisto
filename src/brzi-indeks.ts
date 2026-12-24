// Brzi indeks otisaka, sedmi krug, izvan produkcije.
// Stari put (plagijat.ts) računa SHA-256 za svaki 8-gram, dvaput
// (s dijakriticima i bez), i drži hex stringove u Map. Na radu od
// 8.000 riječi to je oko 16.000 SHA-256 poziva, a indeks od 100.000
// radova u Map stringova ne stane u memoriju.
//
// Ovaj modul radi isto logički, ali brojčano:
// 1. riječ se hashira jednom (FNV-1a 32-bit, bez dijakritika, pa
//    jedan prolaz pokriva obje varijante starog puta),
// 2. 8-gram se računa kotrljajućim hashom u O(1) po riječi,
// 3. winnowing dequeom u O(n) umjesto O(n*w),
// 4. indeks je sortirani par tipiziranih polja (hash, docId),
//    8 bajtova po otisku, upit je binarno pretraživanje.
// Kolizija 32-bit hasha na 100 milijuna otisaka očekivana je, zato
// pogodak otiska samo bira kandidate; potvrda ide usporedbom teksta
// kandidata, kao i dosad. Sličnost nije plagijat.

import { normalizeWords } from "./plagijat.ts";

const DIJAKRITICI: Record<string, string> = {
  č: "c", ć: "c", ž: "z", š: "s", đ: "d",
};

// FNV-1a nad riječju bez dijakritika. Deterministički, bez ovisnosti.
export function hashRijeci(rijec: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < rijec.length; i++) {
    const c = DIJAKRITICI[rijec[i]] ?? rijec[i];
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface BrziOtisak { hash: number; position: number; }

// Kotrljajući hash 8-grama: H = r0*B^7 + r1*B^6 + ... + r7 (mod 2^32).
// Pomak za jednu riječ: H' = (H - r0*B^7)*B + r8.
const B = 1000003;
function powB(e: number): number {
  let r = 1;
  for (let i = 0; i < e; i++) r = Math.imul(r, B);
  return r;
}

export function brziNgramHashovi(rijeci: string[], n = 8): Uint32Array {
  if (rijeci.length < n) return new Uint32Array(0);
  const rh = new Uint32Array(rijeci.length);
  for (let i = 0; i < rijeci.length; i++) rh[i] = hashRijeci(rijeci[i]);
  const out = new Uint32Array(rijeci.length - n + 1);
  const bn1 = powB(n - 1);
  let h = 0;
  for (let i = 0; i < n; i++) h = (Math.imul(h, B) + rh[i]) >>> 0;
  out[0] = h;
  for (let i = n; i < rijeci.length; i++) {
    h = (Math.imul((h - Math.imul(rh[i - n], bn1)) >>> 0, B) + rh[i]) >>> 0;
    out[i - n + 1] = h;
  }
  return out;
}

// Winnowing dequeom: najmanji hash u svakom prozoru od w, kod
// jednakih bira se desniji, kao u starom winnow. Jamči da se
// zajednički niz od n + w - 1 riječi uvijek otkrije.
export function brziWinnow(hashovi: Uint32Array, w = 4): BrziOtisak[] {
  const out: BrziOtisak[] = [];
  if (hashovi.length === 0) return out;
  const deque: number[] = []; // indeksi, hashovi rastući
  let zadnjiOdabrani = -1;
  for (let i = 0; i < hashovi.length; i++) {
    while (deque.length && hashovi[deque[deque.length - 1]] >= hashovi[i]) {
      deque.pop();
    }
    deque.push(i);
    while (deque[0] <= i - w) deque.shift();
    if (i >= w - 1) {
      const odabrani = deque[0];
      if (odabrani !== zadnjiOdabrani) {
        out.push({ hash: hashovi[odabrani], position: odabrani });
        zadnjiOdabrani = odabrani;
      }
    }
  }
  if (out.length === 0) {
    // Kraće od prozora: jedan najmanji, kao stari winnow.
    let min = 0;
    for (let i = 1; i < hashovi.length; i++) {
      if (hashovi[i] <= hashovi[min]) min = i;
    }
    out.push({ hash: hashovi[min], position: min });
  }
  return out;
}

export function brziOtisci(tekst: string, n = 8, w = 4): BrziOtisak[] {
  return brziWinnow(brziNgramHashovi(normalizeWords(tekst), n), w);
}

// Sortirani indeks: dva paralelna Uint32Array, sortirana po hashu.
// Gradnja iz gotovih otisaka (simulacija velikog indeksa) ili iz
// tekstova. Upit vraća kandidate s brojem pogođenih otisaka.
export class BrziIndeks {
  private hashovi: Uint32Array;
  private dokumenti: Uint32Array;
  readonly brojDokumenata: number;

  private constructor(hashovi: Uint32Array, dokumenti: Uint32Array, brojDokumenata: number) {
    this.hashovi = hashovi;
    this.dokumenti = dokumenti;
    this.brojDokumenata = brojDokumenata;
  }

  get brojOtisaka(): number { return this.hashovi.length; }
  get bajtova(): number { return this.hashovi.byteLength + this.dokumenti.byteLength; }

  static izOtisaka(poDokumentu: BrziOtisak[][]): BrziIndeks {
    let ukupno = 0;
    for (const o of poDokumentu) ukupno += o.length;
    const hashovi = new Uint32Array(ukupno);
    const dokumenti = new Uint32Array(ukupno);
    let k = 0;
    poDokumentu.forEach((otisci, docId) => {
      for (const o of otisci) { hashovi[k] = o.hash; dokumenti[k] = docId; k++; }
    });
    return BrziIndeks.sortiraj(hashovi, dokumenti, poDokumentu.length);
  }

  // Izravno iz sirovih polja, za simulaciju indeksa od 100.000
  // radova bez držanja tekstova. Polja se sortiraju na mjestu.
  static izPolja(hashovi: Uint32Array, dokumenti: Uint32Array, brojDokumenata: number): BrziIndeks {
    return BrziIndeks.sortiraj(hashovi, dokumenti, brojDokumenata);
  }

  static izTekstova(tekstovi: string[]): BrziIndeks {
    return BrziIndeks.izOtisaka(tekstovi.map((t) => brziOtisci(t)));
  }

  private static sortiraj(
    hashovi: Uint32Array, dokumenti: Uint32Array, brojDokumenata: number,
  ): BrziIndeks {
    // Radix sort po hashu, 2 prolaza od 16 bitova, O(n), bez
    // usporedbi i bez alokacije objekata po otisku.
    const n = hashovi.length;
    const h2 = new Uint32Array(n);
    const d2 = new Uint32Array(n);
    const brojac = new Uint32Array(65536);
    let izvorH = hashovi, izvorD = dokumenti, ciljH = h2, ciljD = d2;
    for (let prolaz = 0; prolaz < 2; prolaz++) {
      brojac.fill(0);
      const pomak = prolaz * 16;
      for (let i = 0; i < n; i++) brojac[(izvorH[i] >>> pomak) & 0xffff]++;
      let zbroj = 0;
      for (let i = 0; i < 65536; i++) { const c = brojac[i]; brojac[i] = zbroj; zbroj += c; }
      for (let i = 0; i < n; i++) {
        const kljuc = (izvorH[i] >>> pomak) & 0xffff;
        const mjesto = brojac[kljuc]++;
        ciljH[mjesto] = izvorH[i];
        ciljD[mjesto] = izvorD[i];
      }
      [izvorH, ciljH] = [ciljH, izvorH];
      [izvorD, ciljD] = [ciljD, izvorD];
    }
    // Nakon 2 prolaza podaci su natrag u izvornim poljima.
    return new BrziIndeks(izvorH, izvorD, brojDokumenata);
  }

  // Svi dokumenti koji dijele barem jedan otisak s upitom, s
  // brojem pogođenih otisaka upita, silazno. Isti otisak upita
  // broji se jednom po dokumentu.
  kandidati(otisciUpita: BrziOtisak[]): { docId: number; pogodaka: number }[] {
    const poDokumentu = new Map<number, number>();
    const vidjeni = new Set<number>();
    for (const o of otisciUpita) {
      if (vidjeni.has(o.hash)) continue;
      vidjeni.add(o.hash);
      // Binarno pretraživanje raspona jednakih hashova.
      let lo = 0, hi = this.hashovi.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (this.hashovi[mid] < o.hash) lo = mid + 1; else hi = mid;
      }
      const pocetak = lo;
      hi = this.hashovi.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (this.hashovi[mid] <= o.hash) lo = mid + 1; else hi = mid;
      }
      const zadnjiDoc = new Set<number>();
      for (let i = pocetak; i < lo; i++) {
        const docId = this.dokumenti[i];
        if (zadnjiDoc.has(docId)) continue;
        zadnjiDoc.add(docId);
        poDokumentu.set(docId, (poDokumentu.get(docId) ?? 0) + 1);
      }
    }
    return [...poDokumentu.entries()]
      .map(([docId, pogodaka]) => ({ docId, pogodaka }))
      .sort((a, b) => b.pogodaka - a.pogodaka);
  }
}

// Semantički predfilter na razini dokumenta: centroid svakog rada
// (prosjek vektora rečenica, normaliziran) u jednom Float32Array.
// Upit je jedan prolaz umnoška matrice i vektora. Služi samo za
// izbor kandidata kad otisci ne pogode (parafraza), potvrda ide
// rečenicu po rečenicu na kandidatima.
export function centroidiDokumenata(
  vektoriPoDokumentu: number[][][],
): { matrica: Float32Array; dimenzija: number; dokumenata: number } {
  const dimenzija = vektoriPoDokumentu[0]?.[0]?.length ?? 0;
  const matrica = new Float32Array(vektoriPoDokumentu.length * dimenzija);
  vektoriPoDokumentu.forEach((vektori, d) => {
    if (!vektori.length) return;
    for (const v of vektori) {
      for (let i = 0; i < dimenzija; i++) matrica[d * dimenzija + i] += v[i];
    }
    let norma = 0;
    for (let i = 0; i < dimenzija; i++) {
      const x = matrica[d * dimenzija + i];
      norma += x * x;
    }
    norma = Math.sqrt(norma) || 1;
    for (let i = 0; i < dimenzija; i++) matrica[d * dimenzija + i] /= norma;
  });
  return { matrica, dimenzija, dokumenata: vektoriPoDokumentu.length };
}

export function najslicnijiCentroidi(
  matrica: Float32Array, dimenzija: number, dokumenata: number,
  upit: number[], koliko = 20,
): { docId: number; slicnost: number }[] {
  let norma = 0;
  for (const x of upit) norma += x * x;
  norma = Math.sqrt(norma) || 1;
  const q = new Float32Array(dimenzija);
  for (let i = 0; i < dimenzija; i++) q[i] = (upit[i] ?? 0) / norma;
  const najbolji: { docId: number; slicnost: number }[] = [];
  let prag = -Infinity;
  for (let d = 0; d < dokumenata; d++) {
    const baza = d * dimenzija;
    let s = 0;
    for (let i = 0; i < dimenzija; i++) s += matrica[baza + i] * q[i];
    if (s > prag) {
      najbolji.push({ docId: d, slicnost: s });
      najbolji.sort((a, b) => b.slicnost - a.slicnost);
      if (najbolji.length > koliko) najbolji.pop();
      prag = najbolji.length === koliko
        ? najbolji[najbolji.length - 1].slicnost : -Infinity;
    }
  }
  return najbolji;
}
