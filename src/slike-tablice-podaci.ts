// Slike, tablice i podaci, prototip izvan produkcije.
//
// Prema dokumentu plagijat-drugi-nacini.md, odjeljci Slike i tablice
// i Podaci i rezultati. Tekstualni otisci ne vide preuzetu sliku,
// tablicu s novim zaglavljima ni grafikon nacrtan iz tudjih podataka.
// Ovdje se usporedjuje sadrzaj priloga:
//
// - slika: perceptivni otisak (aHash i dHash iz ocr.ts) na vise
//   varijanti izreza, pa ista slika nakon promjene velicine, kontrasta,
//   boje, blagog izrezivanja i uklanjanja naslova ostaje bliska.
//   Inverzna slika prepoznaje se preko komplementa otiska.
// - oznake slike: OCR tekst i natpis, rijetke rijeci i brojevi.
//   Neovisno o pikselima: grafikon precrtan drugom bojom i drugim
//   tipom zadrzava oznake i vrijednosti.
// - tablica: vrijednosti celija kao multiskup, neovisno o redoslijedu
//   redaka i stupaca i o imenima zaglavlja. Podudaranje trpi
//   zaokruzivanje i promjenu jedinice (udio u postotak, cm u m,
//   g u kg) ako isti omjer vrijedi za mnogo celija. Male i uobicajene
//   vrijednosti (0 do 10, godine, 100) nose malu tezinu, prepoznatljive
//   decimale veliku.
// - struktura tablice: oblik, zaglavlja s malim hrvatsko engleskim
//   rjecnikom i redoslijed kljuceva redaka.
// - podaci u tekstu: nizovi brojeva izvan tablica, ista usporedba
//   vrijednosti. Brojevi su otisak i nakon prijevoda.
//
// Svaki prilog moze nositi deklaraciju izvora: vlastita, citirana,
// generirana iz podataka studenta ili nepoznato. Isti citirani izvor
// u oba rada iskljucuje par iz bodovanja i iskljucenje je vidljivo.
// Dopustene slike (logotipi, standardne sheme, slike s popisa
// kolegija) iskljucuju se po otisku. Uz kohortu istog kolegija
// vrijednosti, oznake i otisci koji se pojavljuju u mnogim radovima
// (javni podaci, zajednicka slika) gube tezinu ili izlaze iz racuna.
//
// Visoka razina trazi najmanje dva neovisna jaka signala, od toga
// najmanje jedan sadrzajni (oznake, vrijednosti tablice ili podaci),
// ili jedan iznimno jak sadrzajni signal: deset i vise
// prepoznatljivih vrijednosti tablice, odnosno sest i vise u nizu
// podataka, jer je toliko neovisnih podudaranja samo po sebi vise
// signala. Sam otisak slike nikad ne daje visoku razinu: standardne
// sheme ponavljaju se legitimno. Nedostaje li deklaracija izvora, to
// je nalaz za provjeru, ne bodovi. Nema ocjene krivnje i nema AI
// postotka. Nastavnik odlucuje, student vidi isti izvjestaj.

import { aHashSlike, dHashSlike, hammingUdaljenost } from "./ocr.ts";

export type VrstaIzvoraPriloga =
  | "vlastita" | "citirana" | "generirana" | "nepoznato";

export interface SlikaUlaz {
  id?: string;
  // Matrica sivih vrijednosti 0 do 255, bilo koje velicine. U Ducturi
  // dolazi iz editora, ovdje je ulaz prototipa.
  sivi?: number[][];
  // OCR tekst oznaka u slici, od bilo kojeg pogona.
  oznake?: string;
  natpis?: string;
  izvor?: string | null;
  vrstaIzvora?: VrstaIzvoraPriloga;
}

export interface TablicaUlaz {
  id?: string;
  // Markdown ili TSV tekst tablice, ili strukturirane celije.
  tekst?: string;
  zaglavlja?: string[];
  redci?: (string | number)[][];
  natpis?: string;
  izvor?: string | null;
  vrstaIzvora?: VrstaIzvoraPriloga;
}

export interface PriloziRada {
  slike?: SlikaUlaz[];
  tablice?: TablicaUlaz[];
  // Tekst rada izvan tablica, za nizove podataka. Tablice u tekstu
  // ne broje se dvaput: signal podataka cita samo retke koji nisu
  // retci tablice.
  tekst?: string;
}

export type NazivSignalaPriloga =
  | "slika-otisak" | "slika-oznake" | "tablica-vrijednosti"
  | "tablica-struktura" | "podaci-nizovi";

export interface SignalPriloga {
  naziv: NazivSignalaPriloga;
  dostupan: boolean;
  ocjena: number; // 0 do 1
  jak: boolean;
  vrloJak: boolean; // samo sadrzajni signali, vidi pravilo razine
  razlog: string;
  dokazi: string[];
}

export interface IzvjestajPriloga {
  razina: "niska" | "srednja" | "visoka";
  ukupnaOcjena: number;
  jakiSignali: NazivSignalaPriloga[];
  signali: SignalPriloga[];
  iskljuceno: string[];
  // Prilozi bez deklaracije izvora, po strani. Nalaz za provjeru,
  // ne bodovi: citirana slika nije plagijat.
  bezIzvora: { prvi: string[]; drugi: string[] };
  dovoljnoPriloga: boolean;
  napomena: string;
  granice: string[];
}

export interface OpcijePriloga {
  // Prilozi kohorte istog kolegija za ucestalost.
  kohorta?: PriloziRada[];
  // Otisci dopustenih slika (aHash), na primjer logotip i shema s
  // popisa kolegija. Par s dopustenom slikom izlazi iz bodovanja.
  dopusteneSlike?: string[];
}

export const GRANICE_PRILOGA = [
  "ista slika nije dokaz prepisivanja, standardne sheme, logotipi i karte ponavljaju se legitimno, a citirana slika nije plagijat",
  "grafikon precrtan iz tudjih podataka hvata se preko oznaka i vrijednosti, ne preko piksela, pa bez OCR oznaka i bez tablice podataka signal slabi",
  "javni podaci isti su za sve: bez deklaracije izvora i bez kohorte citirana javna tablica moze izgledati kao preuzeta",
  "zaokruzivanje i promjena jedinice trpe se samo uz mnogo celija istog omjera, pojedinacna vrijednost ne nosi signal",
  "student koji promijeni podatke, doda sum ili precrta sliku iznova brise vecinu signala priloga, ostaju trag nastanka i obrana",
  "pragovi se kalibriraju na pravim radovima istog kolegija u tihom pilotu, ne na oglednom skupu",
] as const;

// --- pomocne funkcije ---

const fold = (s: string): string =>
  s.toLowerCase()
    .replace(/č|ć/g, "c").replace(/ž/g, "z").replace(/š/g, "s")
    .replace(/đ/g, "d")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9%]+/g, " ").trim();

const zaokruzi = (x: number): number => Math.round(x * 1000) / 1000;

// Hrvatski zapis broja: 1.234,56 i 12,5 posto, engleski 1,234.56 i
// 12.5. Vraca vrijednost i broj decimala kako je zapisan, jer
// zaokruzivanje ovisi o zapisu.
export function parsirajBroj(
  sirovo: string | number,
): { vrijednost: number; decimale: number } | null {
  if (typeof sirovo === "number") {
    if (!Number.isFinite(sirovo)) return null;
    const s = String(sirovo);
    return { vrijednost: sirovo, decimale: s.includes(".") ? s.split(".")[1].length : 0 };
  }
  const m = sirovo.replace(/\s+/g, "").match(/-?\d[\d.,]*/);
  if (!m) return null;
  let s = m[0].replace(/[.,]+$/, "");
  let decimale = 0;
  if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s)) {
    // 1.234,56: tocka je tisucica, zarez decimala.
    const [cijeli, dec] = s.split(",");
    decimale = dec?.length ?? 0;
    s = cijeli.replace(/\./g, "") + (dec ? "." + dec : "");
  } else if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) {
    const [cijeli, dec] = s.split(".");
    decimale = dec?.length ?? 0;
    s = cijeli.replace(/,/g, "") + (dec ? "." + dec : "");
  } else if (s.includes(",")) {
    decimale = s.split(",")[1]?.length ?? 0;
    s = s.replace(",", ".");
  } else if (s.includes(".")) {
    decimale = s.split(".")[1]?.length ?? 0;
  }
  const vrijednost = Number(s);
  return Number.isFinite(vrijednost) ? { vrijednost, decimale } : null;
}

// Tezina vrijednosti: uobicajene vrijednosti slabo dokazuju, jer ih
// ima svaki rad. Prepoznatljiva decimala nosi punu tezinu.
export function tezinaVrijednosti(v: number, decimale: number): number {
  const a = Math.abs(v);
  if (a === 0 || a === 1 || a === 100) return 0.05;
  if (Number.isInteger(v) && v >= 1900 && v <= 2035) return 0.05; // godina
  if (Number.isInteger(v) && a <= 10) return 0.1;
  if (Number.isInteger(v) && a <= 31) return 0.25; // dan, mjesec, mali broj
  if (decimale >= 2) return 1;
  if (decimale === 1) return a >= 100 ? 0.9 : 0.7;
  if (a >= 10000) return 0.8;
  if (a >= 1000) return 0.6;
  return 0.45;
}

interface Vrijednost {
  v: number;
  decimale: number;
  tezina: number;
}

// Podudaraju li se dvije vrijednosti tocno ili zaokruzivanjem jedne
// na zapis druge: 12,47 prema 12,5 i 12,47 prema 12.
function podudara(a: Vrijednost, b: Vrijednost): boolean {
  if (a.v === b.v) return true;
  const gruba = a.decimale <= b.decimale ? a : b;
  const fina = gruba === a ? b : a;
  const korak = 10 ** -gruba.decimale;
  return Math.abs(Math.round(fina.v / korak) * korak - gruba.v) < korak * 0.51 &&
    Math.abs(fina.v - gruba.v) <= korak * 0.51;
}

interface UsporedbaVrijednosti {
  ocjena: number; // ponderirani F1 podudaranja
  upareno: number; // broj uparenih vrijednosti
  uparenaTezina: number;
  prepoznatljivo: number; // uparene tezine najmanje 0,7
  omjer: number; // 1 ili omjer jedinice
  primjeri: string[];
}

// Usporedba multiskupa vrijednosti uz kandidate omjera jedinice.
// Omjer razlicit od 1 vrijedi tek kad ga nosi najmanje cetiri
// uparene vrijednosti, inace bi slucajno mnozenje napuhalo signal.
function usporediVrijednosti(
  A: Vrijednost[], B: Vrijednost[],
  tezinaDodatna: (v: Vrijednost) => number = () => 1,
): UsporedbaVrijednosti {
  const prazno: UsporedbaVrijednosti = {
    ocjena: 0, upareno: 0, uparenaTezina: 0, prepoznatljivo: 0,
    omjer: 1, primjeri: [],
  };
  if (!A.length || !B.length) return prazno;
  const w = (x: Vrijednost) => x.tezina * tezinaDodatna(x);
  const ukupnaA = A.reduce((z, x) => z + w(x), 0);
  const ukupnaB = B.reduce((z, x) => z + w(x), 0);
  if (!ukupnaA || !ukupnaB) return prazno;

  let najbolje = prazno;
  for (const omjer of [1, 100, 0.01, 1000, 0.001, 60, 1 / 60]) {
    const pomakDecimala = Math.round(Math.log10(omjer));
    const slobodneB = B.map((x) => ({
      ...x, v: x.v * omjer,
      decimale: Math.max(0, x.decimale - pomakDecimala),
    }));
    const koristene = new Array(slobodneB.length).fill(false);
    let upareno = 0, uparenaTezina = 0, prepoznatljivo = 0;
    const primjeri: string[] = [];
    // Prepoznatljive vrijednosti uparuju se prve, da uobicajene ne
    // potrose tudje parove.
    const redoslijed = A.map((x, i) => i)
      .sort((i, j) => w(A[j]) - w(A[i]));
    for (const i of redoslijed) {
      let nasao = -1;
      for (let j = 0; j < slobodneB.length; j++) {
        if (!koristene[j] && podudara(A[i], slobodneB[j])) { nasao = j; break; }
      }
      if (nasao >= 0) {
        koristene[nasao] = true;
        upareno++;
        const t = Math.min(w(A[i]), w(B[nasao]));
        uparenaTezina += t;
        if (A[i].tezina >= 0.7 && B[nasao].tezina >= 0.7) prepoznatljivo++;
        if (primjeri.length < 6 && A[i].tezina >= 0.45) {
          primjeri.push(omjer === 1
            ? `${A[i].v} ~ ${B[nasao].v}`
            : `${A[i].v} ~ ${B[nasao].v} (omjer ${omjer})`);
        }
      }
    }
    if (omjer !== 1 && upareno < 4) continue;
    const ocjena = (2 * uparenaTezina) / (ukupnaA + ukupnaB);
    if (ocjena > najbolje.ocjena) {
      najbolje = { ocjena, upareno, uparenaTezina, prepoznatljivo, omjer, primjeri };
    }
  }
  return najbolje;
}

// --- tablice ---

export interface ParsiranaTablica {
  zaglavlja: string[];
  redci: string[][];
}

export function parsirajTablicu(tekst: string): ParsiranaTablica {
  const retci = tekst.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
  const celije = (r: string): string[] => {
    if (r.includes("\t")) return r.split("\t").map((c) => c.trim());
    if (r.includes("|")) {
      return r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    }
    return r.split(/\s{2,}|;/).map((c) => c.trim());
  };
  const jeRazdvajac = (r: string) => /^\|?[\s:|-]+\|?$/.test(r) && r.includes("-");
  const tijelo = retci.filter((r) => !jeRazdvajac(r)).map(celije);
  if (!tijelo.length) return { zaglavlja: [], redci: [] };
  // Prvi redak je zaglavlje kad ima malo brojeva, a ostali ih imaju.
  const brojBrojeva = (red: string[]) =>
    red.filter((c) => parsirajBroj(c) && !/[a-zčćžšđ]{3,}/i.test(c.replace(/[\d.,%€$]/g, ""))).length;
  const prviJeZaglavlje = tijelo.length > 1 &&
    brojBrojeva(tijelo[0]) < Math.max(1, tijelo[0].length / 2);
  return prviJeZaglavlje
    ? { zaglavlja: tijelo[0], redci: tijelo.slice(1) }
    : { zaglavlja: [], redci: tijelo };
}

interface NormalnaTablica {
  id: string;
  zaglavlja: string[];
  kljucevi: string[]; // prva celija retka kad nije broj
  vrijednosti: Vrijednost[];
  redaka: number;
  stupaca: number;
  stupciVrijednosti: Vrijednost[][];
  izvor: string;
  vrstaIzvora: VrstaIzvoraPriloga;
  natpis: string;
}

const predmemorijaTablica = new WeakMap<TablicaUlaz, NormalnaTablica>();
const predmemorijaSlika = new WeakMap<SlikaUlaz, NormalnaSlika>();

function normalnaTablica(t: TablicaUlaz, indeks: number): NormalnaTablica {
  const spremljena = predmemorijaTablica.get(t);
  if (spremljena) return spremljena;
  const parsirana = t.tekst
    ? parsirajTablicu(t.tekst)
    : {
        zaglavlja: t.zaglavlja ?? [],
        redci: (t.redci ?? []).map((r) => r.map(String)),
      };
  const vrijednosti: Vrijednost[] = [];
  const kljucevi: string[] = [];
  for (const red of parsirana.redci) {
    red.forEach((celija, j) => {
      const broj = parsirajBroj(celija);
      // Celija s dugom rijeci nije vrijednost, na primjer "2024. godina".
      const ostatak = celija.replace(/[\d.,\s%€$+\-–—/()]/g, "");
      if (broj && ostatak.length <= 3) {
        vrijednosti.push({
          v: broj.vrijednost, decimale: broj.decimale,
          tezina: tezinaVrijednosti(broj.vrijednost, broj.decimale),
        });
      } else if (j === 0 && celija.trim()) {
        kljucevi.push(fold(celija));
      }
    });
  }
  const normalna: NormalnaTablica = {
    id: t.id ?? `tablica ${indeks + 1}`,
    zaglavlja: parsirana.zaglavlja,
    kljucevi,
    vrijednosti,
    redaka: parsirana.redci.length,
    stupaca: Math.max(parsirana.zaglavlja.length,
      ...parsirana.redci.map((r) => r.length), 0),
    izvor: fold(t.izvor ?? ""),
    vrstaIzvora: t.vrstaIzvora ?? (t.izvor ? "citirana" : "nepoznato"),
    natpis: t.natpis ?? "",
    stupciVrijednosti: [],
  };
  // Vrijednosti po stupcu: promjena jedinice vrijedi po stupcu, a
  // vrijednost iz jednog stupca ne smije se upariti s drugim stupcem.
  const poStupcu = new Map<number, Vrijednost[]>();
  for (const red of parsirana.redci) {
    red.forEach((celija, j) => {
      const broj = parsirajBroj(celija);
      const ostatak = celija.replace(/[\d.,\s%€$+\-–—/()]/g, "");
      if (broj && ostatak.length <= 3) {
        if (!poStupcu.has(j)) poStupcu.set(j, []);
        poStupcu.get(j)!.push({
          v: broj.vrijednost, decimale: broj.decimale,
          tezina: tezinaVrijednosti(broj.vrijednost, broj.decimale),
        });
      }
    });
  }
  normalna.stupciVrijednosti = [...poStupcu.values()].filter((c) => c.length >= 2);
  predmemorijaTablica.set(t, normalna);
  return normalna;
}

// Mali rjecnik zaglavlja: englesko zaglavlje svodi se na hrvatsko.
const PRIJEVOD_ZAGLAVLJA: Record<string, string> = {
  year: "godina", share: "udio", percentage: "postotak", percent: "postotak",
  total: "ukupno", average: "prosjek", mean: "srednja", value: "vrijednost",
  number: "broj", count: "broj", group: "skupina", category: "kategorija",
  region: "regija", county: "zupanija", city: "grad", age: "dob",
  gender: "spol", men: "muskarci", women: "zene", male: "muskarci",
  female: "zene", students: "studenti", pupils: "ucenici",
  teachers: "nastavnici", schools: "skole", price: "cijena",
  cost: "trosak", income: "prihod", rate: "stopa", index: "indeks",
  change: "promjena", growth: "rast", area: "povrsina",
  population: "stanovnistvo", households: "kucanstva",
};

function znackeZaglavlja(zaglavlja: string[]): Set<string> {
  const znacke = new Set<string>();
  for (const z of zaglavlja) {
    for (const rijec of fold(z).split(/\s+/)) {
      if (rijec.length < 3 || /^\d+$/.test(rijec)) continue;
      znacke.add(Object.hasOwn(PRIJEVOD_ZAGLAVLJA, rijec) ? PRIJEVOD_ZAGLAVLJA[rijec] : rijec);
    }
  }
  return znacke;
}

// --- slike ---

export interface OtisakSlike {
  varijante: { naziv: string; aHash: string; dHash: string }[];
  // Ravna ili gotovo prazna slika: otisak ne nosi signal.
  ravna: boolean;
  udioTinte: number;
  // Profil tinte po stupcima i retcima, 32 i 24 pojasa. Grafikon
  // istog predloska s drugim podacima ima blizak otisak, ali drugi
  // profil: visine stupaca su podaci.
  profilStupaca: number[];
  profilRedaka: number[];
}

function izrezi(sivi: number[][], x0: number, y0: number, x1: number, y1: number): number[][] {
  const h = sivi.length, w = sivi[0]?.length ?? 0;
  const a = Math.floor(x0 * w), b = Math.max(a + 1, Math.floor(x1 * w));
  const c = Math.floor(y0 * h), d = Math.max(c + 1, Math.floor(y1 * h));
  return sivi.slice(c, d).map((red) => red.slice(a, b));
}

export function otisakSlike(sivi: number[][]): OtisakSlike {
  const ravno = sivi.flat();
  const prosjek = ravno.reduce((z, x) => z + x, 0) / Math.max(1, ravno.length);
  const varijanca = ravno.reduce((z, x) => z + (x - prosjek) ** 2, 0) /
    Math.max(1, ravno.length);
  // Tinta: pikseli znatno tamniji od najsvjetlije razine slike.
  const najsvjetlije = Math.max(...ravno, 1);
  const tinta = ravno.filter((x) => x < najsvjetlije - 60).length;
  const varijante = [
    { naziv: "cijela", slika: sivi },
    { naziv: "sredina", slika: izrezi(sivi, 0.08, 0.08, 0.92, 0.92) },
    { naziv: "izrez 5", slika: izrezi(sivi, 0.05, 0.05, 0.95, 0.95) },
    { naziv: "izrez 12", slika: izrezi(sivi, 0.12, 0.12, 0.88, 0.88) },
    { naziv: "bez vrha", slika: izrezi(sivi, 0, 0.14, 1, 1) },
    { naziv: "bez dna", slika: izrezi(sivi, 0, 0, 1, 0.86) },
  ].map((v) => ({
    naziv: v.naziv, aHash: aHashSlike(v.slika), dHash: dHashSlike(v.slika),
  }));
  const rasponTame = Math.max(1, najsvjetlije - Math.min(...ravno));
  const profil = (poStupcima: boolean, pojasa: number): number[] => {
    const h = sivi.length, w = sivi[0]?.length ?? 0;
    const duljina = poStupcima ? w : h;
    const out = new Array(pojasa).fill(0);
    const broj = new Array(pojasa).fill(0);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pojas = Math.min(pojasa - 1,
          Math.floor((poStupcima ? x : y) / Math.max(1, duljina) * pojasa));
        broj[pojas]++;
        // Tezina tame 0 do 1 prema rasponu slike: monotona promjena
        // kontrasta i svjetline cuva oblik profila.
        out[pojas] += Math.max(0, Math.min(1, (najsvjetlije - sivi[y][x]) / rasponTame));
      }
    }
    return out.map((v, i) => broj[i] ? v / broj[i] : 0);
  };
  return {
    varijante,
    ravna: Math.sqrt(varijanca) < 8,
    udioTinte: zaokruzi(tinta / Math.max(1, ravno.length)),
    profilStupaca: profil(true, 32),
    profilRedaka: profil(false, 24),
  };
}

// Korelacija profila uz pomak i promjenu mjerila: uklanjanje naslova
// ili izrezivanje rasteze profil, ne mijenja mu oblik.
function korelacijaProfila(a: number[], b: number[]): number {
  let najbolja = -1;
  const uzorak = (niz: number[], x: number): number | null => {
    if (x < 0 || x > niz.length - 1) return null;
    const i = Math.floor(x), f = x - i;
    return niz[i] * (1 - f) + (niz[Math.min(i + 1, niz.length - 1)] * f);
  };
  for (const skala of [0.8, 0.88, 0.94, 1, 1.06, 1.14, 1.25]) {
    for (let pomak = -4; pomak <= 4; pomak++) {
      const parovi: [number, number][] = [];
      for (let i = 0; i < a.length; i++) {
        const y = uzorak(b, i * skala + pomak);
        if (y !== null) parovi.push([a[i], y]);
      }
      if (parovi.length < 10) continue;
      const ma = parovi.reduce((z, p) => z + p[0], 0) / parovi.length;
      const mb = parovi.reduce((z, p) => z + p[1], 0) / parovi.length;
      let brojnik = 0, va = 0, vb = 0;
      for (const [x, y] of parovi) {
        brojnik += (x - ma) * (y - mb);
        va += (x - ma) ** 2;
        vb += (y - mb) ** 2;
      }
      const korelacija = va && vb ? brojnik / Math.sqrt(va * vb) : 0;
      najbolja = Math.max(najbolja, korelacija);
    }
  }
  return najbolja;
}

const komplement = (hash: string): string =>
  hash.split("").map((b) => b === "1" ? "0" : "1").join("");

export interface UsporedbaOtisaka {
  udaljenost: number; // zbroj aHash i dHash razlika najbolje varijante, 0 do 128
  varijanta: string;
  inverzna: boolean;
  slicnost: number;
  // Korelacija profila tinte, -1 do 1. Isti predlozak s drugim
  // podacima pada ovdje i kad je otisak blizak.
  profil: number;
}

export function usporediOtiskeSlika(a: OtisakSlike, b: OtisakSlike): UsporedbaOtisaka {
  const profil = Math.min(
    korelacijaProfila(a.profilStupaca, b.profilStupaca),
    korelacijaProfila(a.profilRedaka, b.profilRedaka));
  // Inverzna slika: tinta postaje pozadina, pa se profil okrece.
  const profilInverzni = Math.min(
    korelacijaProfila(a.profilStupaca, b.profilStupaca.map((v) => 1 - v)),
    korelacijaProfila(a.profilRedaka, b.profilRedaka.map((v) => 1 - v)));
  let najbolje: UsporedbaOtisaka = {
    udaljenost: 128, varijanta: "", inverzna: false, slicnost: 0, profil,
  };
  for (const va of a.varijante) {
    for (const vb of b.varijante) {
      // Obicna usporedba: aHash i dHash zajedno.
      const udaljenost = hammingUdaljenost(va.aHash, vb.aHash) +
        hammingUdaljenost(va.dHash, vb.dHash);
      if (udaljenost < najbolje.udaljenost) {
        najbolje = {
          udaljenost, varijanta: `${va.naziv} ~ ${vb.naziv}`,
          inverzna: false, slicnost: zaokruzi(1 - udaljenost / 128), profil,
        };
      }
      // Inverzna: dHash prag nije simetrican, pa inverznu sliku nosi
      // komplement aHasha, udvostrucen na istu ljestvicu.
      const udaljenostInverzna =
        2 * hammingUdaljenost(va.aHash, komplement(vb.aHash));
      if (udaljenostInverzna < najbolje.udaljenost) {
        najbolje = {
          udaljenost: udaljenostInverzna,
          varijanta: `${va.naziv} ~ ${vb.naziv}`,
          inverzna: true,
          slicnost: zaokruzi(1 - udaljenostInverzna / 128),
          profil: profilInverzni,
        };
      }
    }
  }
  return najbolje;
}

interface NormalnaSlika {
  id: string;
  otisak: OtisakSlike | null;
  oznake: Set<string>;
  brojeviOznaka: Vrijednost[];
  izvor: string;
  vrstaIzvora: VrstaIzvoraPriloga;
}

const OPCE_OZNAKE = new Set([
  "slika", "grafikon", "tablica", "figure", "chart", "table", "izvor",
  "source", "godina", "year", "udio", "postotak", "broj", "ukupno",
  "prosjek", "vrijednost", "prikaz", "raspodjela", "kretanje",
]);

function oznakeTeksta(tekst: string): { rijeci: Set<string>; brojevi: Vrijednost[] } {
  const rijeci = new Set<string>();
  for (const rijec of fold(tekst).split(/\s+/)) {
    if (rijec.length >= 4 && !/^\d+$/.test(rijec) && !OPCE_OZNAKE.has(rijec)) {
      rijeci.add(rijec);
    }
  }
  const brojevi: Vrijednost[] = [];
  for (const m of tekst.matchAll(/-?\d[\d.,]*/g)) {
    const broj = parsirajBroj(m[0]);
    if (broj) {
      brojevi.push({
        v: broj.vrijednost, decimale: broj.decimale,
        tezina: tezinaVrijednosti(broj.vrijednost, broj.decimale),
      });
    }
  }
  return { rijeci, brojevi };
}

function normalnaSlika(s: SlikaUlaz, indeks: number): NormalnaSlika {
  const spremljena = predmemorijaSlika.get(s);
  if (spremljena) return spremljena;
  const oznake = oznakeTeksta(`${s.oznake ?? ""} ${s.natpis ?? ""}`);
  const normalna: NormalnaSlika = {
    id: s.id ?? `slika ${indeks + 1}`,
    otisak: s.sivi?.length && s.sivi[0]?.length ? otisakSlike(s.sivi) : null,
    oznake: oznake.rijeci,
    brojeviOznaka: oznake.brojevi,
    izvor: fold(s.izvor ?? ""),
    vrstaIzvora: s.vrstaIzvora ?? (s.izvor ? "citirana" : "nepoznato"),
  };
  predmemorijaSlika.set(s, normalna);
  return normalna;
}

// --- podaci u tekstu ---

// Vrijednosti iz teksta izvan redaka tablice. Godine, brojevi
// odjeljaka i stranica nose malu tezinu vec u tezini vrijednosti,
// a ovdje se dodatno izbacuju brojevi uz rijeci slika, tablica,
// stranica i poglavlje.
export function vrijednostiIzTeksta(tekst: string): Vrijednost[] {
  const vrijednosti: Vrijednost[] = [];
  for (const redak of tekst.split(/\r?\n/)) {
    const r = redak.trim();
    if (!r || r.includes("|") || r.includes("\t")) continue;
    for (const m of r.matchAll(/-?\d[\d.,]*\s*%?/g)) {
      const prije = r.slice(Math.max(0, m.index - 22), m.index).toLowerCase();
      if (/(slika|tablica|grafikon|stranica|str\.|poglavlje|odjeljak|članak|clanak|stavak|figure|table|page)\s*$/.test(prije)) continue;
      const broj = parsirajBroj(m[0]);
      if (!broj) continue;
      vrijednosti.push({
        v: broj.vrijednost, decimale: broj.decimale,
        tezina: tezinaVrijednosti(broj.vrijednost, broj.decimale),
      });
    }
  }
  return vrijednosti;
}

// --- kohorta ---

interface Ucestalost {
  // 0,15 do 1: vrijednost ili oznaka iz mnogih radova kohorte nosi manje.
  tezinaVrijednostiKohorte: (v: Vrijednost) => number;
  tezinaOznake: (oznaka: string) => number;
  cestaSlika: (aHash: string) => boolean;
  velicina: number;
}

const kljucVrijednosti = (v: Vrijednost): string =>
  String(Math.round(v.v * 100) / 100);

const predmemorijaKohorte = new WeakMap<PriloziRada[], Ucestalost>();

function ucestalostIzKohorte(kohorta: PriloziRada[] | undefined): Ucestalost {
  if (kohorta) {
    const spremljena = predmemorijaKohorte.get(kohorta);
    if (spremljena) return spremljena;
  }
  const izracunata = izracunajUcestalost(kohorta);
  if (kohorta) predmemorijaKohorte.set(kohorta, izracunata);
  return izracunata;
}

function izracunajUcestalost(kohorta: PriloziRada[] | undefined): Ucestalost {
  if (!kohorta || kohorta.length < 5) {
    return {
      tezinaVrijednostiKohorte: () => 1, tezinaOznake: () => 1,
      cestaSlika: () => false, velicina: kohorta?.length ?? 0,
    };
  }
  const dfVrijednosti = new Map<string, number>();
  const dfOznaka = new Map<string, number>();
  const dfSlika = new Map<string, number>();
  for (const rad of kohorta) {
    const vrijednosti = new Set<string>();
    for (const t of rad.tablice ?? []) {
      for (const v of normalnaTablica(t, 0).vrijednosti) {
        vrijednosti.add(kljucVrijednosti(v));
      }
    }
    if (rad.tekst) {
      for (const v of vrijednostiIzTeksta(rad.tekst)) {
        vrijednosti.add(kljucVrijednosti(v));
      }
    }
    for (const k of vrijednosti) dfVrijednosti.set(k, (dfVrijednosti.get(k) ?? 0) + 1);
    const oznake = new Set<string>();
    for (const s of rad.slike ?? []) {
      const n = normalnaSlika(s, 0);
      for (const o of n.oznake) oznake.add(o);
      const aHash = n.otisak?.varijante[0]?.aHash;
      if (aHash) dfSlika.set(aHash, (dfSlika.get(aHash) ?? 0) + 1);
    }
    for (const o of oznake) dfOznaka.set(o, (dfOznaka.get(o) ?? 0) + 1);
  }
  const n = kohorta.length;
  const tezina = (df: number) => df === 0 ? 1
    : Math.max(0.15, Math.min(1, Math.log((n + 1) / (df + 1)) / Math.log(n + 1) * 1.6));
  return {
    velicina: n,
    tezinaVrijednostiKohorte: (v) => tezina(dfVrijednosti.get(kljucVrijednosti(v)) ?? 0),
    tezinaOznake: (o) => tezina(dfOznaka.get(o) ?? 0),
    cestaSlika: (aHash) => (dfSlika.get(aHash) ?? 0) >= Math.max(3, Math.ceil(n * 0.4)),
  };
}

// --- signali ---

const istiCitiraniIzvor = (
  a: { izvor: string }, b: { izvor: string },
): boolean => a.izvor.length >= 4 && a.izvor === b.izvor;

function signalOtiskaSlike(
  slikeA: NormalnaSlika[], slikeB: NormalnaSlika[],
  u: Ucestalost, dopustene: Set<string>, iskljuceno: string[],
): SignalPriloga {
  const A = slikeA.filter((s) => s.otisak && !s.otisak.ravna);
  const B = slikeB.filter((s) => s.otisak && !s.otisak.ravna);
  if (!A.length || !B.length) {
    return {
      naziv: "slika-otisak", dostupan: false, ocjena: 0, jak: false,
      vrloJak: false,
      razlog: "Nema slike s upotrebljivim otiskom na obje strane, ravne slike se ne boduju.",
      dokazi: [],
    };
  }
  let najbolje: { a: NormalnaSlika; b: NormalnaSlika; u: UsporedbaOtisaka } | null = null;
  for (const a of A) {
    for (const b of B) {
      const aHashA = a.otisak!.varijante[0].aHash;
      const aHashB = b.otisak!.varijante[0].aHash;
      if (dopustene.has(aHashA) || dopustene.has(aHashB)) {
        iskljuceno.push(`dopustena slika: ${a.id} i ${b.id}`);
        continue;
      }
      if (istiCitiraniIzvor(a, b)) {
        iskljuceno.push(`isti citirani izvor slike: ${a.id} i ${b.id}`);
        continue;
      }
      if (u.cestaSlika(aHashA) && u.cestaSlika(aHashB)) {
        iskljuceno.push(`slika cesta u kohorti: ${a.id} i ${b.id}`);
        continue;
      }
      const usporedba = usporediOtiskeSlika(a.otisak!, b.otisak!);
      if (!najbolje || usporedba.udaljenost < najbolje.u.udaljenost) {
        najbolje = { a, b, u: usporedba };
      }
    }
  }
  if (!najbolje) {
    return {
      naziv: "slika-otisak", dostupan: false, ocjena: 0, jak: false,
      vrloJak: false,
      razlog: "Svi parovi slika iskljuceni su kao dopusteni, citirani ili cesti u kohorti.",
      dokazi: [],
    };
  }
  const d = najbolje.u.udaljenost;
  // Prag iz mjerenja: ista slika nakon izreza, promjene velicine i
  // kontrasta ostaje unutar 6 razlicitih bitova od 128 na najboljoj
  // varijanti i zadrzava profil tinte. Grafikon istog predloska s
  // drugim podacima zna biti blizak, okvir nosi otisak, pa blizina
  // bez gotovo istog otiska daje samo srednju razinu provjere.
  const ocjena = Math.max(0, 1 - d / 28) *
    Math.max(0, Math.min(1, (najbolje.u.profil - 0.5) / 0.5));
  const jak = d <= 6 && najbolje.u.profil >= 0.88;
  return {
    naziv: "slika-otisak", dostupan: true, ocjena: zaokruzi(ocjena),
    jak, vrloJak: false,
    razlog: jak
      ? "Otisci slika gotovo se podudaraju, vjerojatno ista slika nakon promjene velicine, kontrasta ili izreza."
      : "Nijedan par slika ne podudara se po otisku iznad uobicajenog predloska.",
    dokazi: [
      `${najbolje.a.id} ~ ${najbolje.b.id}: ${d} razlicitih bitova od 128, varijanta ${najbolje.u.varijanta}${najbolje.u.inverzna ? ", inverzna slika" : ""}, profil tinte ${Math.round(najbolje.u.profil * 100)} posto`,
    ],
  };
}

function signalOznakaSlike(
  slikeA: NormalnaSlika[], slikeB: NormalnaSlika[],
  u: Ucestalost, iskljuceno: string[],
): SignalPriloga {
  let najbolje: {
    a: NormalnaSlika; b: NormalnaSlika; ocjena: number;
    zajednicke: string[]; brojevi: UsporedbaVrijednosti;
  } | null = null;
  for (const a of slikeA) {
    for (const b of slikeB) {
      if (istiCitiraniIzvor(a, b)) continue;
      if (Math.min(a.oznake.size, b.oznake.size) < 3 &&
          Math.min(a.brojeviOznaka.length, b.brojeviOznaka.length) < 3) continue;
      const zajednicke = [...a.oznake].filter((o) => b.oznake.has(o));
      const tezinaZajednickih = zajednicke.reduce((z, o) => z + u.tezinaOznake(o), 0);
      const tezinaA = [...a.oznake].reduce((z, o) => z + u.tezinaOznake(o), 0);
      const tezinaB = [...b.oznake].reduce((z, o) => z + u.tezinaOznake(o), 0);
      const ocjenaRijeci = tezinaA + tezinaB
        ? (2 * tezinaZajednickih) / (tezinaA + tezinaB) : 0;
      const brojevi = usporediVrijednosti(
        a.brojeviOznaka, b.brojeviOznaka, u.tezinaVrijednostiKohorte);
      const ocjena = Math.max(ocjenaRijeci, brojevi.ocjena);
      if (!najbolje || ocjena > najbolje.ocjena) {
        najbolje = { a, b, ocjena, zajednicke, brojevi };
      }
    }
  }
  if (!najbolje) {
    return {
      naziv: "slika-oznake", dostupan: false, ocjena: 0, jak: false,
      vrloJak: false,
      razlog: "Premalo OCR oznaka ili natpisa slika za usporedbu.",
      dokazi: [],
    };
  }
  // Rijeci teme i gradova dijele posteni radovi istog kolegija, pa
  // same rijeci nose jak signal tek uz gotovo iste oznake. Brojevi
  // u oznakama prepoznatljiviji su od rijeci.
  const jak = (najbolje.ocjena >= 0.85 && najbolje.zajednicke.length >= 7) ||
    (najbolje.brojevi.ocjena >= 0.6 && najbolje.brojevi.prepoznatljivo >= 3);
  return {
    naziv: "slika-oznake", dostupan: true,
    ocjena: zaokruzi(najbolje.ocjena), jak, vrloJak: false,
    razlog: jak
      ? "Oznake i brojevi u slici podudaraju se, i kad je grafikon precrtan drugom bojom ili tipom."
      : "Oznake slika ne podudaraju se iznad uobicajenih rijeci teme.",
    dokazi: [
      `${najbolje.a.id} ~ ${najbolje.b.id}: zajednicke oznake ${najbolje.zajednicke.slice(0, 10).join(", ") || "nema"}`,
      ...(najbolje.brojevi.upareno
        ? [`brojevi u oznakama: ${najbolje.brojevi.primjeri.join(", ")}`] : []),
    ],
  };
}

// Usporedba tablica po stupcima: stupci se uparuju pohlepno po
// najboljoj ocjeni, svaki stupac smije imati svoj omjer jedinice,
// a vrijednost se ne uparuje preko stupaca.
function usporediTablicePoStupcima(
  a: NormalnaTablica, b: NormalnaTablica, u: Ucestalost,
): UsporedbaVrijednosti {
  const stupciA = a.stupciVrijednosti.length ? a.stupciVrijednosti : [a.vrijednosti];
  const stupciB = b.stupciVrijednosti.length ? b.stupciVrijednosti : [b.vrijednosti];
  const kandidati: { i: number; j: number; v: UsporedbaVrijednosti }[] = [];
  stupciA.forEach((stupacA, i) => {
    stupciB.forEach((stupacB, j) => {
      kandidati.push({
        i, j,
        v: usporediVrijednosti(stupacA, stupacB, u.tezinaVrijednostiKohorte),
      });
    });
  });
  kandidati.sort((x, y) => y.v.uparenaTezina - x.v.uparenaTezina);
  const koristeniA = new Set<number>(), koristeniB = new Set<number>();
  let upareno = 0, uparenaTezina = 0, prepoznatljivo = 0;
  const omjeri: number[] = [];
  const primjeri: string[] = [];
  for (const k of kandidati) {
    if (koristeniA.has(k.i) || koristeniB.has(k.j)) continue;
    if (k.v.upareno === 0) continue;
    koristeniA.add(k.i);
    koristeniB.add(k.j);
    upareno += k.v.upareno;
    uparenaTezina += k.v.uparenaTezina;
    prepoznatljivo += k.v.prepoznatljivo;
    if (k.v.omjer !== 1) omjeri.push(k.v.omjer);
    primjeri.push(...k.v.primjeri);
  }
  const tezina = (stupci: Vrijednost[][]) => stupci.flat()
    .reduce((z, x) => z + x.tezina * u.tezinaVrijednostiKohorte(x), 0);
  const ukupna = tezina(stupciA) + tezina(stupciB);
  return {
    ocjena: ukupna ? (2 * uparenaTezina) / ukupna : 0,
    upareno, uparenaTezina, prepoznatljivo,
    omjer: omjeri[0] ?? 1,
    primjeri: primjeri.slice(0, 6),
  };
}

function signalVrijednostiTablice(
  tabliceA: NormalnaTablica[], tabliceB: NormalnaTablica[],
  u: Ucestalost, iskljuceno: string[],
): SignalPriloga {
  let najbolje: {
    a: NormalnaTablica; b: NormalnaTablica; v: UsporedbaVrijednosti;
  } | null = null;
  for (const a of tabliceA) {
    for (const b of tabliceB) {
      if (istiCitiraniIzvor(a, b)) {
        iskljuceno.push(`isti citirani izvor tablice: ${a.id} i ${b.id}`);
        continue;
      }
      if (Math.min(a.vrijednosti.length, b.vrijednosti.length) < 4) continue;
      const v = usporediTablicePoStupcima(a, b, u);
      if (!najbolje || v.ocjena > najbolje.v.ocjena) najbolje = { a, b, v };
    }
  }
  if (!najbolje) {
    return {
      naziv: "tablica-vrijednosti", dostupan: false, ocjena: 0,
      jak: false, vrloJak: false,
      razlog: "Nema para tablica s najmanje cetiri vrijednosti na obje strane.",
      dokazi: [],
    };
  }
  const { v } = najbolje;
  const jak = v.ocjena >= 0.55 && v.prepoznatljivo >= 4;
  const vrloJak = v.ocjena >= 0.6 && v.prepoznatljivo >= 10;
  return {
    naziv: "tablica-vrijednosti", dostupan: true,
    ocjena: zaokruzi(v.ocjena), jak, vrloJak,
    razlog: jak
      ? "Vrijednosti tablica podudaraju se neovisno o redoslijedu redaka i imenima zaglavlja."
      : "Vrijednosti tablica ne podudaraju se iznad uobicajenih i javnih vrijednosti.",
    dokazi: [
      `${najbolje.a.id} ~ ${najbolje.b.id}: upareno ${v.upareno} vrijednosti, od toga ${v.prepoznatljivo} prepoznatljivih${v.omjer !== 1 ? `, omjer jedinice ${v.omjer}` : ""}`,
      ...(v.primjeri.length ? [`primjeri: ${v.primjeri.join(", ")}`] : []),
    ],
  };
}

function lcsDuljina(a: string[], b: string[]): number {
  const dp = new Array(b.length + 1).fill(0);
  for (const x of a) {
    let prije = 0;
    for (let j = 1; j <= b.length; j++) {
      const staro = dp[j];
      dp[j] = x === b[j - 1] ? prije + 1 : Math.max(dp[j], dp[j - 1]);
      prije = staro;
    }
  }
  return dp[b.length];
}

function signalStruktureTablice(
  tabliceA: NormalnaTablica[], tabliceB: NormalnaTablica[],
): SignalPriloga {
  let najbolje: {
    a: NormalnaTablica; b: NormalnaTablica; ocjena: number;
    zaglavlja: number; kljucevi: number; oblik: number;
  } | null = null;
  for (const a of tabliceA) {
    for (const b of tabliceB) {
      if (istiCitiraniIzvor(a, b)) continue;
      if (Math.min(a.redaka, b.redaka) < 3) continue;
      const zA = znackeZaglavlja(a.zaglavlja), zB = znackeZaglavlja(b.zaglavlja);
      const zajednicka = [...zA].filter((z) => zB.has(z)).length;
      const zaglavlja = zA.size + zB.size
        ? (2 * zajednicka) / (zA.size + zB.size) : 0;
      const kljucevi = Math.min(a.kljucevi.length, b.kljucevi.length) >= 3
        ? (2 * lcsDuljina(a.kljucevi, b.kljucevi)) /
          (a.kljucevi.length + b.kljucevi.length)
        : 0;
      const oblik = 1 - Math.min(1,
        (Math.abs(a.redaka - b.redaka) / Math.max(a.redaka, b.redaka) +
         Math.abs(a.stupaca - b.stupaca) / Math.max(a.stupaca, b.stupaca, 1)) / 2);
      const ocjena = 0.45 * zaglavlja + 0.4 * kljucevi + 0.15 * oblik;
      if (!najbolje || ocjena > najbolje.ocjena) {
        najbolje = { a, b, ocjena, zaglavlja, kljucevi, oblik };
      }
    }
  }
  if (!najbolje) {
    return {
      naziv: "tablica-struktura", dostupan: false, ocjena: 0,
      jak: false, vrloJak: false,
      razlog: "Nema para tablica s najmanje tri retka na obje strane.",
      dokazi: [],
    };
  }
  // Struktura sama nikad nije vrlo jaka: isti zadatak daje isti oblik.
  const jak = najbolje.ocjena >= 0.8 && najbolje.kljucevi >= 0.8;
  return {
    naziv: "tablica-struktura", dostupan: true,
    ocjena: zaokruzi(najbolje.ocjena), jak, vrloJak: false,
    razlog: jak
      ? "Oblik tablice, zaglavlja i redoslijed kljuceva redaka podudaraju se."
      : "Struktura tablica ne podudara se iznad oblika koji daje isti zadatak.",
    dokazi: [
      `${najbolje.a.id} (${najbolje.a.redaka} redaka, ${najbolje.a.stupaca} stupaca) ~ ${najbolje.b.id} (${najbolje.b.redaka} redaka, ${najbolje.b.stupaca} stupaca): zaglavlja ${Math.round(najbolje.zaglavlja * 100)} posto, kljucevi redaka ${Math.round(najbolje.kljucevi * 100)} posto`,
    ],
  };
}

function signalPodataka(
  a: PriloziRada, b: PriloziRada, u: Ucestalost,
): SignalPriloga {
  const A = a.tekst ? vrijednostiIzTeksta(a.tekst) : [];
  const B = b.tekst ? vrijednostiIzTeksta(b.tekst) : [];
  if (Math.min(A.length, B.length) < 4) {
    return {
      naziv: "podaci-nizovi", dostupan: false, ocjena: 0, jak: false,
      vrloJak: false,
      razlog: "Premalo brojeva u tekstu izvan tablica za signal podataka.",
      dokazi: [],
    };
  }
  const v = usporediVrijednosti(A, B, u.tezinaVrijednostiKohorte);
  const jak = v.ocjena >= 0.5 && v.prepoznatljivo >= 5;
  const vrloJak = v.ocjena >= 0.7 && v.prepoznatljivo >= 6;
  return {
    naziv: "podaci-nizovi", dostupan: true, ocjena: zaokruzi(v.ocjena),
    jak, vrloJak,
    razlog: jak
      ? "Nizovi podataka u tekstu podudaraju se, brojevi ostaju isti i nakon prijevoda i preformuliranja."
      : "Brojevi u tekstu ne podudaraju se iznad uobicajenih i javnih vrijednosti.",
    dokazi: [
      `upareno ${v.upareno} vrijednosti, od toga ${v.prepoznatljivo} prepoznatljivih${v.omjer !== 1 ? `, omjer jedinice ${v.omjer}` : ""}`,
      ...(v.primjeri.length ? [`primjeri: ${v.primjeri.join(", ")}`] : []),
    ],
  };
}

// --- glavna usporedba ---

export function usporediPriloge(
  a: PriloziRada, b: PriloziRada, opcije: OpcijePriloga = {},
): IzvjestajPriloga {
  const u = ucestalostIzKohorte(opcije.kohorta);
  const dopustene = new Set(opcije.dopusteneSlike ?? []);
  const iskljuceno: string[] = [];
  const slikeA = (a.slike ?? []).map(normalnaSlika);
  const slikeB = (b.slike ?? []).map(normalnaSlika);
  const tabliceA = (a.tablice ?? []).map(normalnaTablica);
  const tabliceB = (b.tablice ?? []).map(normalnaTablica);

  const signali = [
    signalOtiskaSlike(slikeA, slikeB, u, dopustene, iskljuceno),
    signalOznakaSlike(slikeA, slikeB, u, iskljuceno),
    signalVrijednostiTablice(tabliceA, tabliceB, u, iskljuceno),
    signalStruktureTablice(tabliceA, tabliceB),
    signalPodataka(a, b, u),
  ];
  const tezineSignala: Record<NazivSignalaPriloga, number> = {
    "tablica-vrijednosti": 0.3, "podaci-nizovi": 0.25,
    "slika-otisak": 0.2, "slika-oznake": 0.15, "tablica-struktura": 0.1,
  };
  const dostupni = signali.filter((s) => s.dostupan);
  const zbrojTezina = dostupni.reduce((z, s) => z + tezineSignala[s.naziv], 0);
  const ukupna = zbrojTezina
    ? dostupni.reduce((z, s) => z + s.ocjena * tezineSignala[s.naziv], 0) / zbrojTezina
    : 0;
  const jaki = signali.filter((s) => s.jak).map((s) => s.naziv);
  const sadrzajni: NazivSignalaPriloga[] = [
    "slika-oznake", "tablica-vrijednosti", "podaci-nizovi",
  ];
  const imaSadrzajni = jaki.some((n) => sadrzajni.includes(n));
  const imaVrloJak = signali.some((s) => s.vrloJak);
  const dovoljno = dostupni.length > 0;
  // Struktura tablice ne broji se u dva signala za visoku razinu:
  // isti zadatak postenim radovima daje isti oblik i zaglavlja.
  const jakiBezStrukture = jaki.filter((n) => n !== "tablica-struktura");

  let razina: IzvjestajPriloga["razina"] = "niska";
  if (dovoljno && ((jakiBezStrukture.length >= 2 && imaSadrzajni) || imaVrloJak)) {
    razina = "visoka";
  } else if (dovoljno && (jaki.length >= 1 || ukupna >= 0.45)) {
    razina = "srednja";
  }

  const bezIzvora = {
    prvi: [
      ...slikeA.filter((s) => s.vrstaIzvora === "nepoznato").map((s) => s.id),
      ...tabliceA.filter((t) => t.vrstaIzvora === "nepoznato").map((t) => t.id),
    ],
    drugi: [
      ...slikeB.filter((s) => s.vrstaIzvora === "nepoznato").map((s) => s.id),
      ...tabliceB.filter((t) => t.vrstaIzvora === "nepoznato").map((t) => t.id),
    ],
  };

  return {
    razina,
    ukupnaOcjena: zaokruzi(ukupna),
    jakiSignali: jaki,
    signali,
    iskljuceno: [...new Set(iskljuceno)],
    bezIzvora,
    dovoljnoPriloga: dovoljno,
    napomena: !dovoljno
      ? "Nema priloga za usporedbu. Niska razina ovdje znaci da signal nije dostupan, ne da su prilozi izvorni."
      : razina === "visoka"
        ? "Prilozi se podudaraju u najmanje dva neovisna signala ili u iznimno mnogo prepoznatljivih vrijednosti. To je razlog za provjeru izvora i razgovor sa studentom, ne ocjena krivnje."
        : razina === "srednja"
          ? "Jedan signal priloga odskace. Provjerite deklaraciju izvora i citiranje prije bilo kakvog zakljucka."
          : "Slike, tablice i podaci ne podudaraju se iznad uobicajenih shema, javnih vrijednosti i oblika zadatka.",
    granice: [...GRANICE_PRILOGA],
  };
}

export function tekstIzvjestajaPriloga(izvjestaj: IzvjestajPriloga): string {
  const retci = [
    `Razina slicnosti priloga: ${izvjestaj.razina} (ukupno ${Math.round(izvjestaj.ukupnaOcjena * 100)} posto). Slicnost priloga nije ocjena krivnje.`,
    izvjestaj.napomena,
  ];
  for (const s of izvjestaj.signali) {
    retci.push(`${s.naziv}: ${s.dostupan ? Math.round(s.ocjena * 100) + " posto" : "nije dostupan"}${s.jak ? ", jak signal" : ""}. ${s.razlog}`);
    for (const d of s.dokazi.slice(0, 4)) retci.push(`  ${d}`);
  }
  if (izvjestaj.iskljuceno.length) {
    retci.push("Iskljuceno prije bodovanja: " + izvjestaj.iskljuceno.join("; "));
  }
  if (izvjestaj.bezIzvora.prvi.length || izvjestaj.bezIzvora.drugi.length) {
    retci.push(
      `Bez deklaracije izvora: prvi rad ${izvjestaj.bezIzvora.prvi.join(", ") || "nema"}, drugi rad ${izvjestaj.bezIzvora.drugi.join(", ") || "nema"}.`);
  }
  return retci.join("\n");
}
