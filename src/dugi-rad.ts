// Dugi radovi u seminarskom stilu, izvan produkcije. Peti krug.
//
// Dosadašnji hibrid uspoređuje dva kratka teksta simetrično: prosjek
// najboljih podudaranja u oba smjera i Dice nad korijenima. Kod dugog
// rada to puca na četiri mjesta:
// 1. Umetanje vlastitog teksta i prepisivanje samo dijela izvora
//    razrjeđuje simetričan prosjek, pa udio prepisanog nestaje.
// 2. Izmjena redoslijeda odlomaka lomi spajanje odlomaka koje traži
//    isti redoslijed u izvoru.
// 3. AI parafraza u više koraka gubi doslovne nizove i dio korijena,
//    ali zadržava brojeve, imena i značenje rečenica.
// 4. Dijalekt (čakavski, kajkavski, ekavica) i tipfeleri lome
//    korijene i otiske, iako je tekst isti.
//
// Ovaj modul zato mjeri asimetrično, iz perspektive rada: koliki je
// udio rečenica i riječi rada pokriven izvorom, koliki je najdulji
// pokriveni segment, jesu li odlomci premješteni i koliko sidara
// (brojeva i imena) rad dijeli s izvorom. Postotak je procjena udjela
// rada koji sliči izvoru, ne ocjena krivnje. Nastavnik odlučuje.

import { normalizeWords, MemoryIndex } from "./plagijat.ts";
import { korijeniTeksta, korijenRijeci } from "./parafraza.ts";
import { podijeliRecenice, kosinus, type Vektor } from "./semantika.ts";
import { ukloniBibliografiju } from "./stop.ts";
import { ukloniCitateTabliceFormule, type Zastavica } from "./citati.ts";

// ---------------------------------------------------------------------
// Dijalekt i inačice standarda
// ---------------------------------------------------------------------

// Cijele riječi, bez dijakritika, u kanonski oblik. Kanon je ekavski
// refleks jata (vrijeme, vreme i vrime daju "vreme"), jer se sva tri
// oblika tada sreću u istom korijenu. Riječi koje su u dijalektu i u
// standardu različite riječi (hiža, oblok, delati) mapiraju se ručno.
export const DIJALEKT: Record<string, string> = {
  // upitne i pokazne riječi: čakavski, kajkavski, ekavski
  ca: "sto", zac: "zasto", kaj: "sto", zakaj: "zasto", kak: "kako",
  tak: "tako", nekaj: "nesto", nist: "nista", gdo: "tko", di: "gdje",
  gde: "gdje", ovdi: "ovdje", ovde: "ovdje", ondi: "ondje", onde: "ondje",
  posli: "poslije", posle: "poslije", uvik: "uvijek", uvek: "uvijek",
  prija: "prije", pre: "prije", denes: "danas", zutra: "sutra",
  morti: "mozda", fest: "jako", kakti: "kao", vu: "u",
  // ikavski i ekavski refleksi jata, cijele riječi s padežima
  vrime: "vreme", vrimena: "vremena", vrimenu: "vremenu",
  dite: "dete", diteta: "deteta", dica: "deca", dice: "dece",
  dici: "deci", dicu: "decu", mliko: "mleko", mlika: "mleka",
  snig: "sneg", sniga: "snega", cvit: "cvet", cvita: "cveta",
  cvice: "cvece", svit: "svet", svita: "sveta", misto: "mesto",
  mista: "mesta", mistu: "mestu", rika: "reka", rike: "reke",
  riki: "reci", covik: "covek", covika: "coveka", misec: "mesec",
  miseca: "meseca", tilo: "telo", tila: "tela", grih: "greh",
  griha: "greha", lito: "leto", lita: "leta", prolice: "prolece",
  ric: "rec", rici: "reci", lip: "lep", lipa: "lepa", lipe: "lepe",
  lipi: "lepi", lipo: "lepo", lipu: "lepu",
  cili: "celi", cila: "cela", cilo: "celo",
  zvir: "zver", beside: "reci", balun: "lopta", sugaman: "rucnik",
  lancun: "plahta", pjaca: "trg", djir: "setnja", marenda: "uzina",
  fjaka: "ljenost", skovace: "smece", bevanda: "vino",
  // kajkavski
  hiza: "kuca", hize: "kuce", hizi: "kuci", oblok: "prozor",
  obloka: "prozora", stenge: "stepenice", grunt: "zemljiste",
  delati: "raditi", dela: "radi", delaju: "rade", delal: "radio",
  veli: "kaze", velim: "kazem", bum: "cu", bus: "ces", bu: "ce",
  bumo: "cemo", jesem: "sam", niesem: "nisam", nisem: "nisam",
  // inačice standarda, ekavski i srpski akademski oblici
  hiljada: "tisuca", hiljade: "tisuce", vazduh: "zrak",
  talas: "val", talasi: "valovi", voz: "vlak", voza: "vlaka",
  hleb: "kruh", hleba: "kruha", so: "sol", opstina: "opcina",
  opstine: "opcine", uopste: "uopce", saradnja: "suradnja",
  saradnje: "suradnje", uslov: "uvjet", uslovi: "uvjeti",
  tacka: "tocka", tacke: "tocke", opsti: "opci", opsta: "opca",
  istorija: "povijest", istorije: "povijesti", hemija: "kemija",
  hemije: "kemije", univerzitet: "sveuciliste",
  univerziteta: "sveucilista", fakulteta: "fakulteta",
  // ijekavski oblici koji se ne sreću samim pravilom jata
  gdje: "gdje", ovdje: "ovdje", ondje: "ondje", poslije: "poslije",
  uvijek: "uvijek", prije: "prije",
};

// Kanonizacija jata: ije -> e i je -> e iza suglasnika ispred
// suglasnika (mjesto -> mesto, pjesma -> pesma, svjetlo -> svetlo,
// vjera -> vera, djeca -> deca, tjedan -> tedan). Primjenjuje se na
// obje strane usporedbe, pa se oblici sreću i kad rječnik promaši.
export function kanonizirajJat(rijec: string): string {
  let w = rijec.replace(/ije/g, "e");
  w = w.replace(/([bcdfghjklmnprstvz])je(?=[bcdfghjklmnprstvz])/g, "$1e");
  return w;
}

// Tekst u kanonski oblik za usporedbu korijena: mala slova, bez
// dijakritika, dijalektne riječi zamijenjene, jat kanoniziran.
// Interpunkcija se čuva, da podjela na rečenice i dalje radi.
export function normalizirajDijalekt(tekst: string): string {
  const bezDijakritika = tekst
    .toLowerCase()
    .replace(/[čć]/g, "c").replace(/ž/g, "z")
    .replace(/š/g, "s").replace(/đ/g, "dj");
  return bezDijakritika.replace(/[a-z]+/g, (w) =>
    Object.hasOwn(DIJALEKT, w) ? DIJALEKT[w] : kanonizirajJat(w));
}

// Korijeni sadržajnih riječi uz dijalektnu normalizaciju. Standardni,
// čakavski, kajkavski i ekavski oblik istog teksta daju iste korijene
// za riječi iz rječnika i za refleks jata.
export function korijeniDijalekt(tekst: string): string[] {
  return korijeniTeksta(normalizirajDijalekt(tekst));
}

// ---------------------------------------------------------------------
// Tipfeleri: neizravno podudaranje korijena
// ---------------------------------------------------------------------

// Udaljenost uređivanja s transpozicijom susjednih slova (Damerau),
// ograničena: vraća najviše limit + 1, da se rano stane.
export function udaljenostUredjivanja(a: string, b: string, limit = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  const n = a.length, m = b.length;
  let prev2: number[] | null = null;
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cur = [i, ...Array(m).fill(0)];
    let najmanje = cur[0];
    for (let j = 1; j <= m; j++) {
      const zamjena = prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, zamjena);
      if (prev2 && i > 1 && j > 1 &&
          a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cur[j] = Math.min(cur[j], prev2[j - 2] + 1);
      }
      najmanje = Math.min(najmanje, cur[j]);
    }
    if (najmanje > limit) return limit + 1;
    prev2 = prev; prev = cur;
  }
  return prev[m];
}

// Koliko se pogrešaka dopušta za korijen te duljine. Kratke riječi
// moraju biti točne, inače se spajaju različite riječi (rad i red).
export function dopusteneGreske(duljina: number): number {
  if (duljina < 5) return 0;
  if (duljina < 9) return 1;
  return 2;
}

export interface FuzzyPodudaranje {
  tocnih: number;
  fuzzy: number;
  // Udio korijena iz A pronađenih u B, točno ili s tipfelerom.
  pokrivenostA: number;
  pokrivenostB: number;
  dice: number;
}

// Podudaranje skupova korijena uz tipfelere. Točna podudaranja idu
// prva, ostatak se spaja pohlepno po najmanjoj udaljenosti, svaki
// korijen najviše jednom. Prvo slovo mora biti isto, osim kad je
// pogreška transpozicija prva dva slova; to drži lažna spajanja nisko.
export function fuzzyKorijeni(a: string[], b: string[]): FuzzyPodudaranje {
  // Tipfeler u refleksu jata ("vrijmee") zaobilazi kanonizaciju, pa se
  // korijeni prije spajanja svode: ij i ie postaju e, kao jat.
  const norm = (k: string) => k.replace(/ije/g, "e")
    .replace(/ij/g, "e").replace(/ie/g, "e");
  const setA = new Set(a.map(norm)), setB = new Set(b.map(norm));
  let tocnih = 0;
  const ostatakA: string[] = [];
  const ostatakB = new Set(setB);
  for (const x of setA) {
    if (setB.has(x)) { tocnih++; ostatakB.delete(x); }
    else ostatakA.push(x);
  }
  const kandidati: { x: string; y: string; d: number }[] = [];
  const poDuljini = new Map<number, string[]>();
  for (const y of ostatakB) {
    const lista = poDuljini.get(y.length) ?? [];
    lista.push(y); poDuljini.set(y.length, lista);
  }
  for (const x of ostatakA) {
    const limit = dopusteneGreske(x.length);
    if (!limit) continue;
    for (let dLen = -limit; dLen <= limit; dLen++) {
      for (const y of poDuljini.get(x.length + dLen) ?? []) {
        const istoPrvo = x[0] === y[0] ||
          (x.length > 2 && x[0] === y[1] && x[1] === y[0]);
        if (!istoPrvo) continue;
        const d = udaljenostUredjivanja(x, y, limit);
        if (d <= limit) kandidati.push({ x, y, d });
      }
    }
  }
  kandidati.sort((p, q) => p.d - q.d);
  const upotrijebljeniA = new Set<string>(), upotrijebljeniB = new Set<string>();
  let fuzzy = 0;
  for (const k of kandidati) {
    if (upotrijebljeniA.has(k.x) || upotrijebljeniB.has(k.y)) continue;
    upotrijebljeniA.add(k.x); upotrijebljeniB.add(k.y); fuzzy++;
  }
  const zajedno = tocnih + fuzzy;
  return {
    tocnih, fuzzy,
    pokrivenostA: setA.size ? zajedno / setA.size : 0,
    pokrivenostB: setB.size ? zajedno / setB.size : 0,
    dice: setA.size + setB.size ? (2 * zajedno) / (setA.size + setB.size) : 0,
  };
}

// ---------------------------------------------------------------------
// Sidra: brojevi i imena koja parafraza zadržava
// ---------------------------------------------------------------------

// Brojevi (s decimalnim zarezom i postotkom) i vlastita imena.
// AI parafraza mijenja riječi i red, ali brojeve, godine i imena
// gotovo uvijek prenosi, pa su sidra jak signal i nakon više koraka.
export function sidraTeksta(tekst: string): string[] {
  const sidra = new Set<string>();
  for (const m of tekst.matchAll(/\d+(?:[.,]\d+)?\s*%?/g)) {
    // Postotak se skida: parafraza "62,5 posto" pretvara u "62,5 %".
    const n = m[0].replace(/[\s%]+/g, "").replace(",", ".");
    sidra.add("broj:" + n.replace(/\.0+$/, ""));
  }
  // Brojevi riječima od deset naviše, parafraza ih zna pretvoriti u
  // znamenke i obrnuto. Manji brojevi prečesti su da bi bili sidro.
  const RIJECI_BROJEVI: Record<string, string> = {
    deset: "10", jedanaest: "11", dvanaest: "12", trinaest: "13",
    cetrnaest: "14", petnaest: "15", sesnaest: "16", sedamnaest: "17",
    osamnaest: "18", devetnaest: "19", dvadeset: "20", trideset: "30",
    cetrdeset: "40", pedeset: "50", sezdeset: "60", sedamdeset: "70",
    osamdeset: "80", devedeset: "90", sto: "100",
  };
  for (const w of normalizirajDijalekt(tekst).split(/[^a-z]+/)) {
    if (RIJECI_BROJEVI[w]) sidra.add("broj:" + RIJECI_BROJEVI[w]);
  }
  // Vlastita imena: veliko slovo usred rečenice, akronimi svugdje.
  const tokeni = tekst.split(/(\s+)/);
  let pocetakRecenice = true;
  for (const tok of tokeni) {
    const rijec = tok.replace(/[^\p{L}]/gu, "");
    if (rijec) {
      const akronim = rijec.length >= 2 && rijec === rijec.toUpperCase() &&
        /[A-ZČĆŽŠĐ]/.test(rijec);
      const vlastito = /^[A-ZČĆŽŠĐ]/.test(rijec) && !pocetakRecenice;
      if (akronim || vlastito) {
        sidra.add("ime:" + korijenRijeci(normalizirajDijalekt(rijec)));
      }
      pocetakRecenice = /[.!?]["”»)]?$/.test(tok);
    }
  }
  return [...sidra];
}

export interface UsporedbaSidara {
  sidaraA: number;
  sidaraB: number;
  zajednickih: number;
  // Udio sidara rada pronađenih u izvoru. Null kad rad ima premalo
  // sidara da bi udio nešto značio.
  udioA: number | null;
  zajednicka: string[];
}

export function usporediSidra(a: string, b: string): UsporedbaSidara {
  const sa = sidraTeksta(a), sb = new Set(sidraTeksta(b));
  const zajednicka = sa.filter((s) => sb.has(s));
  return {
    sidaraA: sa.length, sidaraB: sb.size,
    zajednickih: zajednicka.length,
    udioA: sa.length >= 3 ? zajednicka.length / sa.length : null,
    zajednicka,
  };
}

// ---------------------------------------------------------------------
// Čišćenje seminarskog stila
// ---------------------------------------------------------------------

export interface OciscenSeminarski {
  tijelo: string;
  uklonjenoRedaka: number;
  imaBibliografiju: boolean;
  zastavice: Zastavica[];
}

const NASLOVNICA = [
  /^sveuciliste\b/, /^fakultet\b/, /^odjel\b/, /^katedra\b/,
  /^mentor(ica)?\b/, /^student(ica)?\b/, /^kolegij\b/,
  /^akademska godina\b/, /^seminarski rad\b/, /^zavrsni rad\b/,
  /^diplomski rad\b/, /^izjava\b/, /^zahvala\b/,
  /^kljucne rijeci\b/, /^keywords\b/,
];

// Uklanja naslovnicu, sadržaj, naslove poglavlja, brojeve stranica,
// potpise slika i tablica, bibliografiju i citate. Bez toga dva rada
// istog fakulteta dijele naslovnicu i popis literature i sličnost
// raste bez prepisivanja, a pravi seminarski rad izgleda kao kopija
// predloška.
export function ocistiSeminarski(tekst: string): OciscenSeminarski {
  const bezBiblio = ukloniBibliografiju(tekst);
  const retci = bezBiblio.tijelo.split(/\r?\n/);
  const zadrzani: string[] = [];
  let uklonjeno = 0;
  let uSadrzaju = 0;
  retci.forEach((redak, i) => {
    const r = redak.trim();
    const norm = normalizirajDijalekt(r);
    if (!r) { zadrzani.push(redak); return; }
    if (uSadrzaju > 0) {
      // Redci sadržaja: kratki, s točkicama ili brojem stranice.
      if (r.length < 90 && (/(\.{3,}|\d+\s*$)/.test(r) || /^\d+(\.\d+)*\.?\s/.test(r))) {
        uklonjeno++; uSadrzaju--; return;
      }
      uSadrzaju = 0;
    }
    if (/^(sadrzaj|sadržaj|table of contents)$/.test(norm)) {
      uklonjeno++; uSadrzaju = 40; return;
    }
    if (/^\d{1,3}$/.test(r)) { uklonjeno++; return; } // broj stranice
    if (i < 30 && r.length < 90 && NASLOVNICA.some((re) => re.test(norm))) {
      uklonjeno++; return;
    }
    // Naslov rada i ostale kratke crte naslovnice bez završne
    // interpunkcije, samo na samom početku dokumenta.
    if (i < 12 && r.length < 90 && r.split(/\s+/).length <= 12 &&
        !/[.!?]$/.test(r)) {
      uklonjeno++; return;
    }
    // Naslov poglavlja: broj i kratak redak bez završne točke.
    if (/^\d+(\.\d+)*\.?\s+[A-ZČĆŽŠĐ]/.test(r) && r.length < 70 &&
        !/[.!?]$/.test(r) && r.split(/\s+/).length <= 8) {
      uklonjeno++; return;
    }
    if (/^(slika|tablica|grafikon|prilog)\s+\d+[.:]?\s/.test(norm) &&
        r.length < 120) {
      uklonjeno++; return;
    }
    zadrzani.push(redak);
  });
  const bezCitata = ukloniCitateTabliceFormule(zadrzani.join("\n"));
  return {
    tijelo: bezCitata.tijelo,
    uklonjenoRedaka: uklonjeno,
    imaBibliografiju: bezBiblio.imaBibliografiju,
    zastavice: bezCitata.zastavice,
  };
}

// ---------------------------------------------------------------------
// Asimetrična pokrivenost rečenica, bez obzira na redoslijed
// ---------------------------------------------------------------------

export interface SegmentRada {
  odRecenice: number;
  doRecenice: number; // uključivo, u radu
  brojPodudaranja: number;
  rijeci: number;
  prosjecnaSlicnost: number;
  izvorOd: number;
  izvorDo: number;
}

export interface PokrivenostRada {
  parovi: { indeksA: number; indeksB: number; slicnost: number }[];
  pokrivenostRecenica: number; // udio rečenica rada iznad praga
  pokrivenostRijeci: number;   // isto, ponderirano riječima
  // Mekana pokrivenost: svaka rečenica doprinosi skaliranom
  // sličnošću najboljeg podudaranja, ponderirano riječima.
  mekanaPokrivenost: number;
  prosjekRad: number;          // prosjek najboljih, samo rad prema izvoru
  segmenti: SegmentRada[];
  najduljiSegmentRecenica: number;
  najduljiSegmentRijeci: number;
  // Udio parova podudaranja čiji je redoslijed u izvoru obrnut.
  // 0 je isti red, oko 0,5 slučajan, 1 potpuno obrnut.
  premjestenost: number;
  // Udio rečenica izvora koje rad koristi. Mali udio uz visoku
  // pokrivenost rada znači prepisan dio dugog izvora.
  udioIzvora: number;
}

const skaliraj = (x: number, low: number, high: number) =>
  Math.min(1, Math.max(0, (x - low) / (high - low)));

// Pokrivenost rada izvorom po vektorima rečenica. Za razliku od
// usporediVektore ne prosječuje u oba smjera: dugi izvor i umetnuti
// vlastiti tekst ne razrjeđuju rezultat. Segmenti se spajaju po
// položaju u radu, bez zahtjeva da izvor prati isti red, pa
// premješteni odlomci ostaju jedan pokriveni dio rada, a
// premjestenost bilježi da je red mijenjan.
export function pokrivenostVektora(
  vektoriRad: Vektor[],
  vektoriIzvor: Vektor[],
  rijeciPoRecenici: number[],
  opcije: { prag?: number; low?: number; high?: number } = {},
): PokrivenostRada {
  const prag = opcije.prag ?? 0.75;
  const low = opcije.low ?? 0.55;
  const high = opcije.high ?? 0.88;
  const prazno: PokrivenostRada = {
    parovi: [], pokrivenostRecenica: 0, pokrivenostRijeci: 0,
    mekanaPokrivenost: 0, prosjekRad: 0, segmenti: [],
    najduljiSegmentRecenica: 0, najduljiSegmentRijeci: 0,
    premjestenost: 0, udioIzvora: 0,
  };
  if (!vektoriRad.length || !vektoriIzvor.length) return prazno;

  const parovi = vektoriRad.map((v, i) => {
    let najbolji = 0, najbolja = -Infinity;
    vektoriIzvor.forEach((u, j) => {
      const s = kosinus(v, u);
      if (s > najbolja) { najbolja = s; najbolji = j; }
    });
    return { indeksA: i, indeksB: najbolji, slicnost: Math.max(0, najbolja) };
  });
  const ukupnoRijeci = rijeciPoRecenici.reduce((s, x) => s + x, 0) || 1;
  const iznad = parovi.filter((p) => p.slicnost >= prag);
  const pokrivenostRijeci = iznad.reduce(
    (s, p) => s + (rijeciPoRecenici[p.indeksA] ?? 0), 0) / ukupnoRijeci;
  const mekana = parovi.reduce((s, p) =>
    s + skaliraj(p.slicnost, low, high) *
      (rijeciPoRecenici[p.indeksA] ?? 0), 0) / ukupnoRijeci;

  // Segmenti po radu, rupa od jedne nepokrivene rečenice ne prekida.
  const segmenti: SegmentRada[] = [];
  for (const p of iznad) {
    const zadnji = segmenti[segmenti.length - 1];
    if (zadnji && p.indeksA - zadnji.doRecenice <= 2) {
      const n = zadnji.brojPodudaranja;
      zadnji.prosjecnaSlicnost =
        (zadnji.prosjecnaSlicnost * n + p.slicnost) / (n + 1);
      zadnji.doRecenice = p.indeksA;
      zadnji.brojPodudaranja++;
      zadnji.rijeci += rijeciPoRecenici[p.indeksA] ?? 0;
      zadnji.izvorOd = Math.min(zadnji.izvorOd, p.indeksB);
      zadnji.izvorDo = Math.max(zadnji.izvorDo, p.indeksB);
    } else {
      segmenti.push({
        odRecenice: p.indeksA, doRecenice: p.indeksA,
        brojPodudaranja: 1, rijeci: rijeciPoRecenici[p.indeksA] ?? 0,
        prosjecnaSlicnost: p.slicnost,
        izvorOd: p.indeksB, izvorDo: p.indeksB,
      });
    }
  }

  let inverzije = 0, ukupnoParova = 0;
  for (let i = 0; i < iznad.length; i++) {
    for (let j = i + 1; j < iznad.length; j++) {
      ukupnoParova++;
      if (iznad[i].indeksB > iznad[j].indeksB) inverzije++;
    }
  }
  const koristenIzvor = new Set(iznad.map((p) => p.indeksB)).size;

  return {
    parovi,
    pokrivenostRecenica: iznad.length / vektoriRad.length,
    pokrivenostRijeci,
    mekanaPokrivenost: mekana,
    prosjekRad: parovi.reduce((s, p) => s + p.slicnost, 0) / parovi.length,
    segmenti,
    najduljiSegmentRecenica: Math.max(0, ...segmenti.map(
      (s) => s.doRecenice - s.odRecenice + 1)),
    najduljiSegmentRijeci: Math.max(0, ...segmenti.map((s) => s.rijeci)),
    premjestenost: ukupnoParova ? inverzije / ukupnoParova : 0,
    udioIzvora: koristenIzvor / vektoriIzvor.length,
  };
}

// ---------------------------------------------------------------------
// Pokrivenost korijena po rečenicama, bez modela
// ---------------------------------------------------------------------

// Za svaku rečenicu rada najbolje fuzzy podudaranje korijena prema
// jednoj rečenici izvora. Hvata premještanje, umetanje, dijalekt i
// tipfelere bez embeddinga; sinonimi iz parafraza.ts hvataju dio
// AI parafraze. Mekana pokrivenost ponderirana je riječima.
export function pokrivenostKorijenaRecenica(
  receniceRad: string[],
  receniceIzvor: string[],
): { mekana: number; iznadPraga: number; poRecenici: number[] } {
  const korIzvor = receniceIzvor.map(korijeniDijalekt);
  const poRecenici: number[] = [];
  let zbroj = 0, ukupno = 0, iznad = 0;
  for (const rec of receniceRad) {
    const ka = korijeniDijalekt(rec);
    const rijeci = normalizeWords(rec).length;
    let najbolje = 0;
    if (ka.length) {
      for (const kb of korIzvor) {
        if (!kb.length) continue;
        const p = fuzzyKorijeni(ka, kb).pokrivenostA;
        if (p > najbolje) najbolje = p;
        if (najbolje >= 0.99) break;
      }
    }
    poRecenici.push(najbolje);
    zbroj += skaliraj(najbolje, 0.35, 0.85) * rijeci;
    if (najbolje >= 0.6) iznad += rijeci;
    ukupno += rijeci;
  }
  return {
    mekana: ukupno ? zbroj / ukupno : 0,
    iznadPraga: ukupno ? iznad / ukupno : 0,
    poRecenici,
  };
}

// ---------------------------------------------------------------------
// Procjena udjela prepisanog u dugom radu
// ---------------------------------------------------------------------

export interface ProcjenaDugogRada {
  // Procjena udjela riječi rada pokrivenih izvorom, 0 do 100.
  procjenaPostotak: number;
  semantika: PokrivenostRada | null;
  korijeniMekana: number;
  korijeniIznadPraga: number;
  korijeniFuzzyDice: number;
  sidra: UsporedbaSidara;
  // Procjena udjela iz gustoće sidara: zajednička sidra po riječi
  // rada prema sidrima po riječi izvora. Sam udio sidara precjenjuje
  // kad vlastiti tekst nema brojeva ni imena, jer je nazivnik malen.
  sidraProcjenaUdjela: number | null;
  otisciPostotak: number;
  recenicaRad: number;
  recenicaIzvor: number;
  rijeciRad: number;
  // Zastavica za nastavnika: dug pokriven segment ili visoka procjena.
  zastavica: boolean;
  razlozi: string[];
  napomena: string;
}

export interface OpcijeDugogRada {
  vektoriRad?: Vektor[];
  vektoriIzvor?: Vektor[];
  pragSemantike?: number;
}

// Spaja slojeve u procjenu udjela. S vektorskim modelom semantika
// nosi 55 posto, korijeni po rečenicama 30, sidra 15. Bez modela
// korijeni nose 75, sidra 25. Kad sidara nema dovoljno, njihova se
// težina dijeli ostalima. Otisci se izvještavaju zasebno: doslovno
// prepisivanje diže ih, parafraza ne, pa nisu u procjeni udjela.
// Svaki sloj miješa binarnu pokrivenost iznad praga (70 posto) i
// mekanu pokrivenost (30 posto): sama mekana daje djelomičan kredit
// vlastitim rečenicama iste teme i precjenjuje udio kod umetanja.
export function procjenaDugogRada(
  rad: string,
  izvor: string,
  opcije: OpcijeDugogRada = {},
): ProcjenaDugogRada {
  const ociscenRad = ocistiSeminarski(rad);
  const ociscenIzvor = ocistiSeminarski(izvor);
  const recRad = podijeliRecenice(ociscenRad.tijelo);
  const recIzvor = podijeliRecenice(ociscenIzvor.tijelo);
  const rijeciPoRecenici = recRad.map((r) => normalizeWords(r).length);
  const rijeciRad = rijeciPoRecenici.reduce((s, x) => s + x, 0);

  const semantika = opcije.vektoriRad && opcije.vektoriIzvor
    ? pokrivenostVektora(opcije.vektoriRad, opcije.vektoriIzvor,
        rijeciPoRecenici, { prag: opcije.pragSemantike })
    : null;
  const korijeni = pokrivenostKorijenaRecenica(recRad, recIzvor);
  const fuzzyDice = fuzzyKorijeni(
    korijeniDijalekt(ociscenRad.tijelo),
    korijeniDijalekt(ociscenIzvor.tijelo)).dice;
  const sidra = usporediSidra(ociscenRad.tijelo, ociscenIzvor.tijelo);
  const rijeciIzvor = recIzvor.reduce(
    (s, r) => s + normalizeWords(r).length, 0);
  const sidraProcjenaUdjela = sidra.sidaraB >= 3 && rijeciRad && rijeciIzvor
    ? Math.min(1, (sidra.zajednickih / rijeciRad) /
        (sidra.sidaraB / rijeciIzvor))
    : null;

  const index = new MemoryIndex();
  index.add("izvor", normalizirajDijalekt(ociscenIzvor.tijelo));
  const otisci = index.check(normalizirajDijalekt(ociscenRad.tijelo));

  const dijelovi: { vrijednost: number; tezina: number }[] = [];
  if (semantika) dijelovi.push({
    vrijednost: 0.7 * semantika.pokrivenostRijeci +
      0.3 * semantika.mekanaPokrivenost,
    tezina: 0.55,
  });
  dijelovi.push({
    vrijednost: 0.7 * korijeni.iznadPraga + 0.3 * korijeni.mekana,
    tezina: semantika ? 0.30 : 0.75,
  });
  if (sidraProcjenaUdjela !== null) {
    dijelovi.push({ vrijednost: sidraProcjenaUdjela, tezina: 0.15 });
  }
  const zbrojTezina = dijelovi.reduce((s, d) => s + d.tezina, 0);
  const procjena = dijelovi.reduce(
    (s, d) => s + d.vrijednost * d.tezina, 0) / (zbrojTezina || 1);

  const razlozi: string[] = [];
  if (semantika && semantika.najduljiSegmentRecenica >= 3) {
    razlozi.push(`segment od ${semantika.najduljiSegmentRecenica} rečenica`);
  }
  if (semantika && semantika.premjestenost > 0.25 &&
      semantika.pokrivenostRijeci > 0.15) {
    razlozi.push("odlomci premješteni u odnosu na izvor");
  }
  if (sidra.udioA !== null && sidra.udioA >= 0.6 && sidra.zajednickih >= 3) {
    razlozi.push(`${sidra.zajednickih} zajedničkih brojeva i imena`);
  }
  if (procjena >= 0.15) razlozi.push("procjena udjela barem 15 posto");

  return {
    procjenaPostotak: Math.round(procjena * 1000) / 10,
    semantika,
    korijeniMekana: korijeni.mekana,
    korijeniIznadPraga: korijeni.iznadPraga,
    korijeniFuzzyDice: fuzzyDice,
    sidra,
    sidraProcjenaUdjela,
    otisciPostotak: otisci.similarityPercent,
    recenicaRad: recRad.length,
    recenicaIzvor: recIzvor.length,
    rijeciRad,
    zastavica: razlozi.length > 0,
    razlozi,
    napomena: "Procjena udjela sličnosti nije plagijat. Nastavnik odlučuje, student vidi isti izvještaj.",
  };
}
