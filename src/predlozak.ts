// Zajednicki predlozak istog kolegija i iste ustanove, izvan produkcije.
//
// Problem: radovi istog kolegija dijele naslovnicu, izjavu, zahvale,
// sadrzaj, standardne metodoloske recenice i popis literature. Sirovi
// postotak slicnosti raste bez prepisivanja. Prethodna mjerenja na
// pravim tekstovima (algoritam-pravi-radovi-veci-uzorak.md) pokazala su
// da razlicite teme daju najvise 2,7 posto, a da parovi sa zajednickim
// otiskom u indeksu Dabra dolaze iz istog repozitorija.
//
// Tri sloja obrane, redom:
// 1. Standardni dijelovi (naslovnica, izjava, zahvale, sadrzaj, popisi,
//    bibliografija) uklanjaju se prije indeksiranja i provjere.
// 2. Stop fraze predloska (src/stop.ts plus PREDLOZAK_FRAZE ovdje)
//    izlaze iz brojnika i nazivnika.
// 3. Potiskivanje cestih otisaka: otisak koji se pojavljuje u mnogim
//    radovima kohorte (isti kolegij ili ustanova) nosi predlozak, ne
//    dokaz prepisivanja od jednog izvora. Segment ciji su otisci
//    pretezno cesti ne broji se u glavni postotak.
//
// Potiskivanje nikad nije tiho: izvjestaj nosi sirovi postotak, broj
// potisnutih rijeci, potisnute segmente s ucestaloscu i zastavicu za
// dug zajednicki segment. Dug segment koji dijeli cijela kohorta moze
// biti predlozak, ali moze biti i masovno prepisivanje istog izvora,
// pa ga nastavnik mora vidjeti. Prepisan odlomak od jednog drugog rada
// ima nisku ucestalost i broji se kao i prije.
// Slicnost nije plagijat. Nastavnik odlucuje.

import { randomUUID } from "node:crypto";
import { fingerprints, ngramHashes, normalizeWords, type Match } from "./plagijat.ts";
import { STOP_FRAZE, stopPolozaji, ukloniBibliografiju } from "./stop.ts";

// Standardne recenice predloska, dulje od obicnih stop fraza. Popis se
// siri iz pilot radova i rucno pregledava, kao STOP_FRAZE.
export const PREDLOZAK_FRAZE: string[] = [
  "izjavljujem pod punom moralnom i materijalnom odgovornošću da sam ovaj rad izradio samostalno",
  "izjavljujem pod punom moralnom i materijalnom odgovornošću da sam ovaj rad izradila samostalno",
  "svojim potpisom potvrđujem da sam ovaj rad izradio samostalno",
  "svojim potpisom potvrđujem da sam ovaj rad izradila samostalno",
  "ovim putem zahvaljujem svom mentoru na stručnoj pomoći i savjetima",
  "zahvaljujem se svima koji su mi pomogli tijekom izrade ovog rada",
  "rad je izrađen u skladu s pravilnikom o završnim i diplomskim radovima",
  "istraživanje je provedeno u skladu s etičkim načelima",
  "svi ispitanici dali su informirani pristanak za sudjelovanje u istraživanju",
  "podaci su prikupljeni putem anketnog upitnika",
  "statistička obrada podataka provedena je u programskom paketu",
  "razina statističke značajnosti postavljena je na pet posto",
  "rezultati su prikazani u tablicama i grafikonima u nastavku rada",
  "dobiveni rezultati u skladu su s prethodnim istraživanjima",
  "ograničenje ovog istraživanja je relativno malen uzorak ispitanika",
  "za potrebe ovog rada korištena je metoda analize sadržaja",
  "na kraju se može zaključiti da rezultati potvrđuju postavljenu hipotezu",
  "u prvom dijelu rada prikazan je teorijski okvir",
  "u drugom dijelu rada prikazani su rezultati istraživanja",
  "cilj istraživanja bio je ispitati postoji li statistički značajna razlika",
  "istraživačka pitanja na koja ovaj rad nastoji odgovoriti",
  "hipoteza ovog istraživanja glasi da postoji povezanost između",
  // Završne odredbe propisa; nađene mjerenjem lažnih uzbuna (bench/agent-uredni.ts).
  "stupa na snagu osmoga dana od dana objave u narodnim novinama",
  "stupa na snagu osmog dana od dana objave u narodnim novinama",
  "stupa na snagu prvoga dana od dana objave u narodnim novinama",
  "stupa na snagu prvog dana od dana objave u narodnim novinama",
  "stupa na snagu danom donošenja a objavit će se u narodnim novinama",
];

const bezDijakritika = (s: string) =>
  s.toLowerCase().replace(/[čćžšđ]/g, (c) =>
    ({ č: "c", ć: "c", ž: "z", š: "s", đ: "d" } as Record<string, string>)[c] ?? c);

// Naslov retka bez broja poglavlja i interpunkcije, za usporedbu.
function naslovRetka(redak: string): string {
  return bezDijakritika(redak.trim())
    .replace(/^\d+(\.\d+)*\.?\s+/, "")
    .replace(/[:.\d]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Dijelovi koji su predlozak ustanove, ne sadrzaj rada. Uklanja se od
// naslova do sljedeceg naslova tijela. Sazetak se ne uklanja, to je
// sadrzaj, uklanja se samo njegov naslov ako je sam u retku.
const STANDARDNI_DIJELLOVI = new Set([
  "zahvala", "zahvale", "izjava", "izjava o samostalnosti",
  "izjava o akademskoj cestitosti", "izjava o autorstvu",
  "izjava o izvornosti", "sadrzaj", "table of contents",
  "popis slika", "popis tablica", "popis grafikona", "popis kratica",
  "popis oznaka", "popis priloga", "zivotopis", "curriculum vitae",
]);

// Naslovi tijela na kojima uklanjanje standardnog dijela staje.
const NASLOVI_TIJELA = new Set([
  "uvod", "zakljucak", "sazetak", "summary", "abstract", "metodologija",
  "metode", "rezultati", "rasprava", "teorijski okvir", "pregled literature",
  "opis istrazivanja", "cilj i hipoteze", "prilozi", "literatura",
  "nalazi", "zakljucna razmatranja", "teorijska podloga",
  "popis literature", "bibliografija", "izvori", "reference",
]);

const NASLOVNICA = [
  /^sveuciliste\b/, /^fakultet\b/, /^odjel\b/, /^katedra\b/, /^zavod\b/,
  /^mentor(ica)?\b/, /^student(ica)?\b/, /^kolegij\b/, /^predmet\b/,
  /^akademska godina\b/, /^seminarski rad\b/, /^zavrsni rad\b/,
  /^diplomski rad\b/, /^kljucne rijeci\b/, /^keywords\b/, /^jmbag\b/,
  /^oib\b/, /^studij\b/, /^smjer\b/,
];

export interface OciscenPredlozak {
  tijelo: string;
  uklonjenoRedaka: number;
  uklonjeneRijeci: number;
  dijelovi: string[]; // uklonjeni standardni dijelovi, po naslovu
  imaBibliografiju: boolean;
}

function jeNaslovTijela(redak: string): boolean {
  const r = redak.trim();
  if (!r || r.length > 80) return false;
  if (NASLOVI_TIJELA.has(naslovRetka(r))) return true;
  // Numerirani naslov poglavlja: kratak, bez zavrsne tocke.
  return /^\d+(\.\d+)*\.?\s+\p{Lu}/u.test(r) && !/[.!?]$/.test(r) &&
    r.split(/\s+/).length <= 9;
}

// Uklanja bibliografiju, standardne dijelove predloska i retke
// naslovnice. Konzervativno: naslov mora biti sam u retku, uklanjanje
// staje na sljedecem naslovu tijela i najvise 60 redaka po dijelu, da
// pogresno prepoznat naslov ne pojede tijelo rada.
export function ukloniStandardneDijelove(text: string): OciscenPredlozak {
  const bezBiblio = ukloniBibliografiju(text);
  const retci = bezBiblio.tijelo.split(/\r?\n/);
  const zadrzani: string[] = [];
  const dijelovi: string[] = [];
  let uklonjeno = 0;
  let uklonjeneRijeci = normalizeWords(text).length -
    normalizeWords(bezBiblio.tijelo).length;
  const broji = (redak: string) => {
    uklonjeno++;
    uklonjeneRijeci += normalizeWords(redak).length;
    // Granicni znak na mjestu uklonjenog dijela: bez njega otisak od
    // 8 rijeci spaja kraj standardnog dijela s pocetkom tijela i dva
    // rada istog predloska dijele niz koji ni u jednom ne postoji kao
    // recenica. Znak je jedinstven po ciscenju, pa granicni otisci
    // nikad ne pogadaju drugi rad, a tijelo se ne mijenja.
    const zadnji = zadrzani[zadrzani.length - 1];
    if (!zadnji || !zadnji.startsWith("granicaodlomka")) {
      zadrzani.push(`granicaodlomka${randomUUID().replaceAll("-", "")}`);
    }
  };

  let uStandardnom = 0; // preostali redci koje smijemo ukloniti
  for (let i = 0; i < retci.length; i++) {
    const redak = retci[i];
    const r = redak.trim();
    const naslov = naslovRetka(r);

    if (uStandardnom > 0) {
      if (r && (jeNaslovTijela(r) || STANDARDNI_DIJELLOVI.has(naslov))) {
        uStandardnom = 0; // sljedeci dio ili tijelo, obradi normalno
      } else {
        broji(redak);
        uStandardnom--;
        continue;
      }
    }
    if (r && r.length <= 60 && STANDARDNI_DIJELLOVI.has(naslov)) {
      dijelovi.push(naslov);
      broji(redak);
      uStandardnom = 60;
      continue;
    }
    if (!r) { zadrzani.push(redak); continue; }
    // Sam redak naslova poglavlja van: inace otisak preko granice
    // naslova i prve recenice ili naslova rada izgleda kao podudaranje
    // dvaju radova iste serije.
    if (jeNaslovTijela(r)) { broji(redak); continue; }
    if (/^\d{1,3}$/.test(r)) { broji(redak); continue; } // broj stranice
    if (/\.{3,}\s*\d*$/.test(r) && r.length < 110) { broji(redak); continue; } // sadrzaj
    const norm = bezDijakritika(r);
    if (i < 30 && r.length < 100 && NASLOVNICA.some((re) => re.test(norm))) {
      broji(redak);
      continue;
    }
    // Mjesto i godina na naslovnici, samo pri vrhu dokumenta.
    if (i < 30 && /^[\p{L} ]+,?\s+(19|20)\d{2}\.?$/u.test(r)) {
      broji(redak);
      continue;
    }
    zadrzani.push(redak);
  }
  return {
    tijelo: zadrzani.join("\n"),
    uklonjenoRedaka: uklonjeno,
    uklonjeneRijeci,
    dijelovi,
    imaBibliografiju: bezBiblio.imaBibliografiju,
  };
}

// Ucestalost otisaka po dokumentima: u koliko razlicitih dokumenata se
// otisak pojavljuje. Temelj potiskivanja i IDF tezine.
// Svi 8-grami dokumenta, obje varijante dijakritika. Ucestalost se
// racuna na svima, ne samo na winnowing otiscima: odabir otiska ovisi
// o okolnim hashovima, pa bi fraza predloska u nekim radovima bila
// odabrana, a u drugima ne, i ucestalost bi je podcijenila.
export function sviGrami(tijelo: string): Set<string> {
  const out = new Set<string>();
  for (const strip of [false, true]) {
    for (const f of ngramHashes(normalizeWords(tijelo, strip))) out.add(f.hash);
  }
  return out;
}

export function ucestalostOtisaka(
  dokumenti: { id: string; tekst: string }[],
): Map<string, number> {
  const df = new Map<string, number>();
  for (const d of dokumenti) {
    const jedinstveni = sviGrami(ukloniStandardneDijelove(d.tekst).tijelo);
    for (const h of jedinstveni) df.set(h, (df.get(h) ?? 0) + 1);
  }
  return df;
}

// Prag ucestalosti: otisak u najmanje toliko dokumenata kohorte je
// cest. Najmanje 3 dokumenta, inace bi par radova iz iste serije
// potisnuo sam sebe. Udio kohorte raste s velicinom kolegija.
export function pragUcestalosti(velicinaKohorte: number, udio = 0.1): number {
  return Math.max(3, Math.ceil(velicinaKohorte * udio));
}

export interface PotisnutSegment {
  sourceId: string;
  startWord: number;
  endWord: number;
  lengthWords: number;
  maxUcestalost: number; // u koliko dokumenata kohorte je otisak segmenta
}

export interface IzvjestajPredloska {
  wordCount: number; // nazivnik: tijelo bez standardnih dijelova i stop fraza
  matchedWords: number; // brojnik glavnog postotka, bez potisnutih
  similarityPercent: number;
  siroviPosto: number; // prije potiskivanja, poslije ciscenja dijelova
  idfPosto: number; // IDF ponderirani postotak, cesti otisci nose manje
  potisnuteRijeci: number;
  potisnutiSegmenti: PotisnutSegment[];
  najduljiSegmentRijeci: number; // najdulji brojani segment
  najduljiPotisnutiSegmentRijeci: number;
  dugZajednickiSegment: boolean; // potisnut segment od 15+ rijeci, rucni pregled
  pragUcestalosti: number;
  dokumenataUKohorti: number;
  excludedWords: number;
  dijeloviUklonjeni: string[];
  matches: Match[];
  sources: { sourceId: string; matchedWords: number }[];
  note: string;
}

interface ZapisKohorte {
  otisci: { hash: string; position: number }[];
  grami: Set<string>; // svi 8-grami, za ucestalost
  skupina?: string;
}

// Indeks kohorte istog kolegija ili ustanove s potiskivanjem cestih
// otisaka. Indeksiranje i provjera ciste standardne dijelove jednako.
export class IndeksPredloska {
  private docs = new Map<string, ZapisKohorte>();
  private byHash = new Map<string, { docId: string; position: number }[]>();
  private df = new Map<string, Set<string>>();
  private udio: number;

  constructor(opcije: { udioKohorte?: number } = {}) {
    this.udio = opcije.udioKohorte ?? 0.1;
  }

  add(docId: string, text: string, skupina?: string): void {
    if (this.docs.has(docId)) this.remove(docId);
    const tijelo = ukloniStandardneDijelove(text).tijelo;
    const otisci = fingerprints(tijelo);
    const grami = sviGrami(tijelo);
    this.docs.set(docId, { otisci, grami, skupina });
    for (const f of otisci) {
      const lista = this.byHash.get(f.hash) ?? [];
      lista.push({ docId, position: f.position });
      this.byHash.set(f.hash, lista);
    }
    for (const h of grami) {
      const skup = this.df.get(h) ?? new Set<string>();
      skup.add(docId);
      this.df.set(h, skup);
    }
  }

  remove(docId: string): number {
    const zapis = this.docs.get(docId);
    if (!zapis) return 0;
    this.docs.delete(docId);
    let uklonjeno = 0;
    for (const f of zapis.otisci) {
      const lista = (this.byHash.get(f.hash) ?? []).filter((h) => h.docId !== docId);
      uklonjeno++;
      if (lista.length) this.byHash.set(f.hash, lista);
      else this.byHash.delete(f.hash);
    }
    for (const h of zapis.grami) {
      const skup = this.df.get(h);
      if (skup) {
        skup.delete(docId);
        if (!skup.size) this.df.delete(h);
      }
    }
    return uklonjeno;
  }

  get velicina(): number {
    return this.docs.size;
  }

  ucestalost(hash: string): number {
    return this.df.get(hash)?.size ?? 0;
  }

  check(text: string, excludeDocId?: string): IzvjestajPredloska {
    const ocisceno = ukloniStandardneDijelove(text);
    const words = normalizeWords(ocisceno.tijelo);
    const stop = stopPolozaji(words, [...STOP_FRAZE, ...PREDLOZAK_FRAZE]);
    const nazivnik = Math.max(words.length - stop.size, 0);
    const kohorta = this.docs.size - (excludeDocId && this.docs.has(excludeDocId) ? 1 : 0);
    const prag = pragUcestalosti(Math.max(kohorta, 1), this.udio);
    const N = 8;

    // Pogoci po izvoru, s otiskom koji ih je dao.
    interface Pogodak { start: number; hash: string; }
    const poIzvoru = new Map<string, Pogodak[]>();
    const tezinaRijeci = new Map<number, number>(); // IDF tezina po rijeci
    for (const f of fingerprints(ocisceno.tijelo)) {
      const dfSkup = this.df.get(f.hash);
      const dfEfektivni = (dfSkup?.size ?? 0) -
        (excludeDocId && dfSkup?.has(excludeDocId) ? 1 : 0);
      // IDF tezina 0..1: otisak u jednom dokumentu nosi 1, otisak u
      // cijeloj kohorti nosi 0. Normalizirani log omjer, ne sirovi IDF.
      const tezina = kohorta <= 1 ? 1 : Math.max(0, Math.min(1,
        Math.log((kohorta + 1) / (Math.max(dfEfektivni, 0) + 1)) /
        Math.log((kohorta + 1) / 2)));
      for (const hit of this.byHash.get(f.hash) ?? []) {
        if (hit.docId === excludeDocId) continue;
        const lista = poIzvoru.get(hit.docId) ?? [];
        lista.push({ start: f.position, hash: f.hash });
        poIzvoru.set(hit.docId, lista);
        for (let i = f.position; i < f.position + N; i++) {
          if (!stop.has(i)) {
            tezinaRijeci.set(i, Math.max(tezinaRijeci.get(i) ?? 0, tezina));
          }
        }
      }
    }

    const brojane = new Set<number>();
    const sirove = new Set<number>();
    const potisnute = new Set<number>();
    const matches: Match[] = [];
    const potisnutiSegmenti: PotisnutSegment[] = [];
    const poIzvoruBrojano = new Map<string, Set<number>>();

    for (const [sourceId, pogoci] of poIzvoru) {
      pogoci.sort((a, b) => a.start - b.start);
      // Svaki pogodak se klasificira zasebno, pa se segmenti spajaju
      // unutar razreda. Inace bi prepisan odlomak uz metodoloski blok
      // predloska postao jedan segment i potisnuo se cijeli, a cijeli
      // identican rad bi pao na udjelu stop rijeci u jednom segmentu.
      const ucestalostOd = (h: string) => {
        const skup = this.df.get(h);
        return (skup?.size ?? 0) - (excludeDocId && skup?.has(excludeDocId) ? 1 : 0);
      };
      const jePotisnut = (p: Pogodak) => {
        if (ucestalostOd(p.hash) >= prag) return true;
        let stopRijeci = 0;
        for (let i = p.start; i < p.start + N; i++) if (stop.has(i)) stopRijeci++;
        return stopRijeci >= N / 2;
      };
      interface Segment {
        start: number; end: number; hashevi: string[]; potisnut: boolean;
      }
      const segmenti: Segment[] = [];
      for (const p of pogoci) {
        const potisnut = jePotisnut(p);
        const zadnji = segmenti[segmenti.length - 1];
        if (zadnji && zadnji.potisnut === potisnut && p.start <= zadnji.end + 1) {
          zadnji.end = Math.max(zadnji.end, p.start + N - 1);
          zadnji.hashevi.push(p.hash);
        } else {
          segmenti.push({
            start: p.start, end: p.start + N - 1, hashevi: [p.hash], potisnut,
          });
        }
      }
      for (const s of segmenti) {
        const duljina = s.end - s.start + 1;
        const ucestalosti = s.hashevi.map(ucestalostOd);
        const potisnut = s.potisnut;
        for (let i = s.start; i <= s.end; i++) {
          if (stop.has(i)) continue;
          sirove.add(i);
          if (potisnut) potisnute.add(i);
          else {
            brojane.add(i);
            const skup = poIzvoruBrojano.get(sourceId) ?? new Set<number>();
            skup.add(i);
            poIzvoruBrojano.set(sourceId, skup);
          }
        }
        if (potisnut) {
          potisnutiSegmenti.push({
            sourceId, startWord: s.start, endWord: s.end,
            lengthWords: duljina,
            maxUcestalost: Math.max(...ucestalosti, 0),
          });
        } else {
          matches.push({
            sourceId, startWord: s.start, endWord: s.end, lengthWords: duljina,
          });
        }
      }
    }
    // Rijec brojano u jednom segmentu ne smije biti i potisnuta.
    for (const i of brojane) potisnute.delete(i);
    matches.sort((a, b) => b.lengthWords - a.lengthWords);
    potisnutiSegmenti.sort((a, b) => b.lengthWords - a.lengthWords);
    const posto = (n: number) =>
      nazivnik ? Math.round((n / nazivnik) * 1000) / 10 : 0;
    const idfZbroj = [...tezinaRijeci.values()].reduce((a, b) => a + b, 0);

    return {
      wordCount: nazivnik,
      matchedWords: brojane.size,
      similarityPercent: posto(brojane.size),
      siroviPosto: posto(sirove.size),
      idfPosto: posto(idfZbroj),
      potisnuteRijeci: potisnute.size,
      potisnutiSegmenti,
      najduljiSegmentRijeci: matches[0]?.lengthWords ?? 0,
      najduljiPotisnutiSegmentRijeci: potisnutiSegmenti[0]?.lengthWords ?? 0,
      dugZajednickiSegment: (potisnutiSegmenti[0]?.lengthWords ?? 0) >= 15,
      pragUcestalosti: prag,
      dokumenataUKohorti: kohorta,
      excludedWords: ocisceno.uklonjeneRijeci + stop.size,
      dijeloviUklonjeni: ocisceno.dijelovi,
      matches,
      sources: [...poIzvoruBrojano.entries()]
        .map(([sourceId, set]) => ({ sourceId, matchedWords: set.size }))
        .sort((a, b) => b.matchedWords - a.matchedWords),
      note: "Sličnost nije plagijat. Potisnuti segmenti su zajednički predložak kohorte i vide se u izvještaju. Nastavnik odlučuje.",
    };
  }
}

// Prag za rucni pregled po ustanovi, iz raspodjele slicnosti razlicitih
// radova iste kohorte. Nije dokaz ni prolazna ocjena: samo kaze iznad
// kojeg postotka rad odskace od vlastite kohorte. Premala kohorta daje
// upozorenje umjesto pouzdanog praga.
export function pragZaUstanovu(slicnostiPosto: number[]): {
  dokumenata: number;
  medijan: number;
  p90: number;
  p95: number;
  max: number;
  preporuceniPragZaPregled: number;
  napomena: string;
} {
  const sortirane = [...slicnostiPosto].sort((a, b) => a - b);
  const percentil = (p: number) =>
    sortirane.length
      ? sortirane[Math.min(sortirane.length - 1, Math.ceil(p * sortirane.length) - 1)]
      : 0;
  const p95 = percentil(0.95);
  return {
    dokumenata: sortirane.length,
    medijan: percentil(0.5),
    p90: percentil(0.9),
    p95,
    max: sortirane.at(-1) ?? 0,
    preporuceniPragZaPregled: Math.min(25, Math.max(5, Math.round((p95 + 2) * 10) / 10)),
    napomena: sortirane.length < 20
      ? "Premalo radova u kohorti za pouzdan prag, broj je samo orijentacija."
      : "Prag je za ručni pregled, ne za automatsku odluku.",
  };
}
