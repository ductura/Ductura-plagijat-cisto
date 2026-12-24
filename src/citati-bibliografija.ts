// Citati i bibliografija, prototip izvan produkcije.
//
// Provjerava sklad citata u tekstu i popisa literature: citat bez
// stavke i stavka bez citata, dug navod bez izvora, doslovan odlomak
// iz dostavljenog izvornog teksta bez navodnika ili bez izvora,
// nepodudaranje autora, godine, naslova i DOI-ja prema dostavljenom
// katalogu izvora (na primjer rezultat upita u Crossref ili Dabar),
// oblik DOI-ja, dvostruke i nepotpune stavke, dvosmislen citat i
// prevelik udio doslovnog citiranja.
//
// Svaki nalaz ima mjesto, razlog i prijedlog. Nema ocjene krivnje i
// nema AI postotka. Nalaz znaci "provjerite", ne "student je kriv":
// izvor moze postojati izvan kataloga, stil citiranja moze biti
// propisan drugacije, a doslovan niz moze biti standardna definicija.
// Nastavnik odlucuje, student vidi isti izvjestaj.

export type VrstaNalazaCitata =
  | "citat-bez-stavke"
  | "stavka-bez-citata"
  | "nema-bibliografije"
  | "bibliografija-ne-odgovara-citatima"
  | "godina-ne-podudara"
  | "autor-ne-podudara"
  | "naslov-ne-podudara"
  | "doi-ne-podudara"
  | "doi-los-oblik"
  | "izvor-nije-pronadjen-u-katalogu"
  | "nepotpuna-stavka"
  | "dvostruka-stavka"
  | "dvosmislen-citat"
  | "godina-u-buducnosti"
  | "navod-bez-izvora"
  | "doslovan-odlomak-bez-navodnika"
  | "doslovan-odlomak-bez-izvora"
  | "previse-doslovnog-citiranja"
  | "predug-citat"
  | "sekundarno-citiranje";

export interface MjestoNalaza {
  redak: number; // 1-indeksiran redak u predanom tekstu
  isjecak: string;
}

export interface NalazCitata {
  vrsta: VrstaNalazaCitata;
  razina: "info" | "provjeriti";
  mjesto: MjestoNalaza;
  razlog: string;
  prijedlog: string;
  detalji?: Record<string, string | number>;
}

export interface KatalogIzvora {
  doi?: string;
  naslov: string;
  autori: string[]; // prezimena
  godina: number;
}

export interface IzvorniTekst {
  oznaka: string;
  tekst: string;
  autori?: string[]; // prezimena, za provjeru citata uz odlomak
  godina?: number;
}

export interface OpcijeCitata {
  // Rezultat provjere postojanja izvora, na primjer odgovori
  // Cross refa i Dabra za stavke ovog rada. Modul sam ne ide na mrežu.
  katalog?: KatalogIzvora[];
  // Je li katalog potpun za ovaj rad. Ako nije, nepoznat izvor se ne
  // prijavljuje, provjeravaju se samo podudaranja pronađenih.
  katalogPotpun?: boolean;
  // Izvorni tekstovi za provjeru doslovnog odlomka bez navodnika.
  izvorniTekstovi?: IzvorniTekst[];
  pragDugogNavodaRijeci?: number; // zadano 15
  pragDoslovnogNizaRijeci?: number; // zadano 8, kao otisci
  pragUdjelaDoslovnog?: number; // zadano 0.15
  pragPredugogCitataRijeci?: number; // zadano 150
  trenutnaGodina?: number;
}

export interface IzvjestajCitata {
  nalazi: NalazCitata[];
  sazetak: {
    citatiUTekstu: number; // jedinstveni citati
    pojaveCitata: number;
    stavkeBibliografije: number;
    navodi: number;
    rijeciTijela: number;
    rijeciDoslovnihNavoda: number;
    udioDoslovnog: number; // 0 do 1
  };
  granice: string[];
}

export const GRANICE_CITATA = [
  "modul ne dokazuje da izvor ne postoji, samo da nije pronađen u dostavljenom katalogu",
  "bez dostavljenih izvornih tekstova doslovan odlomak bez navodnika ne može se vidjeti",
  "provjera ne zna podupire li citat tvrdnju uz koju stoji, to čita nastavnik",
  "prag udjela doslovnog citiranja ovisi o pravilima fakulteta i vrsti rada",
  "stil citiranja moze biti propisan drugacije od pretpostavljenog, nalaz je poziv na provjeru",
] as const;

// --- pomocne funkcije ---

const fold = (s: string): string =>
  s.toLowerCase()
    .replace(/č|ć/g, "c").replace(/ž/g, "z").replace(/š/g, "s")
    .replace(/đ/g, "d").replace(/dž/g, "dz")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();

const rijeci = (s: string): string[] =>
  fold(s).split(/\s+/).filter(Boolean);

const brojRijeci = (s: string): number =>
  s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

function redakNa(tekst: string, indeks: number): number {
  let r = 1;
  for (let i = 0; i < indeks && i < tekst.length; i++) {
    if (tekst[i] === "\n") r++;
  }
  return r;
}

const isjecak = (s: string): string =>
  s.replace(/\s+/g, " ").trim().slice(0, 110);

// Prezime u citatu moze biti u kosom padezu: prema Horvatu, kod
// Kovaca. Podudaranje priznaje nastavke padeza, ali ne drugo prezime.
const PADEZNI_NASTAVCI = ["a", "u", "om", "em", "e", "oj", "og", "ome", "oga"];
export function istoPrezime(a: string, b: string): boolean {
  const x = fold(a), y = fold(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [kraci, dulji] = x.length <= y.length ? [x, y] : [y, x];
  if (kraci.length >= 4 && dulji.startsWith(kraci)) {
    if (PADEZNI_NASTAVCI.includes(dulji.slice(kraci.length))) return true;
  }
  // Horvatski prema Horvatskog i slicna pridjevna prezimena.
  if (kraci.endsWith("ski") && dulji.startsWith(kraci.slice(0, -3) + "sk")) return true;
  if (kraci.endsWith("ska") && dulji.startsWith(kraci.slice(0, -3) + "sk")) return true;
  return false;
}

function udaljenost(a: string, b: string): number {
  const m = a.length, n = b.length;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1, d[i][j - 1] + 1,
        d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

const STOP_RIJECI_NASLOVA = new Set([
  "i", "u", "na", "za", "od", "do", "s", "sa", "o", "a", "the", "of",
  "and", "in", "on", "for", "to", "an", "je", "se", "kao", "te",
]);

function slicnostNaslova(a: string, b: string): number {
  const A = new Set(rijeci(a).filter((w) => !STOP_RIJECI_NASLOVA.has(w)));
  const B = new Set(rijeci(b).filter((w) => !STOP_RIJECI_NASLOVA.has(w)));
  if (!A.size || !B.size) return 0;
  let presjek = 0;
  for (const w of A) if (B.has(w)) presjek++;
  return presjek / (A.size + B.size - presjek);
}

// --- razdvajanje tijela i bibliografije ---

const NASLOV_BIBLIOGRAFIJE =
  /^(?:#{1,6}\s*)?(?:\d+[.)]\s*)?(literatura|bibliografija|popis literature|popis izvora|izvori|references|reference list|korištena literatura|popis korištene literature|literatura i izvori|popis literature i izvora)\s*:?\s*$/i;

interface Podjela {
  tijelo: string;
  stavkeTekst: string;
  redakBibliografije: number; // 0 ako je nema
  pomakStavki: number; // indeks u izvornom tekstu gdje stavke pocinju
}

function podijeli(tekst: string): Podjela {
  const retci = tekst.split(/\r?\n/);
  let indeks = 0;
  for (let i = 0; i < retci.length; i++) {
    const r = retci[i].trim();
    // Redak sadrzaja ("Popis literature .... 10") nije naslov.
    if (/\.{3,}\s*\d*\s*$/.test(r)) continue;
    if (NASLOV_BIBLIOGRAFIJE.test(r)) {
      // Stavke idu do sljedeceg naslova poglavlja, ako ga ima.
      let kraj = retci.length;
      for (let j = i + 1; j < retci.length; j++) {
        if (/^#{1,6}\s+\S/.test(retci[j].trim())) { kraj = j; break; }
      }
      const tijelo = retci.slice(0, i).join("\n");
      return {
        tijelo,
        stavkeTekst: retci.slice(i + 1, kraj).join("\n"),
        redakBibliografije: i + 1,
        pomakStavki: tekst.indexOf(retci[i]) + retci[i].length + 1,
      };
    }
    indeks += retci[i].length + 1;
  }
  void indeks;
  return { tijelo: tekst, stavkeTekst: "", redakBibliografije: 0, pomakStavki: tekst.length };
}

// --- stavke bibliografije ---

export interface Stavka {
  sirovo: string;
  redak: number;
  broj?: number; // broj u brojcanom stilu, ako je naveden
  autori: string[];
  segmentAutora: string;
  godina?: number;
  godinaSlovo?: string;
  naslov: string;
  doi?: string;
  url?: string;
  citirana: boolean;
}

const POCETAK_STAVKE =
  /^(\[\d+\]|\(\d+\)|\d+[.)]|[-*•])\s+|^[A-ZČĆŽŠĐ][\p{L}'-]+,\s|^[A-ZČĆŽŠĐ][\p{L}'-]+\s+[A-ZČĆŽŠĐ]\.\s|^[A-ZČĆŽŠĐ][^.!?]{2,70}\((?:19|20)\d{2}[a-z]?\)/u;

function razdijeliStavke(stavkeTekst: string, prviRedak: number): { sirovo: string; redak: number }[] {
  const out: { sirovo: string; redak: number }[] = [];
  const retci = stavkeTekst.split(/\r?\n/);
  let trenutna: string[] = [];
  let trenutniRedak = prviRedak;
  let prethodniPrazan = true;
  const zatvori = () => {
    const s = trenutna.join(" ").replace(/\s+/g, " ").trim();
    if (s) out.push({ sirovo: s, redak: trenutniRedak });
    trenutna = [];
  };
  retci.forEach((redak, i) => {
    const r = redak.trim();
    if (!r) { prethodniPrazan = true; return; }
    const pocetak = POCETAK_STAVKE.test(r) ||
      /^(Zakon|Pravilnik|Uredba|Odluka|Statut|Ministarstvo|Vlada|Hrvatski sabor)\b/.test(r);
    const prethodnaGotova = trenutna.length > 0 &&
      /[.)]$/.test(trenutna.join(" ").trim()) &&
      /(?:19|20)\d{2}|doi|https?:\/\//i.test(trenutna.join(" "));
    if (trenutna.length && (pocetak || (prethodniPrazan && prethodnaGotova))) {
      zatvori();
    }
    if (!trenutna.length) trenutniRedak = prviRedak + i;
    trenutna.push(r);
    prethodniPrazan = false;
  });
  zatvori();
  return out;
}

function autoriIzSegmenta(segment: string): string[] {
  const s = segment.replace(/\bet al\.?/gi, "").replace(/\bi sur\.?/gi, "").trim();
  if (!s) return [];
  // Horvat, I., Kovač, M. i Novak, P.
  const parovi = [...s.matchAll(/([A-ZČĆŽŠĐ][\p{L}'-]+),\s*(?:[A-ZČĆŽŠĐ]\.?\s*)+/gu)]
    .map((m) => m[1]);
  if (parovi.length) return parovi;
  // Horvat I, Kovač M
  if (/^[A-ZČĆŽŠĐ][\p{L}'-]+\s+[A-ZČĆŽŠĐ](?:\s*,\s*[A-ZČĆŽŠĐ][\p{L}'-]+\s+[A-ZČĆŽŠĐ])*\s*$/u.test(s)) {
    return s.split(",").map((d) => d.trim().split(/\s+/)[0]);
  }
  // Horvat, Ivan i Kovač, Marko  /  Sveučilište u Zagrebu  /  Srce
  const dijelovi = s.split(/\s+i\s+|\s*&\s*|;/).map((d) => d.trim()).filter(Boolean);
  const autori: string[] = [];
  for (const dio of dijelovi) {
    if (dio.includes(",")) autori.push(dio.split(",")[0].trim());
    else autori.push(dio);
  }
  return autori.filter(Boolean);
}

const DOI_KANDIDAT = /(?:doi:\s*|https?:\/\/doi\.org\/)?\b10[.,]\d{2,}(?:\/[^\s,;)]+)?/gi;

export function normalizirajDoi(s: string): string {
  return s.trim().toLowerCase()
    .replace(/^doi:\s*/, "")
    .replace(/^https?:\/\/doi\.org\//, "")
    .replace(/[.,;)\]]+$/, "");
}

export function doiImaDobarOblik(s: string): boolean {
  const d = normalizirajDoi(s);
  return /^10\.\d{4,9}\/\S{2,}$/.test(d) && !/\s/.test(d);
}

function parsirajStavku(sirovo: string, redak: number, redniBroj: number): Stavka {
  let s = sirovo;
  let broj: number | undefined;
  const brojMatch = s.match(/^\[(\d+)\]\s*/) ?? s.match(/^\((\d+)\)\s+/) ?? s.match(/^(\d+)[.)]\s+/);
  if (brojMatch) { broj = Number(brojMatch[1]); s = s.slice(brojMatch[0].length); }
  s = s.replace(/^[-*•]\s+/, "");

  const doiKandidati = [...s.matchAll(DOI_KANDIDAT)].map((m) => m[0]);
  const doi = doiKandidati.find((d) => doiImaDobarOblik(d));
  const url = s.match(/https?:\/\/[^\s,;)]+/)?.[0]?.replace(/[.,;)\]]+$/, "");

  const bezDoiUrl = s.replace(DOI_KANDIDAT, " ").replace(/https?:\/\/[^\s]+/g, " ");
  const godinaMatch = bezDoiUrl.match(/\((\d{4})([a-z])?\)/) ??
    bezDoiUrl.match(/\b((?:19|20)\d{2})([a-z])?\b/);
  const godina = godinaMatch ? Number(godinaMatch[1]) : undefined;
  const godinaSlovo = godinaMatch?.[2];

  // Segment autora: do godine u zagradama ili do prve točke.
  let segmentAutora = "";
  let ostatak = s;
  const zagrada = s.match(/\((?:19|20)\d{2}[a-z]?\)/);
  if (zagrada && zagrada.index !== undefined && zagrada.index < 120) {
    segmentAutora = s.slice(0, zagrada.index).replace(/[.,:\s]+$/, "");
    ostatak = s.slice(zagrada.index + zagrada[0].length).replace(/^[.:)\s]+/, "");
  } else {
    const tocka = s.indexOf(". ");
    if (tocka > 0 && tocka < 120) {
      segmentAutora = s.slice(0, tocka);
      ostatak = s.slice(tocka + 2);
    } else {
      segmentAutora = s.split(/\s+/).slice(0, 3).join(" ");
      ostatak = s;
    }
  }
  // Naslov: prvi segment ostatka, bez oznaka kurziva i navodnika.
  let naslov = ostatak.split(/\.\s+/)[0] ?? "";
  naslov = naslov.replace(/[*_„“"«»]/g, "").replace(/\s+/g, " ").trim();
  if (naslov.length > 220) naslov = naslov.slice(0, 220);

  void redniBroj;
  return {
    sirovo, redak, broj,
    autori: autoriIzSegmenta(segmentAutora),
    segmentAutora, godina, godinaSlovo, naslov,
    doi: doi ? normalizirajDoi(doi) : undefined,
    url, citirana: false,
  };
}

// --- citati u tekstu ---

export interface CitatUTekstu {
  vrsta: "autor-godina" | "brojcani";
  autori: string[];
  godina?: number;
  godinaSlovo?: string;
  broj?: number;
  iSuradnici: boolean;
  sekundarniPrimarni?: boolean; // izvor viđen samo kroz drugi izvor
  indeks: number;
  redak: number;
  sirovo: string;
}

const PREZIME = "[A-ZČĆŽŠĐ][\\p{L}'-]+(?:-[A-ZČĆŽŠĐ][\\p{L}'-]+)?";

function autoriIzCitata(fraza: string): { autori: string[]; iSuradnici: boolean } {
  const iSuradnici = /\bi sur\.?|\bet al\.?/i.test(fraza);
  const cista = fraza.replace(/\bi sur\.?/gi, "").replace(/\bet al\.?/gi, "")
    .replace(/[.,\s]+$/, "").trim();
  if (!cista) return { autori: [], iSuradnici };
  // Organizacija ili vise rijeci bez veznika "i" izmedju prezimena
  // ostaje jedna fraza: Sveučilište u Zagrebu.
  const dijelovi = cista.split(/\s+i\s+|\s*&\s*|,\s*(?=[A-ZČĆŽŠĐ])/u)
    .map((d) => d.trim()).filter(Boolean);
  const svakiJednaRijec = dijelovi.every((d) => !/\s/.test(d));
  if (dijelovi.length > 1 && svakiJednaRijec) return { autori: dijelovi, iSuradnici };
  if (dijelovi.length > 1 && dijelovi.every((d) => d.split(/\s+/).length <= 2)) {
    return { autori: dijelovi.map((d) => d.split(/\s+/).pop() as string), iSuradnici };
  }
  return { autori: [cista], iSuradnici };
}

function izvuciCitate(tijelo: string): CitatUTekstu[] {
  const citati: CitatUTekstu[] = [];

  // Zagrade: (Horvat, 2020), (Horvat i Kovač, 2021, str. 5),
  // (Horvat, 2020; Kovač, 2021), (Horvat, 2020, prema Kovač, 2022)
  for (const m of tijelo.matchAll(/\(([^()]{2,160})\)|\[([^\[\]]{2,160})\]/g)) {
    const sadrzaj = m[1] ?? m[2];
    if (!/(?:19|20)\d{2}/.test(sadrzaj)) continue;
    const dijelovi = sadrzaj.split(";");
    for (const dio of dijelovi) {
      const prema = dio.match(new RegExp(
        `^\\s*(.+?),\\s*((?:19|20)\\d{2})([a-z])?\\s*,?\\s*prema\\s+(.+?),\\s*((?:19|20)\\d{2})([a-z])?`, "u"));
      if (prema) {
        const primarni = autoriIzCitata(prema[1]);
        const sekundarni = autoriIzCitata(prema[4]);
        citati.push({
          vrsta: "autor-godina", autori: primarni.autori,
          godina: Number(prema[2]), godinaSlovo: prema[3],
          iSuradnici: primarni.iSuradnici, sekundarniPrimarni: true,
          indeks: m.index, redak: redakNa(tijelo, m.index), sirovo: m[0],
        });
        citati.push({
          vrsta: "autor-godina", autori: sekundarni.autori,
          godina: Number(prema[5]), godinaSlovo: prema[6],
          iSuradnici: sekundarni.iSuradnici,
          indeks: m.index, redak: redakNa(tijelo, m.index), sirovo: m[0],
        });
        continue;
      }
      const ag = dio.match(new RegExp(
        `^\\s*(.+?)(?:,|\\s)\\s*((?:19|20)\\d{2})([a-z])?(?:\\s*,\\s*((?:19|20)\\d{2})([a-z])?)?`, "u"));
      if (!ag) continue;
      const fraza = ag[1].trim().replace(/^(?:usp\.|vidi|cf\.|prema)\s+/i, "");
      // (2020, str. 5) i (vidi 2020) nisu citati autora.
      if (!new RegExp(`^${PREZIME}`, "u").test(fraza)) continue;
      if (/^(str|tablica|slika|grafikon|poglavlje|vidi|usp|npr)\b/i.test(fraza)) continue;
      const { autori, iSuradnici } = autoriIzCitata(fraza);
      if (!autori.length) continue;
      citati.push({
        vrsta: "autor-godina", autori, godina: Number(ag[2]),
        godinaSlovo: ag[3], iSuradnici,
        indeks: m.index, redak: redakNa(tijelo, m.index), sirovo: m[0],
      });
      if (ag[4]) {
        citati.push({
          vrsta: "autor-godina", autori, godina: Number(ag[4]),
          godinaSlovo: ag[5], iSuradnici,
          indeks: m.index, redak: redakNa(tijelo, m.index), sirovo: m[0],
        });
      }
    }
  }

  // Narativni: Horvat (2020), Horvat i Kovač (2021), Horvat i sur. (2020)
  const narativni = new RegExp(
    `(${PREZIME})(?:\\s+i\\s+(${PREZIME}|sur\\.))?\\s*\\(((?:19|20)\\d{2})([a-z])?(?:\\s*,[^)]*)?\\)`, "gu");
  for (const m of tijelo.matchAll(narativni)) {
    // Preskoci ako je prezime dio zagrade koju smo vec obradili:
    // "(Horvat, 2020)" ne pogadja ovaj uzorak jer iza prezimena ide zarez.
    const autori = [m[1]];
    let iSuradnici = false;
    if (m[2] === "sur.") iSuradnici = true;
    else if (m[2]) autori.push(m[2]);
    citati.push({
      vrsta: "autor-godina", autori, godina: Number(m[3]),
      godinaSlovo: m[4], iSuradnici,
      indeks: m.index, redak: redakNa(tijelo, m.index), sirovo: m[0],
    });
  }

  // Brojcani: [3], [3, 5], [3-5]. Godina u uglatoj zagradi nije citat.
  for (const m of tijelo.matchAll(/\[(\d{1,3}(?:\s*[-,]\s*\d{1,3})*)\]/g)) {
    const brojevi: number[] = [];
    for (const dio of m[1].split(",")) {
      const raspon = dio.trim().match(/^(\d+)\s*-\s*(\d+)$/);
      if (raspon) {
        const od = Number(raspon[1]), doB = Number(raspon[2]);
        if (doB - od <= 20) for (let b = od; b <= doB; b++) brojevi.push(b);
      } else if (/^\d+$/.test(dio.trim())) brojevi.push(Number(dio.trim()));
    }
    for (const broj of brojevi) {
      if (broj >= 1900) continue;
      citati.push({
        vrsta: "brojcani", autori: [], broj, iSuradnici: false,
        indeks: m.index, redak: redakNa(tijelo, m.index), sirovo: m[0],
      });
    }
  }

  return citati.sort((a, b) => a.indeks - b.indeks);
}

// --- navodi ---

interface Navod {
  sadrzaj: string;
  rijeci: number;
  indeks: number;
  kraj: number;
  redak: number;
  blok: boolean;
}

const NAVODNICI: RegExp[] = [
  /„([^“]{2,}?)“/g,
  /“([^”]{2,}?)”/g,
  /«([^»]{2,}?)»/g,
  /"([^"\n]{2,}?)"/g,
  /‚([^‘]{2,}?)‘/g,
];

function izvuciNavode(tijelo: string): Navod[] {
  const navodi: Navod[] = [];
  for (const re of NAVODNICI) {
    for (const m of tijelo.matchAll(re)) {
      navodi.push({
        sadrzaj: m[1], rijeci: brojRijeci(m[1]),
        indeks: m.index, kraj: m.index + m[0].length,
        redak: redakNa(tijelo, m.index), blok: false,
      });
    }
  }
  // Blok-citati: uzastopni retci koji pocinju s >
  const retci = tijelo.split(/\r?\n/);
  let pomak = 0;
  let blok: string[] = [];
  let blokIndeks = 0;
  let blokRedak = 1;
  const zatvoriBlok = (krajIndeks: number) => {
    if (blok.length) {
      const sadrzaj = blok.join(" ");
      navodi.push({
        sadrzaj, rijeci: brojRijeci(sadrzaj),
        indeks: blokIndeks, kraj: krajIndeks, redak: blokRedak, blok: true,
      });
      blok = [];
    }
  };
  retci.forEach((redak, i) => {
    const r = redak.trim();
    if (/^>\s?/.test(r)) {
      if (!blok.length) { blokIndeks = pomak; blokRedak = i + 1; }
      blok.push(r.replace(/^>\s?/, ""));
    } else {
      zatvoriBlok(pomak);
    }
    pomak += redak.length + 1;
  });
  zatvoriBlok(tijelo.length);
  return navodi.sort((a, b) => a.indeks - b.indeks);
}

function citatUBlizini(citati: CitatUTekstu[], od: number, doIndeks: number, tekst: string): CitatUTekstu | undefined {
  // Isti odlomak ili 220 znakova oko navoda.
  const pocetakOdlomka = tekst.lastIndexOf("\n\n", od) + 2;
  const krajOdlomka = tekst.indexOf("\n\n", doIndeks);
  const odGranice = Math.min(pocetakOdlomka, Math.max(0, od - 220));
  const doGranice = Math.max(krajOdlomka === -1 ? tekst.length : krajOdlomka, doIndeks + 220);
  return citati.find((c) => c.indeks >= odGranice && c.indeks <= doGranice);
}

// --- glavna provjera ---

export function provjeriCitateIBibliografiju(
  tekst: string, opcije: OpcijeCitata = {},
): IzvjestajCitata {
  const pragNavoda = opcije.pragDugogNavodaRijeci ?? 15;
  const pragNiza = opcije.pragDoslovnogNizaRijeci ?? 8;
  const pragUdjela = opcije.pragUdjelaDoslovnog ?? 0.15;
  const pragPredugog = opcije.pragPredugogCitataRijeci ?? 150;
  const trenutnaGodina = opcije.trenutnaGodina ?? new Date().getFullYear();

  const nalazi: NalazCitata[] = [];
  const dodaj = (n: NalazCitata) => nalazi.push(n);

  const podjela = podijeli(tekst);
  const tijelo = podjela.tijelo;
  const citati = izvuciCitate(tijelo);
  const siroveStavke = podjela.redakBibliografije
    ? razdijeliStavke(podjela.stavkeTekst, podjela.redakBibliografije + 1)
    : [];
  const stavke = siroveStavke.map((s, i) => parsirajStavku(s.sirovo, s.redak, i + 1));
  stavke.forEach((s, i) => { if (s.broj === undefined) s.broj = i + 1; });

  const navodi = izvuciNavode(tijelo);
  const rijeciTijela = brojRijeci(tijelo);
  const rijeciNavoda = navodi.reduce((z, n) => z + n.rijeci, 0);
  const udio = rijeciTijela ? rijeciNavoda / rijeciTijela : 0;

  // Nema bibliografije, a ima citata.
  if (citati.length && !podjela.redakBibliografije) {
    dodaj({
      vrsta: "nema-bibliografije", razina: "provjeriti",
      mjesto: { redak: citati[0].redak, isjecak: isjecak(citati[0].sirovo) },
      razlog: `U tekstu ima ${citati.length} citata, a popis literature nije pronađen.`,
      prijedlog: "Dodajte popis literature s naslovom Literatura ili Popis literature i stavkom za svaki citirani izvor.",
    });
  }
  if (podjela.redakBibliografije && citati.length && !stavke.length) {
    dodaj({
      vrsta: "nema-bibliografije", razina: "provjeriti",
      mjesto: { redak: podjela.redakBibliografije, isjecak: "Popis literature je prazan." },
      razlog: "Naslov popisa literature postoji, ali stavki nema, a tekst citira izvore.",
      prijedlog: "Dodajte stavku za svaki citirani izvor.",
    });
  }

  // Podudaranje citata i stavki.
  const jedinstveni = new Map<string, { citat: CitatUTekstu; pojave: number }>();
  for (const c of citati) {
    const kljuc = c.vrsta === "brojcani"
      ? `broj:${c.broj}`
      : `ag:${c.autori.map(fold).join("+")}:${c.godina}${c.godinaSlovo ?? ""}:${c.sekundarniPrimarni ? "sek" : ""}`;
    const postojeci = jedinstveni.get(kljuc);
    if (postojeci) postojeci.pojave++;
    else jedinstveni.set(kljuc, { citat: c, pojave: 1 });
  }

  const autorOdgovaraStavki = (autor: string, stavka: Stavka): boolean =>
    stavka.autori.some((a) => istoPrezime(autor, a)) ||
    fold(stavka.segmentAutora) === fold(autor) ||
    fold(stavka.segmentAutora).startsWith(fold(autor) + " ");

  let citataBezStavke = 0;
  for (const { citat, pojave } of jedinstveni.values()) {
    if (citat.vrsta === "brojcani") {
      const stavka = stavke.find((s) => s.broj === citat.broj);
      if (stavka) { stavka.citirana = true; continue; }
      citataBezStavke++;
      if (!stavke.length) continue;
      dodaj({
        vrsta: "citat-bez-stavke", razina: "provjeriti",
        mjesto: { redak: citat.redak, isjecak: isjecak(citat.sirovo) },
        razlog: `Citat [${citat.broj}] nema stavku s tim brojem u popisu literature koji ima ${stavke.length} stavki.`,
        prijedlog: "Dodajte stavku pod tim brojem ili ispravite broj citata.",
        detalji: { pojave },
      });
      continue;
    }

    const prviAutor = citat.autori[0] ?? "";
    const poAutoru = stavke.filter((s) => autorOdgovaraStavki(prviAutor, s));
    const tocne = poAutoru.filter((s) =>
      s.godina === citat.godina &&
      (!citat.godinaSlovo || !s.godinaSlovo || s.godinaSlovo === citat.godinaSlovo));

    const sveIste = tocne.length > 1 &&
      tocne.every((s) => fold(s.naslov) === fold(tocne[0].naslov));
    if (sveIste) {
      tocne.forEach((s) => { s.citirana = true; });
      continue;
    }
    if (tocne.length > 1 && !citat.godinaSlovo) {
      tocne.forEach((s) => { s.citirana = true; });
      dodaj({
        vrsta: "dvosmislen-citat", razina: "provjeriti",
        mjesto: { redak: citat.redak, isjecak: isjecak(citat.sirovo) },
        razlog: `Postoji ${tocne.length} stavki istog autora i godine ${citat.godina}, pa citat ne pokazuje na koju se odnosi.`,
        prijedlog: "Označite godine slovima, na primjer 2020a i 2020b, u citatu i u popisu literature.",
        detalji: { pojave },
      });
      continue;
    }

    if (tocne.length === 1) {
      const stavka = tocne[0];
      stavka.citirana = true;
      // Drugi autor iz citata mora biti medju autorima stavke.
      if (citat.autori.length >= 2 &&
          !autorOdgovaraStavki(citat.autori[1], stavka)) {
        dodaj({
          vrsta: "autor-ne-podudara", razina: "provjeriti",
          mjesto: { redak: citat.redak, isjecak: isjecak(citat.sirovo) },
          razlog: `Citat navodi autore ${citat.autori.join(" i ")}, a stavka u popisu ima autore ${stavka.autori.join(", ") || stavka.segmentAutora}.`,
          prijedlog: "Provjerite autore u izvorniku i uskladite citat i stavku.",
          detalji: { pojave },
        });
      }
      if (citat.iSuradnici && stavka.autori.length === 1) {
        dodaj({
          vrsta: "autor-ne-podudara", razina: "provjeriti",
          mjesto: { redak: citat.redak, isjecak: isjecak(citat.sirovo) },
          razlog: `Citat kaže ${prviAutor} i suradnici, a stavka u popisu ima samo jednog autora.`,
          prijedlog: "Provjerite ima li izvor više autora i uskladite citat i stavku.",
          detalji: { pojave },
        });
      }
      continue;
    }

    if (citat.sekundarniPrimarni) {
      dodaj({
        vrsta: "sekundarno-citiranje", razina: "info",
        mjesto: { redak: citat.redak, isjecak: isjecak(citat.sirovo) },
        razlog: `Izvor ${prviAutor} (${citat.godina}) citiran je kroz drugi izvor, pa se izravno ne provjerava u popisu literature.`,
        prijedlog: "Ako je moguće, pronađite izvorni rad i citirajte ga izravno.",
        detalji: { pojave },
      });
      continue;
    }

    // Isti autor, druga godina: vjerojatna pogreška u godini.
    if (poAutoru.length) {
      const najbliza = poAutoru[0];
      najbliza.citirana = true;
      dodaj({
        vrsta: "godina-ne-podudara", razina: "provjeriti",
        mjesto: { redak: citat.redak, isjecak: isjecak(citat.sirovo) },
        razlog: `Citat navodi ${prviAutor} (${citat.godina}), a stavka u popisu za tog autora ima godinu ${najbliza.godina ?? "bez godine"}.`,
        prijedlog: "Provjerite godinu izdanja u izvorniku i uskladite citat i stavku.",
        detalji: { pojave },
      });
      continue;
    }

    // Slično prezime u popisu: moguća pogreška u pisanju prezimena.
    const slicna = stavke.find((s) =>
      s.godina === citat.godina &&
      s.autori.some((a) => {
        const d = udaljenost(fold(prviAutor), fold(a));
        return d >= 1 && d <= 2 && fold(prviAutor).length >= 5;
      }));
    if (slicna) {
      slicna.citirana = true;
      dodaj({
        vrsta: "autor-ne-podudara", razina: "provjeriti",
        mjesto: { redak: citat.redak, isjecak: isjecak(citat.sirovo) },
        razlog: `Citat navodi prezime ${prviAutor} (${citat.godina}), a u popisu je slično prezime ${slicna.autori[0]} iste godine.`,
        prijedlog: "Provjerite točno pisanje prezimena u izvorniku.",
        detalji: { pojave },
      });
      continue;
    }

    citataBezStavke++;
    if (!stavke.length) continue;
    dodaj({
      vrsta: "citat-bez-stavke", razina: "provjeriti",
      mjesto: { redak: citat.redak, isjecak: isjecak(citat.sirovo) },
      razlog: `Citat ${prviAutor} (${citat.godina}) nema stavku u popisu literature.`,
      prijedlog: "Dodajte punu stavku za ovaj izvor u popis literature ili uklonite citat.",
      detalji: { pojave },
    });
  }

  // Stavke bez citata.
  let stavkiBezCitata = 0;
  for (const stavka of stavke) {
    if (!stavka.citirana && citati.length) {
      stavkiBezCitata++;
      dodaj({
        vrsta: "stavka-bez-citata", razina: "provjeriti",
        mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
        razlog: "Stavka u popisu literature nije citirana nigdje u tekstu.",
        prijedlog: "Citirajte izvor na mjestu gdje ga koristite ili ga uklonite iz popisa, prema pravilima fakulteta.",
      });
    }
  }

  // Velik nesklad u cjelini.
  if (stavke.length >= 4 && stavkiBezCitata / stavke.length > 0.5) {
    dodaj({
      vrsta: "bibliografija-ne-odgovara-citatima", razina: "provjeriti",
      mjesto: { redak: podjela.redakBibliografije, isjecak: "Popis literature" },
      razlog: `Od ${stavke.length} stavki popisa literature ${stavkiBezCitata} nije citirano u tekstu.`,
      prijedlog: "Provjerite je li popis preuzet iz drugog rada ili nedostaju citati u tekstu.",
      detalji: { stavke: stavke.length, bezCitata: stavkiBezCitata },
    });
  }
  if (stavke.length && jedinstveni.size >= 4 && citataBezStavke / jedinstveni.size > 0.5) {
    dodaj({
      vrsta: "bibliografija-ne-odgovara-citatima", razina: "provjeriti",
      mjesto: { redak: podjela.redakBibliografije || 1, isjecak: "Popis literature" },
      razlog: `Od ${jedinstveni.size} jedinstvenih citata u tekstu ${citataBezStavke} nema stavku u popisu literature.`,
      prijedlog: "Dopunite popis literature stavkama za sve citirane izvore.",
      detalji: { citati: jedinstveni.size, bezStavke: citataBezStavke },
    });
  }

  // Dvostruke stavke.
  const viđene = new Map<string, Stavka>();
  for (const stavka of stavke) {
    const kljuc = stavka.doi
      ? `doi:${stavka.doi}`
      : `naslov:${fold(stavka.naslov)}:${stavka.godina ?? ""}`;
    if (!fold(stavka.naslov) && !stavka.doi) continue;
    const prva = viđene.get(kljuc);
    if (prva) {
      dodaj({
        vrsta: "dvostruka-stavka", razina: "provjeriti",
        mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
        razlog: `Ista stavka već postoji u retku ${prva.redak} popisa literature.`,
        prijedlog: "Ostavite jednu stavku i uskladite citate prema njoj.",
      });
    } else viđene.set(kljuc, stavka);
  }

  // Nepotpune stavke, godina u budućnosti, oblik DOI-ja i URL-a.
  for (const stavka of stavke) {
    if (!stavka.godina && !stavka.doi) {
      dodaj({
        vrsta: "nepotpuna-stavka", razina: "provjeriti",
        mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
        razlog: "Stavka nema godinu izdanja, pa se izvor teško pronalazi.",
        prijedlog: "Dodajte godinu izdanja, a za mrežni izvor i datum pristupa.",
      });
    } else if (brojRijeci(stavka.naslov) <= 1 && !stavka.doi && !stavka.url) {
      dodaj({
        vrsta: "nepotpuna-stavka", razina: "provjeriti",
        mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
        razlog: "Stavka nema prepoznatljiv naslov, DOI ni poveznicu.",
        prijedlog: "Dodajte pun naslov izvora i izdavača ili časopis.",
      });
    }
    if (stavka.godina && stavka.godina > trenutnaGodina + 1) {
      dodaj({
        vrsta: "godina-u-buducnosti", razina: "provjeriti",
        mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
        razlog: `Godina stavke je ${stavka.godina}, što je više od godine dana unaprijed.`,
        prijedlog: "Provjerite je li godina točno prepisana iz izvornika.",
      });
    }
    for (const kandidat of stavka.sirovo.matchAll(DOI_KANDIDAT)) {
      if (!doiImaDobarOblik(kandidat[0])) {
        dodaj({
          vrsta: "doi-los-oblik", razina: "provjeriti",
          mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
          razlog: `DOI zapis "${kandidat[0].trim()}" nema ispravan oblik 10.xxxx/oznaka.`,
          prijedlog: "Prepišite DOI iz izvornika, bez razmaka, s točkom iza 10 i kosom crtom prije oznake.",
        });
      }
    }
    const losUrl = stavka.sirovo.match(/(?:^|\s)((?:htp|htps):\/\/[^\s,;)]*|www\.[^\s,;)]*)/i)?.[1];
    if (losUrl) {
      dodaj({
        vrsta: "nepotpuna-stavka", razina: "info",
        mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
        razlog: `Poveznica "${losUrl}" ne počinje s https:// pa se možda ne otvara.`,
        prijedlog: "Napišite punu poveznicu koja počinje s https://.",
      });
    }
  }
  // DOI loseg oblika i u tijelu teksta.
  for (const m of tijelo.matchAll(DOI_KANDIDAT)) {
    if (!doiImaDobarOblik(m[0])) {
      dodaj({
        vrsta: "doi-los-oblik", razina: "provjeriti",
        mjesto: { redak: redakNa(tijelo, m.index), isjecak: isjecak(m[0]) },
        razlog: `DOI zapis "${m[0].trim()}" nema ispravan oblik 10.xxxx/oznaka.`,
        prijedlog: "Prepišite DOI iz izvornika, bez razmaka, s točkom iza 10 i kosom crtom prije oznake.",
      });
    }
  }

  // Usporedba s katalogom izvora.
  if (opcije.katalog) {
    const potpun = opcije.katalogPotpun ?? true;
    const poDoi = new Map(opcije.katalog.filter((k) => k.doi)
      .map((k) => [normalizirajDoi(k.doi as string), k]));
    for (const stavka of stavke) {
      let zapis = stavka.doi ? poDoi.get(stavka.doi) : undefined;
      let poNaslovu = false;
      if (!zapis && stavka.naslov) {
        let najbolji: KatalogIzvora | undefined;
        let najbolja = 0;
        for (const k of opcije.katalog) {
          const s = slicnostNaslova(stavka.naslov, k.naslov);
          if (s > najbolja) { najbolja = s; najbolji = k; }
        }
        if (najbolji && najbolja >= 0.8) { zapis = najbolji; poNaslovu = true; }
      }
      if (!zapis) {
        if (potpun) {
          dodaj({
            vrsta: "izvor-nije-pronadjen-u-katalogu", razina: "provjeriti",
            mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
            razlog: stavka.doi
              ? `DOI ${stavka.doi} nije pronađen u dostavljenom katalogu izvora.`
              : "Izvor nije pronađen u dostavljenom katalogu po naslovu ni DOI-ju.",
            prijedlog: "Provjerite postoji li izvor pod tim naslovom, autorom i godinom, na primjer u Crossrefu, Dabru ili katalogu knjižnice. Knjige i domaći izvori mogu nedostajati u katalogu.",
          });
        }
        continue;
      }
      if (poNaslovu && stavka.doi && zapis.doi &&
          normalizirajDoi(zapis.doi) !== stavka.doi) {
        dodaj({
          vrsta: "doi-ne-podudara", razina: "provjeriti",
          mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
          razlog: `Naslov odgovara katalogu, ali DOI u stavki je ${stavka.doi}, a u katalogu ${normalizirajDoi(zapis.doi)}.`,
          prijedlog: "Provjerite DOI u izvorniku i ispravite ga.",
        });
      }
      if (!poNaslovu && stavka.naslov &&
          slicnostNaslova(stavka.naslov, zapis.naslov) < 0.45) {
        dodaj({
          vrsta: "naslov-ne-podudara", razina: "provjeriti",
          mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
          razlog: `Naslov u stavki ne odgovara naslovu u katalogu za isti DOI: "${zapis.naslov}".`,
          prijedlog: "Provjerite je li naslov preuzet iz drugog izvora i uskladite ga s izvornikom.",
        });
      }
      if (stavka.autori.length && zapis.autori.length &&
          !stavka.autori.some((a) => zapis.autori.some((b) => istoPrezime(a, b)))) {
        dodaj({
          vrsta: "autor-ne-podudara", razina: "provjeriti",
          mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
          razlog: `Autori u stavki (${stavka.autori.join(", ")}) ne odgovaraju autorima u katalogu (${zapis.autori.join(", ")}).`,
          prijedlog: "Provjerite autore u izvorniku i uskladite stavku.",
        });
      }
      if (stavka.godina && Math.abs(stavka.godina - zapis.godina) >= 2) {
        dodaj({
          vrsta: "godina-ne-podudara", razina: "provjeriti",
          mjesto: { redak: stavka.redak, isjecak: isjecak(stavka.sirovo) },
          razlog: `Godina u stavki je ${stavka.godina}, a u katalogu za taj izvor ${zapis.godina}.`,
          prijedlog: "Provjerite godinu izdanja u izvorniku. Razlika od godinu dana može biti mrežno i tiskano izdanje.",
        });
      }
    }
  }

  // Dug navod bez izvora i predug citat.
  for (const navod of navodi) {
    const prag = navod.blok ? Math.min(pragNavoda, 12) : pragNavoda;
    if (navod.rijeci > prag && !citatUBlizini(citati, navod.indeks, navod.kraj, tijelo)) {
      dodaj({
        vrsta: "navod-bez-izvora", razina: "provjeriti",
        mjesto: { redak: navod.redak, isjecak: isjecak(navod.sadrzaj) },
        razlog: `${navod.blok ? "Blok-citat" : "Navod"} od ${navod.rijeci} riječi nema citat izvora u istom odlomku.`,
        prijedlog: "Dodajte citat izvora uz navod ili navod prepričajte vlastitim riječima uz citat.",
        detalji: { rijeci: navod.rijeci },
      });
    }
    if (navod.rijeci > pragPredugog) {
      dodaj({
        vrsta: "predug-citat", razina: "info",
        mjesto: { redak: navod.redak, isjecak: isjecak(navod.sadrzaj) },
        razlog: `Jedan navod ima ${navod.rijeci} riječi, što je više od praga od ${pragPredugog} riječi.`,
        prijedlog: "Skratite navod na ključnu rečenicu, a ostatak prepričajte i protumačite vlastitim riječima.",
        detalji: { rijeci: navod.rijeci },
      });
    }
  }

  // Prevelik udio doslovnog citiranja.
  if (udio > pragUdjela && rijeciNavoda >= 40) {
    dodaj({
      vrsta: "previse-doslovnog-citiranja", razina: "info",
      mjesto: { redak: 1, isjecak: `Doslovni navodi: ${rijeciNavoda} od ${rijeciTijela} riječi tijela.` },
      razlog: `Doslovni navodi čine ${Math.round(udio * 100)} posto tijela rada, iznad praga od ${Math.round(pragUdjela * 100)} posto.`,
      prijedlog: "Prepričajte dio navoda vlastitim riječima i dodajte vlastito tumačenje, prema pravilima fakulteta.",
      detalji: { udioPosto: Math.round(udio * 1000) / 10, rijeciNavoda, rijeciTijela },
    });
  }

  // Doslovan odlomak iz dostavljenog izvornog teksta.
  if (opcije.izvorniTekstovi?.length) {
    dodajDoslovneOdlomke(tijelo, navodi, citati, opcije.izvorniTekstovi, pragNiza, dodaj);
  }

  nalazi.sort((a, b) => a.mjesto.redak - b.mjesto.redak || a.vrsta.localeCompare(b.vrsta));
  return {
    nalazi,
    sazetak: {
      citatiUTekstu: jedinstveni.size,
      pojaveCitata: citati.length,
      stavkeBibliografije: stavke.length,
      navodi: navodi.length,
      rijeciTijela,
      rijeciDoslovnihNavoda: rijeciNavoda,
      udioDoslovnog: Math.round(udio * 1000) / 1000,
    },
    granice: [...GRANICE_CITATA],
  };
}

interface Token { rijec: string; indeks: number; kraj: number }

function tokeni(tekst: string): Token[] {
  const out: Token[] = [];
  for (const m of tekst.matchAll(/[\p{L}\p{N}]+/gu)) {
    out.push({ rijec: fold(m[0]), indeks: m.index, kraj: m.index + m[0].length });
  }
  return out;
}

function dodajDoslovneOdlomke(
  tijelo: string, navodi: Navod[], citati: CitatUTekstu[],
  izvori: IzvorniTekst[], pragNiza: number,
  dodaj: (n: NalazCitata) => void,
): void {
  // Navodi izlaze iz provjere: doslovno u navodnicima je citat, ne nalaz.
  const znakovi = tijelo.split("");
  for (const navod of navodi) {
    for (let i = navod.indeks; i < navod.kraj && i < znakovi.length; i++) {
      if (znakovi[i] !== "\n") znakovi[i] = " ";
    }
  }
  const tokeniTijela = tokeni(znakovi.join(""));

  izvori.forEach((izvor) => {
    const tokeniIzvora = tokeni(izvor.tekst).map((t) => t.rijec);
    if (tokeniIzvora.length < pragNiza) return;
    const gramovi = new Set<string>();
    for (let i = 0; i + pragNiza <= tokeniIzvora.length; i++) {
      gramovi.add(tokeniIzvora.slice(i, i + pragNiza).join(" "));
    }
    // Tokeni tijela pokriveni podudaranjem niza od pragNiza riječi.
    const pokriveni = new Array<boolean>(tokeniTijela.length).fill(false);
    for (let i = 0; i + pragNiza <= tokeniTijela.length; i++) {
      const gram = tokeniTijela.slice(i, i + pragNiza).map((t) => t.rijec).join(" ");
      if (gramovi.has(gram)) {
        for (let j = i; j < i + pragNiza; j++) pokriveni[j] = true;
      }
    }
    // Spoji pokrivene tokene u nizove, dopusti rupu od jedne riječi.
    let i = 0;
    while (i < tokeniTijela.length) {
      if (!pokriveni[i]) { i++; continue; }
      let j = i;
      let zadnjiPokriven = i;
      while (j + 1 < tokeniTijela.length &&
             (pokriveni[j + 1] || (j + 2 < tokeniTijela.length && pokriveni[j + 2] && !pokriveni[j + 1]))) {
        j++;
        if (pokriveni[j]) zadnjiPokriven = j;
      }
      const duljina = zadnjiPokriven - i + 1;
      if (duljina >= pragNiza) {
        const pocetak = tokeniTijela[i].indeks;
        const kraj = tokeniTijela[zadnjiPokriven].kraj;
        const blizu = citatUBlizini(citati, pocetak, kraj, tijelo);
        const citatOdgovara = blizu && izvor.autori?.length
          ? blizu.autori.some((a) => (izvor.autori as string[]).some((b) => istoPrezime(a, b))) &&
            (!izvor.godina || blizu.godina === izvor.godina || blizu.vrsta === "brojcani")
          : Boolean(blizu);
        if (blizu && citatOdgovara) {
          dodaj({
            vrsta: "doslovan-odlomak-bez-navodnika", razina: "provjeriti",
            mjesto: { redak: redakNa(tijelo, pocetak), isjecak: isjecak(tijelo.slice(pocetak, kraj)) },
            razlog: `Niz od ${duljina} riječi doslovno odgovara izvoru ${izvor.oznaka}, citat je u blizini, ali odlomak nije u navodnicima.`,
            prijedlog: "Stavite doslovni dio u navodnike uz citat ili ga prepričajte vlastitim riječima.",
            detalji: { rijeci: duljina, izvor: izvor.oznaka },
          });
        } else {
          dodaj({
            vrsta: "doslovan-odlomak-bez-izvora", razina: "provjeriti",
            mjesto: { redak: redakNa(tijelo, pocetak), isjecak: isjecak(tijelo.slice(pocetak, kraj)) },
            razlog: blizu
              ? `Niz od ${duljina} riječi doslovno odgovara izvoru ${izvor.oznaka}, a citat u blizini ne odgovara tom izvoru.`
              : `Niz od ${duljina} riječi doslovno odgovara izvoru ${izvor.oznaka}, bez navodnika i bez citata u blizini.`,
            prijedlog: "Dodajte navodnike i citat tog izvora ili odlomak prepričajte vlastitim riječima uz citat.",
            detalji: { rijeci: duljina, izvor: izvor.oznaka },
          });
        }
      }
      i = zadnjiPokriven + 1;
    }
  });
}

// Kratak tekstualni izvještaj za nastavnika i studenta, isti za oboje.
export function tekstIzvjestajaCitata(izvjestaj: IzvjestajCitata): string {
  const s = izvjestaj.sazetak;
  const retci = [
    `Citati u tekstu: ${s.citatiUTekstu} jedinstvenih, stavke popisa literature: ${s.stavkeBibliografije}.`,
    `Doslovni navodi: ${s.rijeciDoslovnihNavoda} od ${s.rijeciTijela} riječi tijela (${Math.round(s.udioDoslovnog * 100)} posto).`,
  ];
  if (!izvjestaj.nalazi.length) {
    retci.push("Nalaza nema. To ne znači da su svi izvori točni, samo da ova provjera nije našla nesklad.");
    return retci.join("\n");
  }
  retci.push(`Nalaza za provjeru: ${izvjestaj.nalazi.length}. Nalaz nije ocjena krivnje.`);
  for (const n of izvjestaj.nalazi) {
    retci.push(`Redak ${n.mjesto.redak}, ${n.vrsta}: ${n.razlog} Prijedlog: ${n.prijedlog}`);
  }
  return retci.join("\n");
}
