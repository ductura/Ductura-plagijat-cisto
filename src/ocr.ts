// Slike i OCR tekst, izvan produkcije. Šesti krug.
//
// Student zna zalijepiti sliku stranice, tablice ili formule, pa tekst
// u radu ne postoji, nego ga OCR mora pročitati. OCR griješi sustavno:
// 0 i O, 1 i l i I, rn i m, cl i d, č ć ž š đ gube dijakritike,
// riječi se lome crticom na kraju retka. Ovaj modul čisti OCR tekst,
// svodi zbunjive znakove u razrede za usporedbu i mjeri pokrivenost
// prema izvoru uz fuzzy korijene iz dugi-rad.ts. Za slike bez teksta
// (graf, dijagram) računa se prosječni i razlučni hash sivih piksela,
// pa ista slika u drugoj veličini ili s malim rezom ostaje bliska.
// Sam OCR pogon (Tesseract, TrOCR) nije dio prototipa: modul prima
// tekst i pouzdanost po riječi od bilo kojeg pogona. Sličnost nije
// plagijat. Nastavnik odlučuje, student vidi isti izvještaj.

import { korijeniDijalekt, fuzzyKorijeni, normalizirajDijalekt } from "./dugi-rad.ts";
import { normalizeWords } from "./plagijat.ts";

// Čišćenje sirovog OCR izlaza: ligature, meki prijelomi, riječ
// slomljena crticom na kraju retka spaja se, retci se spajaju u
// odlomke, razmaci prije interpunkcije nestaju, 0 unutar riječi
// postaje o, 1 unutar riječi postaje l.
export function ocistiOcrTekst(tekst: string): string {
  let t = tekst
    .replace(/ﬁ/g, "fi").replace(/ﬂ/g, "fl").replace(/ﬀ/g, "ff")
    .replace(/ﬃ/g, "ffi").replace(/ﬄ/g, "ffl").replace(/ſ/g, "s")
    .replace(/­/g, "")
    .replace(/(\p{L})-\n(\p{L})/gu, "$1$2")
    .replace(/([^\n])\n(?=[a-zčćžšđ])/g, "$1 ")
    .replace(/\s+([,.;:!?%)])/g, "$1")
    .replace(/([(])\s+/g, "$1")
    .replace(/[ \t]{2,}/g, " ");
  // Znakovne zamjene samo unutar riječi, brojevi ostaju brojevi.
  t = t.replace(/\S+/g, (rijec) => {
    if (!/\p{L}/u.test(rijec)) return rijec;
    return rijec
      .replace(/0/g, "o")
      .replace(/1/g, "l")
      .replace(/\|/g, "l")
      .replace(/5(?=\p{L})/gu, "s")
      .replace(/(?<=\p{L})5/gu, "s");
  });
  return t.trim();
}

// Razredi zbunjivih znakova za usporedbu: obje strane svode se istim
// pravilom, pa OCR pogreška unutar razreda ne lomi podudaranje.
// rn -> m i cl -> d primjenjuju se na obje strane, cijena je što se
// pravo "rn" i pravo "m" također sreću; zato se ovaj oblik koristi
// uz fuzzy korijene, ne sam.
export function ocrKanon(tekst: string): string {
  return normalizirajDijalekt(ocistiOcrTekst(tekst))
    .replace(/rn/g, "m")
    .replace(/cl/g, "d")
    .replace(/vv/g, "w")
    .replace(/0/g, "o")
    .replace(/[1|]/g, "l")
    .replace(/5/g, "s")
    .replace(/8/g, "b")
    .replace(/9/g, "g");
}

export interface UsporedbaOcr {
  // Udio riječi OCR teksta pronađenih u izvoru, točno.
  tocnaPokrivenost: number;
  // Isto uz OCR kanon i fuzzy korijene.
  ocrPokrivenost: number;
  rijeciOcr: number;
  // Brojevi iz OCR teksta pronađeni u izvoru, sidra preživljavaju OCR.
  brojevaZajednickih: number;
  brojevaOcr: number;
}

export function usporediOcrTekst(ocrTekst: string, izvor: string): UsporedbaOcr {
  const rijeciOcr = normalizeWords(ocistiOcrTekst(ocrTekst));
  const rijeciIzvor = new Set(normalizeWords(izvor));
  const tocnih = rijeciOcr.filter((r) => rijeciIzvor.has(r)).length;

  const korOcr = korijeniDijalekt(ocrKanon(ocrTekst));
  const korIzvor = korijeniDijalekt(ocrKanon(izvor));
  const fuzzy = fuzzyKorijeni(korOcr, korIzvor);

  const brojevi = (s: string) => new Set(
    [...s.matchAll(/\d+(?:[.,]\d+)?/g)].map((m) => m[0].replace(",", ".")));
  const bOcr = brojevi(ocrTekst), bIzvor = brojevi(izvor);
  let zajednickih = 0;
  for (const b of bOcr) if (bIzvor.has(b)) zajednickih++;

  return {
    tocnaPokrivenost: rijeciOcr.length
      ? Math.round(tocnih / rijeciOcr.length * 1000) / 1000 : 0,
    ocrPokrivenost: Math.round(fuzzy.pokrivenostA * 1000) / 1000,
    rijeciOcr: rijeciOcr.length,
    brojevaZajednickih: zajednickih,
    brojevaOcr: bOcr.size,
  };
}

// Izlaz OCR pogona s pouzdanošću po riječi. Riječi ispod praga ne
// ulaze u usporedbu, ali se broje: puno nepouzdanih riječi znači da
// slika traži ljudski pogled, ne postotak.
export interface OcrRijec { rijec: string; pouzdanost: number }

export function filtrirajOcrRijeci(
  rijeci: OcrRijec[],
  prag = 0.6,
): { tekst: string; zadrzano: number; odbaceno: number; prosjecnaPouzdanost: number } {
  const zadrzane = rijeci.filter((r) => r.pouzdanost >= prag);
  return {
    tekst: zadrzane.map((r) => r.rijec).join(" "),
    zadrzano: zadrzane.length,
    odbaceno: rijeci.length - zadrzane.length,
    prosjecnaPouzdanost: rijeci.length
      ? Math.round(rijeci.reduce((s, r) => s + r.pouzdanost, 0) /
          rijeci.length * 1000) / 1000
      : 0,
  };
}

// ---------------------------------------------------------------------
// Hash slike iz sivih piksela
// ---------------------------------------------------------------------

// Ulaz je matrica sivih vrijednosti 0 do 255, bilo koje veličine.
// Smanjuje se na 8x8 prosjekom blokova. aHash: bit je 1 kad je ćelija
// svjetlija od prosjeka. dHash: bit je 1 kad je ćelija svjetlija od
// susjeda zdesna, na 9x8 mreži. Ista slika u drugoj veličini daje isti
// ili blizak hash, mali rez i šum mijenjaju malo bitova.
function smanji(sivi: number[][], sirina: number, visina: number): number[][] {
  const h = sivi.length, w = sivi[0]?.length ?? 0;
  const out: number[][] = [];
  for (let y = 0; y < visina; y++) {
    const redak: number[] = [];
    for (let x = 0; x < sirina; x++) {
      const y0 = Math.floor(y * h / visina), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / visina));
      const x0 = Math.floor(x * w / sirina), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / sirina));
      let zbroj = 0, n = 0;
      for (let yy = y0; yy < y1 && yy < h; yy++) {
        for (let xx = x0; xx < x1 && xx < w; xx++) { zbroj += sivi[yy][xx]; n++; }
      }
      redak.push(n ? zbroj / n : 0);
    }
    out.push(redak);
  }
  return out;
}

export function aHashSlike(sivi: number[][]): string {
  const m = smanji(sivi, 8, 8);
  const ravno = m.flat();
  const prosjek = ravno.reduce((s, x) => s + x, 0) / ravno.length;
  return ravno.map((v) => v > prosjek ? "1" : "0").join("");
}

export function dHashSlike(sivi: number[][]): string {
  const m = smanji(sivi, 9, 8);
  // Prag od 4 razine sivog: šum u ravnom području ne okreće bit,
  // pravi prijelaz svjetline grafa puno je veći od toga.
  let out = "";
  for (const redak of m) {
    for (let x = 0; x < 8; x++) out += redak[x] > redak[x + 1] + 4 ? "1" : "0";
  }
  return out;
}

export function hammingUdaljenost(a: string, b: string): number {
  let d = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) d++;
  }
  return d + Math.abs(a.length - b.length);
}

export interface UsporedbaSlika {
  aHashUdaljenost: number;
  dHashUdaljenost: number;
  // 0 do 1, 1 je ista slika po hashu.
  slicnost: number;
  vjerojatnoIsta: boolean;
}

// Prag: do 10 različitih bitova od 64 na oba hasha smatra se istom
// slikom u drugoj veličini, s malim rezom ili šumom. Graf s drugim
// podacima, ali istim okvirom, zna biti blizu, pa je ovo zastavica
// za pogled, ne dokaz.
export function usporediSlike(a: number[][], b: number[][]): UsporedbaSlika {
  const da = hammingUdaljenost(aHashSlike(a), aHashSlike(b));
  const dd = hammingUdaljenost(dHashSlike(a), dHashSlike(b));
  return {
    aHashUdaljenost: da,
    dHashUdaljenost: dd,
    slicnost: Math.round((1 - (da + dd) / 128) * 1000) / 1000,
    vjerojatnoIsta: da <= 10 && dd <= 10,
  };
}
