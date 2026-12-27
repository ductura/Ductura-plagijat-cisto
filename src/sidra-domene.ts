// Domenska sidra, jedanaesti do sedamnaesti krug, izvan produkcije.
// Po uzoru na pravno.ts: parafraza stručnog teksta mijenja nosive riječi,
// ali brojevi s jedinicama ostaju. Medicina: doza, tlak, laboratorijske
// vrijednosti. Statistika: p vrijednost, korelacija, veličina uzorka,
// interval pouzdanosti. Ekonomija: milijarde eura, posto BDP-a, kamata,
// plaća. Tehnika: snaga, energija, brzina, napon, duljina, masa.
// Povijest: godina, datum, stoljeće, desetljeće. Psihologija: dob,
// kvocijent inteligencije, skala. Pedagogija: razred, semestar,
// školska godina, broj učenika. Sociologija: kućanstvo, brak i razvod
// na tisuću stanovnika, fertilitet. Biologija: kromosomi, jedinke,
// µm, puls. Kemija: mol/L, pH, znanstveni zapis. Fizika: m/s i
// km/h, njutn, om, kelvin. Informatika: GB i MB, Mb/s, složenost.
// Politologija: postotni bodovi,
// pogreška uzorka, izlaznost, mandati, glasovi. Marketing: konverzija,
// CTR, CPC, ROI, doseg, pratitelji, tržišni udio. Geografija: km2,
// gustoća naseljenosti, nadmorska visina, milja, protok, oborine,
// širina i dužina, promil. Kineziologija: VO2max, tempo, trajanje,
// 1RM, HRmax, BMI, serije i ponavljanja, rezultat. Umjetnost: inč,
// metronom, mjera, poluton, stranice, stih i strofa, megapiksel, dpi.
// Matematika: vjerojatnost razlomkom, omjer, radijan, cm2, x, log,
// diferencija, matrica, kardinalnost, korijen, derivacija.
// Agronomija: t/ha, kg/ha, biljke po hektaru i četvornom metru,
// navodnjavanje mm, KS i kW, hektar i m2, protein g/kg. Promet:
// l/100 km, četvrt sata, nosivost tone i kg, polasci u satu,
// emisija g/km, metara u km, čvor i km/h. Turizam: soba, krevet i
// ležaj, popunjenost, noćenje i dan zadržavanja, ocjena od 5,
// zvjezdica, sezona. Lingvistika: riječ i pojavnica i leksem,
// slovo, slog, naglasak, samoglasnik i vokal, padež, TTR, BLEU.
// Sidro samo nije dokaz (tlak 120/80 imaju svi), zato nosi 25 posto
// ocjene i broji se samo uz sadržajnu sličnost.

import { korijeniTeksta } from "./parafraza.ts";
import { BROJEVI_RIJECIMA, rijeciSBrojevima } from "./pravno.ts";

// Jedinice uz koje broj postaje sidro. Ključ je oblik bez dijakritike,
// vrijednost kanon. Uključene su i mjerne jedinice koje parafraza
// zapisuje drugačije ("miligram" prema "mg").
const JEDINICE: Record<string, string> = {
  mg: "mg", miligram: "mg", miligrama: "mg",
  ml: "ml", mililitar: "ml", mililitra: "ml", mililitara: "ml",
  g: "g", gram: "g", grama: "g",
  kg: "kg", kilogram: "kg", kilograma: "kg",
  mmhg: "mmhg",
  mmol: "mmol/l", "mmol/l": "mmol/l",
  bpm: "bpm", otkucaja: "bpm",
  posto: "posto", postotak: "posto", postotka: "posto",
  minuta: "minuta", minute: "minuta", minuta2: "minuta",
  sat: "sat", sata: "sat", sati: "sat",
  dan: "dan", dana: "dan", danu: "dan",
  tjedan: "tjedan", tjedna: "tjedan", tjedana: "tjedan",
  mjesec: "mjesec", mjeseca: "mjesec", mjeseci: "mjesec",
  godina: "godina", godine: "godina", godinu: "godina",
  ispitanika: "ispitanik", ispitanici: "ispitanik", sudionika: "ispitanik",
  pacijenata: "pacijent", bolesnika: "pacijent",
  studenata: "ispitanik", sudionici: "ispitanik", eura: "eur", eur: "eur",
  // ekonomija
  ljudi: "ljudi", zaposlenih: "zaposlen", nezaposlenih: "nezaposlen",
  umirovljenika: "umirovljenik", stanovnika: "stanovnik",
  // tehnika: riječ i kratica isti kanon
  megavat: "mw", megavata: "mw", megavati: "mw", mw: "mw",
  kilovat: "kw", kilovata: "kw", kilovati: "kw", kw: "kw",
  vat: "w", vata: "w", vati: "w", w: "w",
  gigavatsati: "gwh", gigavatsat: "gwh", gwh: "gwh",
  kilovatsati: "kwh", kilovatsat: "kwh", kwh: "kwh",
  gigaherc: "ghz", gigaherca: "ghz", ghz: "ghz",
  volt: "v", volta: "v", volti: "v", v: "v",
  amper: "a", ampera: "a", amperi: "a", a: "a",
  tona: "t", tone: "t", tonu: "t", t: "t",
  metar: "m", metra: "m", metara: "m", metri: "m",
  kilometar: "km", kilometra: "km", kilometara: "km", km: "km",
  litra: "l", litre: "l", litara: "l", l: "l",
  kat: "kat", kata: "kat", katova: "kat",
  okretaja: "okretaj", gigabita: "gb", gigabajt: "gb", gigabajta: "gb",
  // psihologija i pedagogija: osobe i skupine uz broj
  ucenika: "ucenik", ucenici: "ucenik", ucenike: "ucenik",
  djece: "dijete", djeca: "dijete", djecu: "dijete",
  djevojcica: "djevojcica", djecaka: "djecak",
  nastavnika: "nastavnik", ucitelja: "nastavnik", profesora: "nastavnik",
  odgojitelja: "odgojitelj", odgojitelji: "odgojitelj",
  bodova: "bod", bod: "bod", zadataka: "zadatak", ispita: "ispit",
  skupina: "skupina", skupine: "skupina", skupinu: "skupina",
  susreta: "susret", susret: "susret",
  // sociologija, politologija, marketing: osobe i stvari uz broj.
  // Mandat i zastupnik isti su podatak ("61 zastupnika" prema
  // "61 mandat"), glas i birač također ("320.000 glasova" prema
  // "320 tisuća birača"), anketirani i građanin uz anketu.
  gradana: "ispitanik", anketiranih: "ispitanik", anketirani: "ispitanik",
  biraca: "glas", glasaca: "glas", glasova: "glas", glas: "glas",
  mandata: "mandat", mandat: "mandat", zastupnika: "mandat",
  zastupnik: "mandat", lista: "lista", liste: "lista",
  kucanstava: "kucanstvo", domacinstava: "kucanstvo",
  brakova: "brak", razvoda: "razvod", samaca: "samac",
  clanova: "clan", clana: "clan",
  klikova: "klik", pratitelja: "pratitelj", sljedbenika: "pratitelj",
  pregleda: "pregled", lajkova: "lajk", kupaca: "kupac",
  potrosaca: "kupac", primatelja: "primatelj", otvaranja: "otvaranje",
  // pravo, građevina, arhitektura
  etaza: "kat", etaze: "kat", etazu: "kat",
  placa: "placa", place: "placa", placu: "placa",
  parkirno: "parkirno mjesto", parkirna: "parkirno mjesto",
  parkirnih: "parkirno mjesto",
  // biologija, kemija, fizika, informatika, šesnaesti krug
  kromosoma: "kromosom", kromosom: "kromosom",
  jedinki: "jedinka", jedinke: "jedinka", jedinka: "jedinka",
  vrsta: "vrsta", vrste: "vrsta",
  aminokiselina: "aminokiselina",
  mikrometra: "um", mikrometara: "um",
  nanometra: "nm", nanometara: "nm", nm: "nm",
  protona: "proton", neutrona: "neutron", elektrona: "elektron",
  mol: "mol", mola: "mol",
  hz: "hz", herca: "hz", herc: "hz",
  njutna: "n", njutn: "n",
  oma: "ohm", ohm: "ohm",
  kelvina: "k", kelvin: "k",
  sekundi: "s", sekunda: "s", sekunde: "s",
  milisekundi: "ms", milisekunda: "ms", ms: "ms",
  jezgri: "jezgra", jezgre: "jezgra",
  korisnika: "korisnik", korisnik: "korisnik",
  redaka: "redak", redak: "redak",
  upita: "upit", upit: "upit",
  znakova: "znak", znak: "znak",
  piksela: "piksel",
  // geografija, kineziologija, umjetnost, matematika, sedamnaesti krug
  otoka: "otok", otocica: "otok",
  koraka: "korak",
  gola: "gol", golova: "gol", pogotka: "gol", pogodaka: "gol",
  asistencije: "asistencija", asistencija: "asistencija",
  kcal: "kcal", kilokalorija: "kcal",
  posjetitelja: "posjetitelj",
  polutonova: "poluton", polustepena: "poluton",
  stranice: "stranica", stranica: "stranica",
  stihova: "stih", strofe: "strofa", strofa: "strofa",
  glazbenika: "glazbenik",
  elemenata: "element",
  // agronomija, promet, turizam, lingvistika, osamnaesti krug
  biljaka: "biljka", hektara: "hektar", ha: "hektar",
  putnika: "putnik", polazaka: "polazak", cvorova: "cvor",
  soba: "soba", sobe: "soba",
  kreveta: "lezaj", lezajeva: "lezaj",
  nocenja: "nocenje", zvjezdice: "zvjezdica", zvjezdica: "zvjezdica",
  rijeci: "rijec", pojavnica: "rijec", leksema: "rijec",
  slova: "slovo", sloga: "slog", naglaska: "naglasak",
  samoglasnika: "samoglasnik", vokala: "samoglasnik",
  padeza: "padez", govornika: "ljudi",
  // nutricionizam, geologija, mediji, šumarstvo, devetnaesti krug
  primjeraka: "primjerak", pretplatnika: "pretplatnik",
  stabala: "stablo", godova: "godina",
};

export interface DomenskaSidra {
  jaka: Set<string>;
  brojevi: Set<string>;
}

// Decimalni broj u hrvatskom zapisu: "0,62" i "0.62" isti su broj.
// Tisućice: "3.180" je 3180, ne 3,18.
export function kanonBroja(s: string): string {
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return s.replace(/\./g, "");
  return s.replace(",", ".");
}

// Predmemorija sidara i korijena, šesnaesti krug. Isti tekst
// uspoređuje se s mnogo kandidata, a izračun sidara je deseci
// regexa. Ključ je sam tekst, granica 10.000 unosa, kad se napuni
// briše se cijela (jednostavno i predvidljivo; u produkciji ovo je
// tablica uz rad). Vraćaju se kopije da pozivatelj ne mijenja
// spremljeno.
const PREDMEMORIJA_SIDARA = new Map<string, DomenskaSidra>();
const PREDMEMORIJA_KORIJENA = new Map<string, string[]>();
const PREDMEMORIJA_SKUPOVA = new Map<string, { skup: Set<string>; bigrami: Set<string> }>();
const PREDMEMORIJA_RIJECI = new Map<string, string[]>();
const GRANICA_PREDMEMORIJE = 10000;

export function ocistiPredmemorijuSidara(): void {
  PREDMEMORIJA_SIDARA.clear();
  PREDMEMORIJA_KORIJENA.clear();
  PREDMEMORIJA_SKUPOVA.clear();
  PREDMEMORIJA_RIJECI.clear();
}

// Interna uporaba, osamnaesti krug: spremljeno se ne kopira jer
// usporedba samo čita. Javna funkcija i dalje vraća kopije.
function sidraInterno(tekst: string): DomenskaSidra {
  const spremljeno = PREDMEMORIJA_SIDARA.get(tekst);
  if (spremljeno) return spremljeno;
  const rezultat = izracunajDomenskaSidra(tekst);
  if (PREDMEMORIJA_SIDARA.size >= GRANICA_PREDMEMORIJE) PREDMEMORIJA_SIDARA.clear();
  PREDMEMORIJA_SIDARA.set(tekst, rezultat);
  return rezultat;
}

export function domenskaSidra(tekst: string): DomenskaSidra {
  const spremljeno = sidraInterno(tekst);
  return { jaka: new Set(spremljeno.jaka), brojevi: new Set(spremljeno.brojevi) };
}

// Okidači sidara bez znamenke, osamnaesti krug: brojevi riječima i
// riječi uz koje sidro nastaje bez broja (petina, pola sata,
// tročetvrtinska mjera, trosložna, stoljeće, razred, desetljeće).
// Rečenica bez znamenke, znaka i okidača nema sidro, pa se deseci
// regexa preskaču. Popis mora pokrivati svako sidro bez znamenke.
const OKIDACI_BEZ_ZNAMENKE = new RegExp(
  "\\b(?:" + Object.keys(BROJEVI_RIJECIMA).join("|") +
  "|pola|pol|cetvrt|svaki|svaka|svako|mjesec|godinu|godina|godine" +
  "|dvadesete|tridesete|cetrdesete|pedesete" +
  "|dvadesetih|tridesetih|cetrdesetih|pedesetih|sezdesetih" +
  "|sedamdesetih|osamdesetih|devedesetih)\\b" +
  "|petin|cetvrtin|trecin|polovic|polovina|dvotrecinsk" +
  "|dvocetvrtinsk|trocetvrtinsk|cetverocetvrtinsk|sestosminsk" +
  "|slozn|stolje|razred|semestr|godisnj|log|o\\(",
);

// Tablice sidara na razini modula, devetnaesti krug: prije su se
// gradile pri svakom pozivu izracunajDomenskaSidra.
const TEH_JEDINICE: Record<string, string> = {
    mw: "mw", megavata: "mw", megavat: "mw",
    kw: "kw", kilovata: "kw", kilovat: "kw",
    w: "w", vata: "w", vat: "w",
    gwh: "gwh", gigavatsati: "gwh",
    kwh: "kwh", kilovatsati: "kwh",
    ghz: "ghz", gigaherca: "ghz",
    v: "v", volta: "v", volt: "v",
    a: "a", ampera: "a", amper: "a",
    "km/h": "km/h", "gb/s": "gb/s", "mb/s": "mb/s",
    tona: "t", tone: "t",
    metara: "m", metra: "m", metar: "m",
    kilometara: "km", kilometra: "km",
    litara: "l", litre: "l",
    "°c": "c", stupnjeva: "c",
    eura: "eur", ljudi: "ljudi", katova: "kat", posto: "posto", metar: "m",
    godina: "godina", godine: "godina", mjeseci: "mjesec",
    sati: "sat", minuta: "minuta", minute: "minuta",
  };
const MJESECI: Record<string, number> = {
    sijecnja: 1, sijecanj: 1, veljace: 2, veljaca: 2, ozujka: 3, ozujak: 3,
    travnja: 4, travanj: 4, svibnja: 5, svibanj: 5, lipnja: 6, lipanj: 6,
    srpnja: 7, srpanj: 7, kolovoza: 8, kolovoz: 8, rujna: 9, rujan: 9,
    listopada: 10, listopad: 10, studenoga: 11, studenog: 11, studeni: 11,
    prosinca: 12, prosinac: 12,
  };
const REDNI: Record<string, number> = {
    prvi: 1, prva: 1, prvo: 1, prvog: 1, prvom: 1, prve: 1,
    drugi: 2, druga: 2, drugo: 2, drugog: 2, drugom: 2, druge: 2,
    treci: 3, treca: 3, trece: 3, treceg: 3, trecem: 3,
    cetvrti: 4, cetvrta: 4, cetvrto: 4, cetvrtog: 4, cetvrtom: 4,
    peti: 5, peta: 5, peto: 5, petog: 5, petom: 5,
    sesti: 6, sesta: 6, sesto: 6, sestog: 6, sestom: 6,
    sedmi: 7, sedma: 7, sedmo: 7, sedmog: 7, sedmom: 7,
    osmi: 8, osma: 8, osmo: 8, osmog: 8, osmom: 8,
    deveti: 9, deveta: 9, deveto: 9, devetog: 9, devetom: 9,
    deseti: 10, deseta: 10, deseto: 10, desetog: 10, desetom: 10,
    jedanaesti: 11, jedanaesto: 11, jedanaestog: 11,
    dvanaesti: 12, dvanaesto: 12, dvanaestog: 12,
    trinaesti: 13, trinaesto: 13, trinaestog: 13,
    cetrnaesti: 14, cetrnaesto: 14, cetrnaestog: 14,
    petnaesti: 15, petnaesto: 15, petnaestog: 15,
    sesnaesti: 16, sesnaesto: 16, sesnaestog: 16,
    sedamnaesti: 17, sedamnaesto: 17, sedamnaestog: 17,
    osamnaesti: 18, osamnaesto: 18, osamnaestog: 18,
    devetnaesti: 19, devetnaesto: 19, devetnaestog: 19,
    dvadeseti: 20, dvadeseto: 20, dvadesetog: 20,
    dvadesete: 20, tridesete: 30, cetrdesete: 40, pedesete: 50,
  };
const RIMSKI: Record<string, number> = {
    i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9,
    x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16,
    xvii: 17, xviii: 18, xix: 19, xx: 20, xxi: 21,
  };
const DESETLJECA: Record<string, number> = {
    dvadesetih: 20, tridesetih: 30, cetrdesetih: 40, pedesetih: 50,
    sezdesetih: 60, sedamdesetih: 70, osamdesetih: 80, devedesetih: 90,
  };
const DOB_RIJECI: Record<string, number> = {
    jednogodisnj: 1, dvogodisnj: 2, trogodisnj: 3, cetverogodisnj: 4,
    petogodisnj: 5, sestogodisnj: 6, sedmogodisnj: 7, osmogodisnj: 8,
    devetogodisnj: 9, desetogodisnj: 10, jedanaestogodisnj: 11,
    dvanaestogodisnj: 12,
  };
const SVAKI: Record<string, string> = {
    drugi: "50", treci: "33", cetvrti: "25", peti: "20",
    sesti: "17", deseti: "10",
  };

// rijeciSBrojevima zovu i sidra i korijeni istog teksta, devetnaesti
// krug: jedan izracun po tekstu umjesto dva.
function rijeciInterno(tekst: string): string[] {
  const spremljeno = PREDMEMORIJA_RIJECI.get(tekst);
  if (spremljeno) return spremljeno;
  const rijeci = rijeciSBrojevima(tekst);
  if (PREDMEMORIJA_RIJECI.size >= GRANICA_PREDMEMORIJE) PREDMEMORIJA_RIJECI.clear();
  PREDMEMORIJA_RIJECI.set(tekst, rijeci);
  return rijeci;
}

function izracunajDomenskaSidra(tekst: string): DomenskaSidra {
  const jaka = new Set<string>();
  const brojevi = new Set<string>();
  const t = tekst.toLowerCase();
  const bezDijakritike = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
  const bez = bezDijakritike;
  if (!/[\d%‰°π√]/.test(t) && !OKIDACI_BEZ_ZNAMENKE.test(bezDijakritike)) {
    return { jaka, brojevi };
  }

  // Čuvar bloka, devetnaesti krug: tlak, p, koeficijenti i n traže znak.
  if (/[/<>=]/.test(t) || bez.includes("prema")) {
  // Krvni tlak: 120/80 i 120 prema 80.
  for (const m of t.matchAll(/(?<![a-zčćžšđ])(\d{2,3})\s*(?:\/|prema)\s*(\d{2,3})\s*(?:mmhg)?/g)) {
    // Beton C30/37 i slični razredi nisu krvni tlak: tlak ima
    // gornju vrijednost barem 70 i veću od donje.
    if (parseInt(m[1], 10) >= 70 && parseInt(m[1], 10) > parseInt(m[2], 10)) {
      jaka.add(`tlak ${m[1]}/${m[2]}`);
    }
  }
  // p vrijednost: p < 0,05, p=0.001, razina značajnosti od pet posto.
  for (const m of t.matchAll(/\bp\s*([<>=])\s*(\d+[.,]\d+)/g)) {
    jaka.add(`p${m[1]}${kanonBroja(m[2])}`);
  }
  // Korelacija i koeficijenti: r = 0,62, beta 0,34, d = 0,8.
  for (const m of t.matchAll(/\b(r|beta|d|t|f|z)\s*=\s*(-?\d+[.,]\d+)/g)) {
    jaka.add(`${m[1]}=${kanonBroja(m[2])}`);
  }
  // Veličina uzorka: n = 860, N=120.
  for (const m of t.matchAll(/\bn\s*=\s*(\d[\d.]*)/gi)) {
    jaka.add(`n=${kanonBroja(m[1])}`);
    jaka.add(`${kanonBroja(m[1])} ispitanik`);
  }
  }
  // Broj s jedinicom u izvornom zapisu, s tisućicama: 1.240 pacijenata.
  for (const m of t.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s+(pacijenata|bolesnika|ispitanika|sudionika|studenata|eura|mg|ml|kg|građana|anketiranih|birača|glasača|glasova|mandata|zastupnika|kućanstava|domaćinstava|brakova|razvoda|samaca|klikova|pratitelja|sljedbenika|pregleda|lajkova|kupaca|potrošača|primatelja|otvaranja|stanovnika)\b/g)) {
    const jedinica = { pacijenata: "pacijent", bolesnika: "pacijent",
      ispitanika: "ispitanik", sudionika: "ispitanik", studenata: "ispitanik",
      eura: "eur", "građana": "ispitanik", anketiranih: "ispitanik",
      "birača": "glas", "glasača": "glas", glasova: "glas",
      mandata: "mandat", zastupnika: "mandat",
      "kućanstava": "kucanstvo", "domaćinstava": "kucanstvo",
      brakova: "brak", razvoda: "razvod", samaca: "samac",
      klikova: "klik", pratitelja: "pratitelj", sljedbenika: "pratitelj",
      pregleda: "pregled", lajkova: "lajk", kupaca: "kupac",
      "potrošača": "kupac", primatelja: "primatelj",
      otvaranja: "otvaranje", stanovnika: "stanovnik" }[m[2]] ?? m[2];
    jaka.add(`${kanonBroja(m[1])} ${jedinica}`);
  }
  // Koeficijent bez znaka jednakosti: d iznosi 0,8, alfa od 0,87.
  for (const m of t.matchAll(/\b(d|alfa|beta|r)\s+(?:iznosi|od|=)\s*(-?\d+[.,]\d+)/g)) {
    jaka.add(`${m[1]}=${kanonBroja(m[2])}`);
  }
  if (bez.includes("znacajnosti") || bez.includes("interval") || t.includes("±") ||
      t.includes("+/-") || /mmol|mg\/dl|g\/l|mmhg|bpm/.test(t) ||
      /\bp\s*</.test(t) || /%\s*ci/.test(t)) {
  // Razina značajnosti riječju i p vrijednost isti su podatak.
  for (const m of t.matchAll(/značajnosti\s+od\s+(\d+|pet|jedan|deset)\s+posto/g)) {
    const n = { pet: "5", jedan: "1", deset: "10" }[m[1]] ?? m[1];
    jaka.add(`znacajnost ${n} posto`);
  }
  for (const m of t.matchAll(/\bp\s*<\s*0[.,](\d+)/g)) {
    jaka.add(`znacajnost ${parseInt(m[1].padEnd(2, "0").slice(0, 2), 10)} posto`);
  }
  // Interval pouzdanosti: 95% CI, interval pouzdanosti od 95 posto.
  for (const m of t.matchAll(/(\d+)\s*%\s*(?:ci|interval)/g)) {
    jaka.add(`${m[1]} posto ci`);
  }
  for (const m of t.matchAll(/interval\w*\s+pouzdanosti\s+(?:od\s+)?(\d+)\s*(?:%|posto)/g)) {
    jaka.add(`${m[1]} posto ci`);
  }
  // Prosjek sa standardnom devijacijom: 24,5 ± 3,2 i 24,5 (SD 3,2).
  for (const m of t.matchAll(/(\d+[.,]\d+)\s*(?:±|\+\/-)\s*(\d+[.,]\d+)/g)) {
    jaka.add(`prosjek ${kanonBroja(m[1])}±${kanonBroja(m[2])}`);
  }
  // Laboratorijske vrijednosti s jedinicom u izvornom zapisu.
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*(mmol\/l|mg\/dl|g\/l|mmhg|bpm)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2]}`);
  }
  }
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)) {
    jaka.add(`${kanonBroja(m[1])} posto`);
  }
  if (bez.includes("milij") || bez.includes("mlrd") || bez.includes("mil.") ||
      bez.includes("bdp") || bez.includes("bruto")) {
  // Ekonomija: milijarde i milijuni, riječ i kratica isti podatak.
  // "2,4 milijarde eura" i "2.4 mlrd. eura" daju isto sidro.
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*(milijard\w*|mlrd\.?|milijun\w*|mil\.)\s*(eura|eur|ljudi|stanovnika)?/g)) {
    const skala = /milijard|mlrd/.test(m[2]) ? "mlrd" : "mil";
    const jedinica = m[3] === "ljudi" || m[3] === "stanovnika" ? " ljudi"
      : m[3] ? " eur" : "";
    jaka.add(`${kanonBroja(m[1])} ${skala}${jedinica}`);
  }
  // Udio BDP-a: "3,1 posto BDP-a" i "3.1% bruto domaćeg proizvoda".
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|posto)\s*(?:bdp|bruto)/g)) {
    jaka.add(`${kanonBroja(m[1])} posto bdp`);
  }
  }
  // Razlomci riječju: petina je 20 posto, četvrtina 25, trećina 33.
  for (const [rijec, posto] of [["petin", "20"], ["četvrtin", "25"], ["trećin", "33"], ["polovic", "50"]] as const) {
    if (t.includes(rijec)) jaka.add(`${posto} posto`);
  }
  // Tehnika: decimalan broj s jedinicom, kratica i riječ isti kanon.
  for (const m of t.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*(km\/h|gb\/s|mb\/s|gwh|kwh|ghz|mw|kw|°c|megavata|kilovata|gigavatsati|kilovatsati|gigaherca|vata|volta|ampera|tona|tone|metara|metra|metar|kilometara|kilometra|litara|litre|stupnjeva|eura|ljudi|katova|posto|godina|godine|mjeseci|sati|minuta|minute|w|v|a)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} ${TEH_JEDINICE[m[2]]}`);
  }
  if (bez.includes("kilometara na sat") || bez.includes("kvadratnih") ||
      bez.includes("cetvornih") || bez.includes("okretaja")) {
  // Brzina riječima: "160 kilometara na sat" je 160 km/h.
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s+kilometara na sat/g)) {
    jaka.add(`${kanonBroja(m[1])} km/h`);
  }
  // Površina: kvadratni i četvorni metri, cijena kvadrata.
  for (const m of t.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s+(?:kvadratnih|četvornih)\s+metara/g)) {
    jaka.add(`${kanonBroja(m[1])} m2`);
  }
  // Okretaji u minuti i pola sata.
  for (const m of t.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+okretaja/g)) {
    jaka.add(`${kanonBroja(m[1])} okretaj`);
  }
  }
  if (/pola sata/.test(t)) jaka.add("30 minuta");

  // Godine i datumi, trinaesti krug. Parafraza mijenja zapis datuma
  // ("1. prosinca 1918." prema "1.12.1918."), ali datum ostaje.
  // Godina sama nije dokaz (1918. imaju svi radovi o tom ratu), zato
  // sidro nosi isti ograničen udio kao ostala.
  if (t.includes("/") || /\d\./.test(t) || bez.includes("godine") ||
      bez.includes("krista") ||
      /sijecnja|veljace|ozujka|travnja|svibnja|lipnja|srpnja|kolovoza|rujna|listopada|studenog|prosinca/.test(bez)) {
  // Datum riječju: 1. prosinca 1918., 14. ožujka (bez godine).
  for (const m of bezDijakritike.matchAll(
    /(\d{1,2})\.\s*(sijecnja|veljace|ozujka|travnja|svibnja|lipnja|srpnja|kolovoza|rujna|listopada|studenoga|studenog|prosinca)\s*(\d{3,4})?\.?/g)) {
    const mjesec = MJESECI[m[2]];
    jaka.add(m[3] ? `datum ${m[1]}.${mjesec}.${m[3]}` : `datum ${m[1]}.${mjesec}`);
    if (m[3]) jaka.add(`godina ${m[3]}`);
  }
  // Datum znamenkama: 1.12.1918., 14.3. (bez godine), 9.9.2024.
  for (const m of t.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(\d{3,4})?\.?(?!\d)/g)) {
    const dan = parseInt(m[1], 10), mjesec = parseInt(m[2], 10);
    if (dan < 1 || dan > 31 || mjesec < 1 || mjesec > 12) continue;
    // "3,2" nije datum, a decimala s točkom "3.2%" ima % iza.
    jaka.add(m[3] ? `datum ${dan}.${mjesec}.${m[3]}` : `datum ${dan}.${mjesec}`);
    if (m[3]) jaka.add(`godina ${m[3]}`);
  }
  // Školska godina: 2024./2025. i 2024/25 isti su zapis.
  for (const m of t.matchAll(/\b(20\d{2})\.?\s*\/\s*(?:20)?(\d{2})\.?/g)) {
    jaka.add(`skolska godina ${m[1]}/${m[2]}`);
  }
  // Godina s oznakom: 1918. godine, godine 1669., u 1862., od 1939. do
  // 1945., između 1939. i 1945. Goli četveroznamenkasti broj bez točke
  // i bez oznake nije godina (1340 eura, 2400 metara).
  for (const m of bezDijakritike.matchAll(
    /(?:godine|godina|godini|u|od|do|izmedu|oko|ljeti|ljeta)?\s*\b(\d{3,4})\.(?=\s+(?:godine|godina|godini|poslije|prije)\b|\s*(?:,|;|:|\)|$|\bi\b|\bdo\b))/g)) {
    const g = parseInt(m[1], 10);
    // Ispod 400 broj je češće raspon ili količina nego godina
    // ("raspon od 82 do 134."); godine prije Krista hvata uzorak niže.
    if (g >= 400 && g <= 2099) jaka.add(`godina ${g}`);
  }
  for (const m of bezDijakritike.matchAll(/\bgodine\s+(\d{3,4})\b/g)) {
    jaka.add(`godina ${m[1]}`);
  }
  // Prije Krista: 44. godine prije Krista i 44. pr. Kr.
  for (const m of bezDijakritike.matchAll(/(\d{1,4})\.?\s*(?:godine\s+)?(?:prije krista|pr\.?\s*kr\.?|p\.?\s*n\.?\s*e\.?)/g)) {
    jaka.add(`godina ${m[1]} prkr`);
    jaka.delete(`godina ${m[1]}`);
  }
  }
  // Stoljeće: 19. stoljeće, devetnaesto stoljeće, XIX. stoljeće.
  if (bez.includes("stoljec") || bez.includes("desetih") || t.includes("-ih") ||
      t.includes("-ima") || bez.includes("razred") || bez.includes("semestr") ||
      bez.includes("godisnj") || bez.includes("godine") || bez.includes("iq") ||
      bez.includes("kvocijent") || bez.includes("skali")) {
  for (const m of bezDijakritike.matchAll(/(\d{1,2})\.?\s*stoljec/g)) {
    jaka.add(`stoljece ${m[1]}`);
  }
  for (const m of bezDijakritike.matchAll(/\b([a-z]+)\.?\s+stoljec/g)) {
    const n = REDNI[m[1]] ?? RIMSKI[m[1]];
    if (n) jaka.add(`stoljece ${n}`);
  }
  // Desetljeće: šezdesetih godina, 1960-ih, 60-ih godina.
  for (const m of bezDijakritike.matchAll(/\b(dvadesetih|tridesetih|cetrdesetih|pedesetih|sezdesetih|sedamdesetih|osamdesetih|devedesetih)\b/g)) {
    jaka.add(`desetljece ${DESETLJECA[m[1]]}`);
  }
  for (const m of t.matchAll(/\b(?:19|20)?(\d{2})-ih\b/g)) {
    jaka.add(`desetljece ${parseInt(m[1], 10)}`);
  }
  for (const m of t.matchAll(/\b(19\d0|20\d0)-ima\b/g)) {
    jaka.add(`desetljece ${parseInt(m[1].slice(2), 10)}`);
  }
  // Razred i semestar rednim brojem: 5. razreda i petog razreda,
  // 3. semestru i trećeg semestra.
  for (const m of bezDijakritike.matchAll(/(\d{1,2})\.?\s*(razred|semestar|semestru|semestra)/g)) {
    jaka.add(`${m[1]} ${m[2].startsWith("razred") ? "razred" : "semestar"}`);
  }
  for (const m of bezDijakritike.matchAll(/\b([a-z]+)\s+(razred\w*|semestr\w*)/g)) {
    const n = REDNI[m[1]];
    if (n) jaka.add(`${n} ${m[2].startsWith("razred") ? "razred" : "semestar"}`);
  }
  // Dob riječju: sedmogodišnjaci i djeca od sedam godina, tridesete
  // godine i 30. godine života.
  for (const [korijen, n] of Object.entries(DOB_RIJECI)) {
    if (bezDijakritike.includes(korijen)) jaka.add(`${n} godina`);
  }
  for (const m of bezDijakritike.matchAll(/\b(dvadesete|tridesete|cetrdesete|pedesete)\s+godine\b/g)) {
    jaka.add(`${REDNI[m[1]]} godina`);
  }
  // Kvocijent inteligencije: IQ 108 i kvocijent inteligencije 108.
  for (const m of t.matchAll(/\biq\b[^0-9]{0,40}(\d{2,3})\b/g)) {
    jaka.add(`iq ${m[1]}`);
  }
  for (const m of bezDijakritike.matchAll(/kvocijent\w*\s+inteligencije[^0-9]{0,40}(\d{2,3})\b/g)) {
    jaka.add(`iq ${m[1]}`);
  }
  // Skala: na skali od 1 do 5 i na skali 1-5.
  for (const m of bezDijakritike.matchAll(/skali\s+(?:od\s+)?(\d+)\s*(?:do|-)\s*(\d+)/g)) {
    jaka.add(`skala ${m[1]}-${m[2]}`);
  }
  }
  if (/postotn|\bpp\b|pogresk|izlaznost|izasl|prag|svak|dva od tri|tri od cetiri|devet od deset|dvotrecinsk|djeteta|djece|brak|razvod|rastav|ctr|klikova|konverzij|cpc|kliku|\broi\b|ulaganje|veci od troska|udio|trzista|otvaranja|otvorilo|pola milijuna/.test(bez)) {
  // Ankete i izbori, četrnaesti krug. Postotni bodovi: "4 postotna
  // boda" i "4 pp" isti su podatak, a postotni bod nije postotak.
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:postotn\w+\s+bod\w*|pp)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} pp`);
  }
  // Pogreška uzorka: "pogreška uzorka od ±3 posto" i "granica
  // pogreške 3 postotna boda" isti su podatak.
  for (const m of bezDijakritike.matchAll(/(?:pogresk\w*|granica pogreske)[^0-9±]{0,20}±?\s*(\d+(?:[.,]\d+)?)\s*(?:posto|%|postotn)/g)) {
    jaka.add(`pogreska ${kanonBroja(m[1])} pp`);
    jaka.add(`${kanonBroja(m[1])} pp`);
  }
  for (const m of t.matchAll(/±\s*(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`pogreska ${kanonBroja(m[1])} pp`);
    jaka.add(`${kanonBroja(m[1])} pp`);
  }
  // Izlaznost: "izlaznost 52 posto" i "izašlo 52% birača".
  for (const m of bezDijakritike.matchAll(/izlaznost\w*[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`izlaznost ${kanonBroja(m[1])} posto`);
  }
  for (const m of bezDijakritike.matchAll(/izasl\w*\s+(?:je\s+)?(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`izlaznost ${kanonBroja(m[1])} posto`);
  }
  // Izborni prag: "prag od 5 posto" i "prag od 5%".
  for (const m of bezDijakritike.matchAll(/prag\w*\s+(?:od\s+)?(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`prag ${kanonBroja(m[1])} posto`);
  }
  // Omjeri riječima: svaki treći je 33 posto, dva od tri 67 posto,
  // dvotrećinska većina 67 posto. Sam omjer nije dokaz, nosi isti
  // ograničen udio kao ostala sidra.
  for (const m of bezDijakritike.matchAll(/\bsvak\w+\s+(drugi|treci|cetvrti|peti|sesti|deseti)\b/g)) {
    jaka.add(`${SVAKI[m[1]]} posto`);
  }
  if (/dva od tri/.test(bezDijakritike)) jaka.add("67 posto");
  if (/tri od cetiri/.test(bezDijakritike)) jaka.add("75 posto");
  if (/devet od deset/.test(bezDijakritike)) jaka.add("90 posto");
  if (/dvotrecinsk/.test(bezDijakritike)) jaka.add("67 posto");
  // Fertilitet: "1,4 djeteta po ženi" i "rodi 1.4 djece".
  for (const m of bezDijakritike.matchAll(/(\d+[.,]\d+)\s+(?:djeteta|djece)\b/g)) {
    jaka.add(`fertilitet ${kanonBroja(m[1])}`);
  }
  // Brak i razvod na tisuću stanovnika: broj uz brak ili rastavu.
  for (const m of bezDijakritike.matchAll(/(\d+[.,]\d+)\s+(?:braka|brakova|razvoda|rastav\w*)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} na1000`);
  }
  for (const m of bezDijakritike.matchAll(/(?:brakova|razvoda)[^0-9]{0,30}(\d+[.,]\d+)\s+na\s+(?:tisucu|1000)/g)) {
    jaka.add(`${kanonBroja(m[1])} na1000`);
  }
  // Marketing: stope i kratice. CTR i stopa klikova, CPC i cijena po
  // kliku, ROI i povrat na ulaganje, konverzija i stopa konverzije.
  for (const m of bezDijakritike.matchAll(/(?:ctr|stopa klikova)[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`ctr ${kanonBroja(m[1])} posto`);
  }
  for (const m of bezDijakritike.matchAll(/(?:konverzij\w*)[^0-9]{0,30}(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`konverzija ${kanonBroja(m[1])} posto`);
  }
  for (const m of bezDijakritike.matchAll(/(?:cpc|cijena po kliku)[^0-9]{0,20}(\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`cpc ${kanonBroja(m[1])}`);
  }
  // \broi\b: "proizvoda" sadrži roi, sidro ne smije nastati iz njega.
  for (const m of bezDijakritike.matchAll(/(?:\broi\b|povrat\w*\s+na\s+ulaganje)[^0-9]{0,30}(\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`roi ${kanonBroja(m[1])}`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+puta\s+veci\s+od\s+troska/g)) {
    jaka.add(`roi ${kanonBroja(m[1])}`);
  }
  // Tržišni udio: "udio brenda 18 posto" i "drži 18% tržišta".
  for (const m of bezDijakritike.matchAll(/udio[^0-9]{0,30}(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`udio trzista ${kanonBroja(m[1])} posto`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|posto)\s+trzista/g)) {
    jaka.add(`udio trzista ${kanonBroja(m[1])} posto`);
  }
  // Stopa otvaranja: "stopa otvaranja 24 posto" i "otvorilo 24%".
  for (const m of bezDijakritike.matchAll(/(?:stopa otvaranja|otvorilo)[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`otvaranje ${kanonBroja(m[1])} posto`);
  }
  // Pola milijuna je 500.000.
  if (/pola milijuna/.test(bezDijakritike)) jaka.add("500000 ljudi");
  }
  // Goli broj s tisućicama kao sidro: 320.000 i 320 tisuća isti su
  // podatak i kad jedinica u parafrazi nestane ("žive same").
  for (const m of t.matchAll(/\b(\d{1,3}(?:\.\d{3})+)\b/g)) {
    jaka.add(kanonBroja(m[1]));
  }
  if (bez.includes("mandat") || bez.includes("zastupnik")) {
  // Mandati iz omjera: "76 od 151 zastupnika" daje oba broja kao
  // mandate, kao i "76 mandata od ukupno 151 zastupničkog mjesta".
  for (const m of bezDijakritike.matchAll(/(\d+)\s+od\s+(?:ukupno\s+)?(\d+)\s+(?:zastupnik\w*|mandat\w*)/g)) {
    jaka.add(`${m[1]} mandat`);
    jaka.add(`${m[2]} mandat`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+)\s+zastupnick\w*\s+mjesta/g)) {
    jaka.add(`${m[1]} mandat`);
  }

  }
  if (/cl|cm|mm|m2|m3|m²|m³|kubicnih|kubnih|kpa|mpa|kn\/m2|w\/m2k|kg\/m3|kwh\/m2|paskal|kilonjut|kg po|kilovatsati po|po kvadratu|stupnj|x|×|razred|koeficijent|ubrzanj|mjesec dana|godinu dana|godina dana|pola godine/.test(bez) || /čl|°|€/.test(t) || /C\d/.test(tekst)) {
  // Pravo, građevina i arhitektura, petnaesti krug.
  // Članak i stavak u svim zapisima, kao u pravno.ts.
  for (const m of t.matchAll(/(?:članak|članka|članku|člankom|čl\.?)\s*(\d+)\s*\.?\s*(?:stavak|stavka|stavku|stavkom|st\.?)\s*(\d+)?/g)) {
    jaka.add(m[2] ? `cl${m[1]}st${m[2]}` : `cl${m[1]}`);
  }
  // Mjesec dana je 30 dana, godina dana je 1 godina, pola godine 6 mjeseci.
  if (/mjesec dana/.test(bezDijakritike)) jaka.add("30 dan");
  if (/godinu dana|godina dana/.test(bezDijakritike)) jaka.add("1 godina");
  if (/pola godine/.test(bezDijakritike)) jaka.add("6 mjesec");
  // Centimetar i milimetar svode se na metar: 120 cm je 1,2 metra.
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*(cm|mm)\b/g)) {
    const v = parseFloat(kanonBroja(m[1])) / (m[2] === "cm" ? 100 : 1000);
    jaka.add(`${Math.round(v * 1000) / 1000} m`);
    if (m[2] === "cm") jaka.add(`${kanonBroja(m[1])} cm`);
  }
  // Površina i obujam kraticom: 120 m2, 450 m3, kubični metri.
  for (const m of t.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*(m2|m²|m3|m³)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2].replace("²", "2").replace("³", "3")}`);
    jaka.delete(kanonBroja(m[1]));
  }
  for (const m of bezDijakritike.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s+(?:kubicnih|kubnih)\s+metara/g)) {
    jaka.add(`${kanonBroja(m[1])} m3`);
  }
  // Inženjerske jedinice, kratica i riječ isti kanon. Velika slova
  // nose značenje (kN nije kuna), pa se čita izvorni tekst.
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*(kPa|MPa|kN\/m2|W\/m2K|kg\/m3|kWh\/m2|€\/m2)/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2].toLowerCase().replace("€", "eur")}`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+(kilopaskal\w*|megapaskal\w*)/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2].startsWith("kilo") ? "kpa" : "mpa"}`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+|pet|deset)\s+kilonjut\w*\s+po kvadratnom metru/g)) {
    const n = { pet: "5", deset: "10" }[m[1]] ?? m[1];
    jaka.add(`${n} kn/m2`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+kg po (?:kubicnom|kubnom) metru/g)) {
    jaka.add(`${kanonBroja(m[1])} kg/m3`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+kilovatsati po kvadratnom metru/g)) {
    jaka.add(`${kanonBroja(m[1])} kwh/m2`);
  }
  for (const m of bezDijakritike.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+eura po kvadratu/g)) {
    jaka.add(`${kanonBroja(m[1])} eur/m2`);
  }
  // Stupanj nagiba: 35 stupnjeva i 35°, ali 60 °C ostaje temperatura.
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+stupnj\w*/g)) {
    jaka.add(`${kanonBroja(m[1])} stupanj`);
  }
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*°(?![cC])/g)) {
    jaka.add(`${kanonBroja(m[1])} stupanj`);
  }
  // Dimenzije otvora: 1,5 x 1,2 metra i 150x120 cm isti su podatak.
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(metara|metra|m|cm)\b/g)) {
    const f = m[3] === "cm" ? 1 : 100;
    const a = Math.round(parseFloat(kanonBroja(m[1])) * f);
    const b = Math.round(parseFloat(kanonBroja(m[2])) * f);
    jaka.add(`dimenzija ${a}x${b}cm`);
  }
  // Razred betona i energetski razred: C30/37, razred B.
  for (const m of tekst.matchAll(/\bC(\d{2})\/(\d{2})\b/g)) {
    jaka.add(`beton c${m[1]}/${m[2]}`);
  }
  for (const m of bezDijakritike.matchAll(/(?:energetsk\w*\s+razred\w*|razreda)\s+([a-g])\b/g)) {
    jaka.add(`energetski razred ${m[1]}`);
  }
  // Koeficijent izgrađenosti decimalom je udio parcele: 0,4 je 40 posto.
  // Koeficijent prolaska topline nije udio i ovdje se ne hvata.
  for (const m of bezDijakritike.matchAll(/koeficijent\w*\s+(?:izgradenosti|iskoristivosti)[^0-9]{0,20}0[.,](\d+)/g)) {
    jaka.add(`${parseInt(m[1].padEnd(2, "0").slice(0, 2), 10)} posto`);
  }
  // Seizmičko ubrzanje: 0,2 g uz ubrzanje, ne gram.
  for (const m of bezDijakritike.matchAll(/ubrzanj\w*[^0-9]{0,30}(\d+[.,]\d+)\s*g\b/g)) {
    jaka.add(`ubrzanje ${kanonBroja(m[1])}g`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+[.,]\d+)\s*g\b[^.]{0,20}ubrzanj/g)) {
    jaka.add(`ubrzanje ${kanonBroja(m[1])}g`);
  }

  }
  // Čuvar bloka, osamnaesti krug: bez ijedne ključne riječi bloka nijedno sidro bloka ne nastaje.
  if (/µm|\bum\b|\bnm\b|mikromet|nanomet|parova baza|u minuti|sat i pol|celzijev|mol\/l|mol\w* po litri|g\/mol|grama po molu|\bph\b|\bml\b|pola litre|\bmg\b|grama|litara|litre|×\s*10|e\d|\bkj\b|dzul|m\/s|metara u sekundi|njutn|\bn\b|\bj\b|ω|\bma\b|km\/s|kilometara u sekundi|°c|kelvin|\bev\b|elektronvolt|\bkb\b|\bmb\b|\bgb\b|\btb\b|kilobajt|megabajt|gigabajt|terabajt|mb\/s|gb\/s|megabit|gigabit|o\(|piksel/.test(bez)) {
  // Biologija, kemija, fizika, informatika, šesnaesti krug.
  // Mikrometar i nanometar, kratica i riječ isti kanon.
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*(µm|um|nm)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2] === "nm" ? "nm" : "um"}`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+(mikromet\w*|nanomet\w*)/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2].startsWith("mikro") ? "um" : "nm"}`);
  }
  // Parovi baza u milijardama: 3 milijarde parova baza i 3 mlrd. parova baza.
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:milijard\w*|mlrd\.?)\s+parova baza/g)) {
    jaka.add(`${kanonBroja(m[1])} mlrd par baza`);
  }
  // Puls: 72 puta u minuti i 72 otkucaja u minuti isti su podatak.
  for (const m of bezDijakritike.matchAll(/(\d+)\s+(?:puta|otkucaja)\s+u minuti/g)) {
    jaka.add(`${m[1]} bpm`);
  }
  if (/sat i pol/.test(bezDijakritike)) jaka.add("90 minuta");
  // Stupnjevi Celzijevi nisu stupanj nagiba: 25 stupnjeva Celzijevih
  // je 25 °C, pa se sidro nagiba uklanja.
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+stupnj\w*\s+celzijev\w*/g)) {
    jaka.add(`${kanonBroja(m[1])} c`);
    jaka.delete(`${kanonBroja(m[1])} stupanj`);
  }
  // Kemija: mol/L i mol po litri, g/mol i grama po molu, pH.
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*mol\/L\b/g)) {
    jaka.add(`${kanonBroja(m[1])} mol/l`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+mola? po litri/g)) {
    jaka.add(`${kanonBroja(m[1])} mol/l`);
  }
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*g\/mol\b/g)) {
    jaka.add(`${kanonBroja(m[1])} g/mol`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+grama po molu/g)) {
    jaka.add(`${kanonBroja(m[1])} g/mol`);
  }
  for (const m of tekst.matchAll(/\bpH\b[^0-9]{0,30}(\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`ph ${kanonBroja(m[1])}`);
  }
  // Mililitar i miligram svode se na litru i gram: 500 ml je pola
  // litre, 250 mg je 0,25 grama.
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*ml\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) / 10) / 100} l`);
  }
  if (/pola litre/.test(bezDijakritike)) jaka.add("0.5 l");
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*mg\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1]))) / 1000} g`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+[.,]\d+)\s+(grama|litara|litre)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2] === "grama" ? "g" : "l"}`);
  }
  // Znanstveni zapis: 6,02×10^23 i 6.02e23 isti su broj.
  for (const m of t.matchAll(/(\d+[.,]\d+)\s*[×x·]\s*10\^(\d+)/g)) {
    jaka.add(`${kanonBroja(m[1])}e${m[2]}`);
  }
  for (const m of t.matchAll(/\b(\d+[.,]\d+)e(\d+)\b/g)) {
    jaka.add(`${kanonBroja(m[1])}e${m[2]}`);
  }
  // Kilodžul i džul, kratica i riječ isti kanon.
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*(kJ|J)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2].toLowerCase()}`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+(kilodzul\w*|dzul\w*)/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2].startsWith("kilo") ? "kj" : "j"}`);
  }
  // Fizika: m/s i km/h isti su podatak (30 m/s je 108 km/h), m/s2,
  // njutn, om, miliamper i amper, km/s, kelvin i Celzijev stupanj.
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*m\/s2\b/g)) {
    jaka.add(`${kanonBroja(m[1])} m/s2`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+metara u sekundi na kvadrat/g)) {
    jaka.add(`${kanonBroja(m[1])} m/s2`);
  }
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*m\/s\b(?!2)/g)) {
    const v = parseFloat(kanonBroja(m[1]));
    jaka.add(`${kanonBroja(m[1])} m/s`);
    jaka.add(`${Math.round(v * 36) / 10} km/h`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+metara u sekundi(?! na kvadrat)/g)) {
    const v = parseFloat(kanonBroja(m[1]));
    jaka.add(`${kanonBroja(m[1])} m/s`);
    jaka.add(`${Math.round(v * 36) / 10} km/h`);
  }
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*N\b/g)) {
    jaka.add(`${kanonBroja(m[1])} n`);
  }
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*Ω/g)) {
    jaka.add(`${kanonBroja(m[1])} ohm`);
  }
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*mA\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1]))) / 1000} a`);
  }
  for (const m of bezDijakritike.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s*(?:km\/s|kilometara u sekundi)/g)) {
    jaka.add(`${kanonBroja(m[1])} km/s`);
  }
  // 0 °C je približno 273 K (273,15 zaokruženo). Oba zapisa daju oba
  // sidra, pa se parafraza spaja; približnost je u nalazu.
  for (const m of t.matchAll(/(-?\d+(?:[.,]\d+)?)\s*°c\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) + 273.15)} k`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+kelvin\w*/g)) {
    jaka.add(`${kanonBroja(m[1])} k`);
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) - 273.15)} c`);
  }
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*eV\b/g)) {
    jaka.add(`${kanonBroja(m[1])} ev`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+elektronvolt\w*/g)) {
    jaka.add(`${kanonBroja(m[1])} ev`);
  }
  // Informatika: GB, MB, TB i riječi svode se na MB decimalno
  // (2 GB je 2000 MB; binarni 1024 ovdje se ne razlikuje, vidi nalaz).
  const SKALA_MB: Record<string, number> = {
    kb: 0.001, mb: 1, gb: 1000, tb: 1000000,
    kilobajt: 0.001, megabajt: 1, gigabajt: 1000, terabajt: 1000000,
  };
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*(KB|MB|GB|TB)\b/g)) {
    const v = parseFloat(kanonBroja(m[1])) * SKALA_MB[m[2].toLowerCase()];
    jaka.add(`${Math.round(v * 1000) / 1000} mb`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+(kilobajt\w*|megabajt\w*|gigabajt\w*|terabajt\w*)/g)) {
    const v = parseFloat(kanonBroja(m[1])) * SKALA_MB[m[2].slice(0, 8)];
    jaka.add(`${Math.round(v * 1000) / 1000} mb`);
  }
  // Brzina prijenosa: Mb/s i megabita u sekundi. Velika slova nose
  // značenje (Mb nije MB), pa se kratica čita iz izvornog teksta.
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*(Mb\/s|Gb\/s)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2].toLowerCase()}`);
  }
  for (const m of bezDijakritike.matchAll(/(\d+(?:[.,]\d+)?)\s+(megabit\w*|gigabit\w*)\s+u sekundi/g)) {
    jaka.add(`${kanonBroja(m[1])} ${m[2].startsWith("mega") ? "mb/s" : "gb/s"}`);
  }
  // Složenost algoritma: O(n log n), O(n^2), O(n).
  for (const m of t.matchAll(/\bo\(\s*(n\s*log\s*n|n\^2|n\^3|log\s*n|n|1)\s*\)/g)) {
    jaka.add(`slozenost o(${m[1].replace(/\s+/g, " ")})`);
  }
  // Razlučivost slike: 1920x1080 piksela.
  for (const m of bezDijakritike.matchAll(/(\d{3,4})\s*[x×]\s*(\d{3,4})\s+piksel\w*/g)) {
    jaka.add(`razlucivost ${m[1]}x${m[2]}`);
  }

  }
  // Razlomci riječju uz posto: tri četvrtine je 75 posto.
  if (/tri cetvrtine/.test(bezDijakritike)) jaka.add("75 posto");
  if (/dvije trecine/.test(bezDijakritike)) jaka.add("67 posto");
  if (/polovina|polovica/.test(bezDijakritike)) jaka.add("50 posto");

  // Tisućice se u rijeciSBrojevima raspadaju ("50.000" postaje
  // "50 000"), pa se ovdje spajaju natrag; inače nastaju lažna
  // sidra poput "000 korisnik". Decimala "3 2" nije tisućica.
  let rijeci = rijeciInterno(tekst);
  for (let promjena = true; promjena;) {
    promjena = false;
    const spojene: string[] = [];
    for (let i = 0; i < rijeci.length; i++) {
      if (/^\d+$/.test(rijeci[i]) && /^\d{3}$/.test(rijeci[i + 1] ?? "")) {
        spojene.push(rijeci[i] + rijeci[i + 1]);
        i++;
        promjena = true;
      } else spojene.push(rijeci[i]);
    }
    rijeci = spojene;
  }
  // Brzina brojem riječima: "devedeset kilometara na sat" je 90 km/h.
  const spojeno = rijeci.join(" ");
  for (const m of spojeno.matchAll(/(\d+) kilometara na sat/g)) {
    jaka.add(`${m[1]} km/h`);
  }
  // Tisuće riječju: "320 tisuća birača" postaje niz "320 1000 biraca",
  // pa sidro mora biti 320000 glas, ne 1000 glas. Isto vrijedi za
  // klikove, pratitelje, preglede i goli broj bez jedinice.
  for (const m of spojeno.matchAll(/(\d+) 1000(?: ([a-z]+))?/g)) {
    const ukupno = String(parseInt(m[1], 10) * 1000);
    jaka.add(ukupno);
    if (m[2] && JEDINICE[m[2]]) jaka.add(`${ukupno} ${JEDINICE[m[2]]}`);
  }
  for (const m of spojeno.matchAll(/(\d+) mjesto za parkiranje/g)) {
    jaka.add(`${m[1]} parkirno mjesto`);
  }
  // Broj riječju uz površinu i obujam: pedeset kvadratnih metara.
  for (const m of spojeno.matchAll(/(\d+) kvadratnih metara/g)) {
    jaka.add(`${m[1]} m2`);
  }
  for (const m of spojeno.matchAll(/(\d+) (?:kubicnih|kubnih) metara/g)) {
    jaka.add(`${m[1]} m3`);
  }
  // Otpremnina: broj i plaća nisu susjedni ("tri prosječne plaće").
  for (const m of spojeno.matchAll(/(\d+) (?:[a-z]+ ){0,2}place\b/g)) {
    jaka.add(`${m[1]} placa`);
  }
  // Korisnici s pridjevom između: "50.000 aktivnih korisnika".
  for (const m of spojeno.matchAll(/(\d+) (?:[a-z]+ )?korisnika\b/g)) {
    jaka.add(`${m[1]} korisnik`);
  }
  for (let i = 0; i < rijeci.length; i++) {
    if (!/^\d+$/.test(rijeci[i])) continue;
    brojevi.add(rijeci[i]);
    // Decimalni broj "3,2 GHz" raspada se na "3 2 ghz"; drugi dio nije
    // sidro. Decimalna sidra hvata uzorak iznad na izvornom tekstu.
    if (i > 0 && /^\d+$/.test(rijeci[i - 1])) continue;
    // Goli četveroznamenkasti i veći broj sidro je i bez jedinice:
    // "15.000" i "15000" isti su podatak u oba zapisa.
    if (parseInt(rijeci[i], 10) >= 1000) jaka.add(rijeci[i]);
    const sljedeca = rijeci[i + 1];
    if (sljedeca && JEDINICE[sljedeca]) {
      jaka.add(`${rijeci[i]} ${JEDINICE[sljedeca]}`);
    }
  }

  // Čuvar bloka, osamnaesti krug: bez ijedne ključne riječi bloka nijedno sidro bloka ne nastaje.
  if (/km2|hektar|cetvornih kilometara|kvadratnih kilometara|stanovnika po|st\.\/km2|nadmorsk|milja|milje|milju|miljama|m3\/s|metara u sekundi|oborin|sirin|duzin|promil|‰|otoka|koraka|posjetitelja|vo2max|ml\/kg|mililitra po kilogramu|1rm|maksimaln\w+ opterecenja|maksimalnog ponavljanja|srcane frekvencije|hrmax|\bbmi\b|indeks tjelesne|kg\/m2|tjelesne masti|masnog tkiva|po kilometru|traje|trajanje|\bsat|serij|ponavljanja|rezultat|omjer|\binca\b|\binc\b|udar\w+ u minuti|mjer|cetvrtinsk|sestosminsk|megapiksel|\bmp\b|\bdpi\b|tocaka po incu|vjerojatnost|sansa|radijan|cm2|cetvornih centimetara|kvadratnih centimetara|nepoznanic|log|diferencij|razlika susjednih|retka|matric|kardinalnost|korijen|derivacij|nagib tangente|centimet|\bm\b|:|π|√|x\s*=|stupnj|\bkut\b/.test(bez)) {
  // Geografija, kineziologija, umjetnost, matematika, sedamnaesti
  // krug. Blok je na kraju jer složeno trajanje i tempo brišu
  // sidra sastavnica (2 sata i 22 minute jedan su podatak, ne dva).
  // Površina: km2, četvorni kilometri, hektari (100 ha je 1 km2).
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*(?:km2|km²)\b/g)) {
    jaka.add(`${kanonBroja(m[1])} km2`);
    jaka.delete(kanonBroja(m[1]));
  }
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s+(?:cetvornih|kvadratnih)\s+kilometara/g)) {
    jaka.add(`${kanonBroja(m[1])} km2`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+milijun\w*\s+hektara/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 10000)} km2`);
    jaka.delete(`${kanonBroja(m[1])} mil`);
  }
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+hektara/g)) {
    // Ispod 100 hektara zaokruživanje na km2 daje lažno sidro
    // (25 hektara nije 0 km2); točna pretvorba u m2 je u 18. krugu.
    const ha = parseFloat(kanonBroja(m[1]));
    if (ha >= 100) jaka.add(`${Math.round(ha / 100)} km2`);
  }
  // Gustoća naseljenosti: stanovnici po četvornom kilometru i st./km2.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+stanovnika po (?:cetvornom|kvadratnom) kilometru/g)) {
    jaka.add(`gustoca ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*st\.\/km2/g)) {
    jaka.add(`gustoca ${kanonBroja(m[1])}`);
  }
  // Nadmorska visina i goli metar kraticom (74 m je 74 metra).
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+(?:metar|metara|m)\s+nadmorske/g)) {
    jaka.add(`nadmorska ${kanonBroja(m[1])} m`);
  }
  for (const m of bez.matchAll(/nadmorska visina[^0-9]{0,25}(\d{1,3}(?:\.\d{3})+|\d+)\s*(?:m|metara|metar)\b/g)) {
    jaka.add(`nadmorska ${kanonBroja(m[1])} m`);
  }
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s+m\b/g)) {
    jaka.add(`${kanonBroja(m[1])} m`);
  }
  for (const m of spojeno.matchAll(/(\d+) centimet\w*/g)) {
    jaka.add(`${m[1]} cm`);
    jaka.add(`${parseInt(m[1], 10) / 100} m`);
  }
  // Milja se svodi na kilometar, zaokruženo (100 milja je 161 km).
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:milja|milje|milju|miljama)\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 1.609)} km`);
  }
  // Protok rijeke: m3/s i kubični metri u sekundi.
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*m3\/s\b/g)) {
    jaka.add(`protok ${kanonBroja(m[1])} m3/s`);
  }
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+(?:kubicnih|kubnih)\s+metara u sekundi/g)) {
    jaka.add(`protok ${kanonBroja(m[1])} m3/s`);
  }
  // Oborine: mm je litra po četvornom metru.
  if (/oborin/.test(bez)) {
    for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*mm\b/g)) {
      jaka.add(`oborine ${kanonBroja(m[1])} mm`);
      jaka.delete(`${parseFloat(kanonBroja(m[1])) / 1000} m`);
      jaka.delete(kanonBroja(m[1]));
    }
    for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+litara[^.]{0,30}po (?:cetvornom|kvadratnom) metru/g)) {
      jaka.add(`oborine ${kanonBroja(m[1])} mm`);
      jaka.delete(`${kanonBroja(m[1])} l`);
      jaka.delete(kanonBroja(m[1]));
    }
  }
  // Zemljopisna širina i dužina u stupnjevima.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*°\s*(?:sjeverne|juzne) sirine/g)) {
    jaka.add(`sirina ${parseFloat(kanonBroja(m[1]))}`);
  }
  for (const m of bez.matchAll(/sirina[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s+stupnj\w*\s+(?:sjeverno|juzno)/g)) {
    jaka.add(`sirina ${parseFloat(kanonBroja(m[1]))}`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*°\s*(?:istocne|zapadne) duzine/g)) {
    jaka.add(`duzina ${parseFloat(kanonBroja(m[1]))}`);
  }
  for (const m of bez.matchAll(/duzina[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s+stupnj\w*\s+(?:istocno|zapadno)/g)) {
    jaka.add(`duzina ${parseFloat(kanonBroja(m[1]))}`);
  }
  // Promil znakom i riječju, s predznakom.
  for (const m of bez.matchAll(/(-|minus\s+)?(\d+(?:[.,]\d+)?)\s*(?:‰|promila\b|promil\b)/g)) {
    jaka.add(`${m[1] ? "-" : ""}${kanonBroja(m[2])} promil`);
  }
  // Broj otoka, koraka, posjetitelja kad broj nije susjedan jedinici.
  for (const m of spojeno.matchAll(/broj (otoka|koraka|posjetitelja)[^0-9]{0,45}(\d+)(\s+1000)?/g)) {
    const jedinica = { otoka: "otok", koraka: "korak", posjetitelja: "posjetitelj" }[m[1]];
    jaka.add(`${parseInt(m[2], 10) * (m[3] ? 1000 : 1)} ${jedinica}`);
  }
  // Kineziologija: VO2max, 1RM, HRmax, BMI.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*ml\/kg\/min/g)) {
    jaka.add(`vo2max ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/vo2max[^0-9]{0,25}(\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`vo2max ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+mililitra po kilogramu u minuti/g)) {
    jaka.add(`vo2max ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:posto|%)[^.]{0,40}(?:1rm|maksimalnog opterecenja|maksimalno opterecenje)/g)) {
    jaka.add(`1rm ${kanonBroja(m[1])} posto`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*%\s+od jednog maksimalnog ponavljanja/g)) {
    jaka.add(`1rm ${kanonBroja(m[1])} posto`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:posto|%)\s+maksimalne srcane frekvencije/g)) {
    jaka.add(`hrmax ${kanonBroja(m[1])} posto`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*%\s*hrmax/g)) {
    jaka.add(`hrmax ${kanonBroja(m[1])} posto`);
  }
  for (const m of bez.matchAll(/(?:indeks tjelesne mase|bmi)[^0-9]{0,25}(\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`bmi ${kanonBroja(m[1])}`);
    // Decimala iza BMI nije datum (23.4 nije 23. travnja).
    const dijelovi = kanonBroja(m[1]).split(".");
    if (dijelovi.length === 2) jaka.delete(`datum ${dijelovi[0]}.${parseInt(dijelovi[1], 10)}`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*kg\/m2/g)) {
    jaka.add(`bmi ${kanonBroja(m[1])}`);
  }
  // Udio tjelesne masti nije tržišni udio.
  if (/tjelesne masti|masnog tkiva/.test(bez)) {
    for (const s of [...jaka]) if (s.startsWith("udio trzista")) jaka.delete(s);
  }
  // Tempo trčanja: 4:30 po kilometru je četiri minute i trideset
  // sekundi po kilometru. Sastavnice se brišu, tempo je jedan podatak.
  for (const m of bez.matchAll(/(\d+):(\d{2})\s+po kilometru/g)) {
    jaka.add(`tempo ${parseInt(m[1], 10) * 60 + parseInt(m[2], 10)} s/km`);
  }
  for (const m of spojeno.matchAll(/(\d+) minut\w* i (\d+) sekund\w* po kilometru/g)) {
    jaka.add(`tempo ${parseInt(m[1], 10) * 60 + parseInt(m[2], 10)} s/km`);
    jaka.delete(`${m[1]} minuta`);
    jaka.delete(`${m[2]} s`);
  }
  // Trajanje: 2:15:30, sati minute sekunde, sati i minute, minute.
  for (const m of bez.matchAll(/\b(\d+):(\d{2}):(\d{2})\b/g)) {
    jaka.add(`trajanje ${parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3], 10)} s`);
  }
  for (const m of spojeno.matchAll(/(\d+) sat\w*,? (\d+) minut\w* i (\d+) sekund\w*/g)) {
    jaka.add(`trajanje ${parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3], 10)} s`);
    jaka.delete(`${m[1]} sat`);
    jaka.delete(`${m[2]} minuta`);
    jaka.delete(`${m[3]} s`);
  }
  for (const m of spojeno.matchAll(/(\d+) sat\w* i (\d+) minut\w*(?! i \d+ sekund)/g)) {
    const ukupnoMinuta = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    jaka.add(`trajanje ${ukupnoMinuta * 60} s`);
    jaka.add(`${ukupnoMinuta} minuta`);
    jaka.delete(`${m[1]} sat`);
    jaka.delete(`${m[2]} minuta`);
  }
  // "Traje 25 minuta" zadržava i sidro minuta: parafraza bez riječi
  // traje ("zadrže koncentraciju 25 minuta") ima samo to sidro.
  for (const m of spojeno.matchAll(/(?:traje|trajanje)[^0-9]{0,25}(\d+) minut\w*/g)) {
    jaka.add(`trajanje ${parseInt(m[1], 10) * 60} s`);
  }
  // Serije i ponavljanja, rezultat utakmice, omjer stranica.
  for (const m of bez.matchAll(/(\d+)\s+serij\w*\s+po\s+(\d+)\s+ponavljanja/g)) {
    jaka.add(`serije ${m[1]}x${m[2]}`);
  }
  for (const m of bez.matchAll(/(\d+)\s*[x×]\s*(\d+)\s+ponavljanja/g)) {
    jaka.add(`serije ${m[1]}x${m[2]}`);
  }
  for (const m of bez.matchAll(/rezultat\w*[^0-9]{0,20}(\d+)\s*(?::|prema)\s*(\d+)/g)) {
    jaka.add(`rezultat ${m[1]}:${m[2]}`);
  }
  for (const m of bez.matchAll(/omjer\w*[^0-9]{0,40}(\d+)\s*:\s*(\d+)/g)) {
    jaka.add(`omjer ${m[1]}:${m[2]}`);
  }
  for (const m of spojeno.matchAll(/omjer\w*[^0-9]{0,25}(\d+)\s+prema\s+(\d+)/g)) {
    jaka.add(`omjer ${m[1]}:${m[2]}`);
  }
  // Umjetnost: inč u centimetre (48 inča je 122 cm, zaokruženo),
  // metronom, mjera, megapiksel, dpi.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:inca|inc|incu)\b/g)) {
    const cm = Math.round(parseFloat(kanonBroja(m[1])) * 2.54);
    jaka.add(`${cm} cm`);
    jaka.add(`${cm / 100} m`);
  }
  for (const m of bez.matchAll(/(\d+)\s+(?:udarca|udaraca) u minuti/g)) {
    jaka.add(`${m[1]} bpm`);
  }
  for (const m of bez.matchAll(/mjer\w*\s+(\d+)\/(\d+)/g)) {
    jaka.add(`mjera ${m[1]}/${m[2]}`);
  }
  const MJERE: Record<string, string> = {
    dvocetvrtinsk: "2/4", trocetvrtinsk: "3/4",
    cetverocetvrtinsk: "4/4", sestosminsk: "6/8",
  };
  for (const [rijec, mjera] of Object.entries(MJERE)) {
    if (bez.includes(rijec)) jaka.add(`mjera ${mjera}`);
  }
  if (/trocetvrtinsk/.test(bez)) jaka.delete("25 posto");
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+megapiksel\w*/g)) {
    jaka.add(`${kanonBroja(m[1])} mp`);
  }
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*MP\b/g)) {
    jaka.add(`${kanonBroja(m[1])} mp`);
  }
  for (const m of bez.matchAll(/(\d+)\s*dpi\b/g)) {
    jaka.add(`${m[1]} dpi`);
  }
  for (const m of bez.matchAll(/(\d+)\s+tocaka po incu/g)) {
    jaka.add(`${m[1]} dpi`);
  }
  // Matematika: vjerojatnost razlomkom je postotak (3/8 je 37,5
  // posto, 1/6 približno 16,7), radijan, cm2, x, log, diferencija,
  // matrica, kardinalnost, korijen, derivacija.
  for (const m of bez.matchAll(/(?:vjerojatnost|sansa)[^.]{0,40}(\d+)\/(\d+)/g)) {
    const posto = Math.round((parseInt(m[1], 10) / parseInt(m[2], 10)) * 1000) / 10;
    jaka.add(`${posto} posto`);
    jaka.add(`razlomak ${m[1]}/${m[2]}`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+radijan\w*/g)) {
    jaka.add(`${kanonBroja(m[1])} radijan`);
    if (kanonBroja(m[1]) === "3.14") jaka.add("180 stupanj");
  }
  if (/radijan|sirina|duzina|\bkut\b|nagib|nagnut/.test(bez)) {
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+stupnj\w*/g)) {
      jaka.delete(`${kanonBroja(m[1])} c`);
    }
  }
  if (/π\s*radijan/.test(t)) {
    jaka.add("3.14 radijan");
    jaka.add("180 stupanj");
  }
  if (jaka.has("180 stupanj")) jaka.add("3.14 radijan");
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*cm2\b/g)) {
    jaka.add(`${kanonBroja(m[1])} cm2`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:cetvornih|kvadratnih)\s+centimetara/g)) {
    jaka.add(`${kanonBroja(m[1])} cm2`);
  }
  for (const m of t.matchAll(/\bx\s*=\s*(-?\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`x=${kanonBroja(m[1])}`);
  }
  for (const m of spojeno.matchAll(/nepoznanic\w*[^0-9]{0,25}(\d+)/g)) {
    jaka.add(`x=${m[1]}`);
  }
  for (const m of bez.matchAll(/logaritam od (\d+) po bazi (\d+) iznosi (\d+)/g)) {
    jaka.add(`log ${m[2]} ${m[1]}=${m[3]}`);
  }
  for (const m of bez.matchAll(/log(\d+)\((\d+)\)\s*=\s*(\d+)/g)) {
    jaka.add(`log ${m[1]} ${m[2]}=${m[3]}`);
    // "log10(1000)" nije deset tisuća.
    jaka.delete(String(parseInt(m[1], 10) * parseInt(m[2], 10)));
  }
  for (const m of bez.matchAll(/diferencij\w*\s+d\s*=\s*(-?\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`diferencija ${kanonBroja(m[1])}`);
  }
  for (const m of spojeno.matchAll(/razlika susjednih clanova niza iznosi (\d+)/g)) {
    jaka.add(`diferencija ${m[1]}`);
  }
  for (const m of bez.matchAll(/(\d+)\s+retka i (\d+)\s+stupca/g)) {
    jaka.add(`matrica ${m[1]}x${m[2]}`);
  }
  for (const m of bez.matchAll(/matric\w*[^0-9]{0,20}(\d+)\s*[x×]\s*(\d+)/g)) {
    jaka.add(`matrica ${m[1]}x${m[2]}`);
  }
  for (const m of bez.matchAll(/kardinalnost[^0-9]{0,25}(\d+)/g)) {
    jaka.add(`${m[1]} element`);
  }
  for (const m of bez.matchAll(/korijen od (\d+) iznosi (\d+)/g)) {
    jaka.add(`korijen ${m[1]}=${m[2]}`);
  }
  for (const m of t.matchAll(/√\s*(\d+)\s*=\s*(\d+)/g)) {
    jaka.add(`korijen ${m[1]}=${m[2]}`);
  }
  for (const m of bez.matchAll(/derivacij\w*[^.]{0,40}iznosi (\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`derivacija ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/nagib tangente[^.]{0,30}jednak je (\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`derivacija ${kanonBroja(m[1])}`);
  }

  }
  // Čuvar bloka, osamnaesti krug: bez ijedne ključne riječi bloka nijedno sidro bloka ne nastaje.
  if (/protein|tjelesne masti|masnog tkiva|humus|organska tvar|vlag|popunjenost|zauzetost|dolazaka|dolascima|t\/ha|hektar|\bha\b|l\/ha|biljaka|navodnjav|\bks\b|prirast|l\/100|lit\w+ na (?:sto|100)|cetvrt sata|\bkg\b|autobus|polaz|g\/km|co2|metara|\bkm\b|cvorova|milijun|nocenja|zadrzavanje|ocjen|[.,]\d+\/5|sezona|slozn|na milijun|\bttr\b|omjer tipova|bleu|samoglasnika|vokala|\bbroj\b|naglaska/.test(bez)) {
  // Agronomija, promet, turizam, lingvistika, osamnaesti krug.
  // Postotak u specifičnom kontekstu (protein, mast, humus, vlaga,
  // popunjenost, dolasci) dobiva vlastito sidro i gubi generičko:
  // 12,5 posto proteina i 12,5 posto tjelesne masti nisu isti
  // podatak, a generičko sidro ih je spajalo (lažno pozitivni).
  const specificanPosto = (oznaka: string, uzorak: RegExp) => {
    if (!/posto|%/.test(bez) || !uzorak.test(bez)) return;
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
      jaka.add(`${oznaka} ${kanonBroja(m[1])} posto`);
      jaka.delete(`${kanonBroja(m[1])} posto`);
    }
  };
  specificanPosto("protein", /protein/);
  specificanPosto("mast", /tjelesne masti|masnog tkiva/);
  specificanPosto("humus", /humus|organska tvar/);
  specificanPosto("vlaga", /vlag/);
  specificanPosto("popunjenost", /popunjenost|zauzetost/);
  specificanPosto("dolasci", /dolazaka|dolascima/);
  if (/trecin/.test(bez) && /dolazaka/.test(bez)) {
    jaka.add("dolasci 33 posto");
    jaka.delete("33 posto");
  }
  // Protein gramima po kilogramu je postotak (125 g/kg je 12,5 posto).
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+grama proteina po kilogramu/g)) {
    jaka.add(`protein ${parseFloat(kanonBroja(m[1])) / 10} posto`);
    jaka.delete(`${kanonBroja(m[1])} g`);
  }
  // Prinos i norme po hektaru: t/ha, kg/ha, l/ha. Tona po hektaru
  // svodi se na kg/ha, "šest i pol tona" uz hektar je 6,5 t/ha.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*t\/ha\b/g)) {
    jaka.add(`${kanonBroja(m[1])} t/ha`);
  }
  if (/hektar/.test(bez)) {
    for (const m of spojeno.matchAll(/(\d+) i pol ton\w*/g)) {
      jaka.add(`${parseInt(m[1], 10) + 0.5} t/ha`);
    }
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+ton\w*\s+[a-z]+\s+po hektaru/g)) {
      jaka.add(`${parseFloat(kanonBroja(m[1])) * 1000} kg/ha`);
    }
    for (const m of bez.matchAll(/(\d+)\s+kg\s+[a-z]+\s+po hektaru/g)) {
      jaka.add(`${m[1]} kg/ha`);
    }
    for (const m of bez.matchAll(/(\d+[.,]\d+)\s+ton\w*\s+[a-z]+/g)) {
      jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 1000)} kg/ha`);
      jaka.delete(`${kanonBroja(m[1])} t`);
    }
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+litara\s+[a-z]+/g)) {
      jaka.add(`${kanonBroja(m[1])} l/ha`);
      jaka.delete(`${kanonBroja(m[1])} l`);
    }
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*l\/ha\b/g)) {
    jaka.add(`${kanonBroja(m[1])} l/ha`);
  }
  // Gustoća sklopa: biljke po hektaru i po četvornom metru.
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+biljaka po hektaru/g)) {
    jaka.add(`${parseFloat(kanonBroja(m[1])) / 10000} biljka/m2`);
    jaka.delete(kanonBroja(m[1]));
    jaka.delete(`${kanonBroja(m[1])} biljka`);
  }
  if (/cetvornom metru|kvadratnom metru/.test(bez)) {
    for (const m of bez.matchAll(/(\d+[.,]\d+)\s+biljaka/g)) {
      jaka.add(`${kanonBroja(m[1])} biljka/m2`);
    }
  }
  // Navodnjavanje: 400 m3 po hektaru je 40 mm vode (1 mm je
  // 10 m3/ha). Mm uz navodnjavanje nije duljina.
  for (const m of bez.matchAll(/(\d+)\s*m3\s+[a-z]+\s+po hektaru/g)) {
    jaka.add(`navodnjavanje ${parseInt(m[1], 10) / 10} mm`);
    jaka.delete(`${m[1]} m3`);
  }
  if (/navodnjav/.test(bez)) {
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*mm\b/g)) {
      jaka.add(`navodnjavanje ${kanonBroja(m[1])} mm`);
      jaka.delete(`${parseFloat(kanonBroja(m[1])) / 1000} m`);
    }
  }
  // Snaga traktora: konjska snaga u kilovate, zaokruženo
  // (110 KS je 81 kW).
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+ks\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 0.7355)} kw`);
  }
  // Dnevni prirast: grami i decimalni kilogrami isti su podatak.
  if (/prirast/.test(bez)) {
    for (const m of bez.matchAll(/(\d+)\s+grama/g)) {
      jaka.add(`prirast ${parseInt(m[1], 10) / 1000} kg`);
    }
    for (const m of bez.matchAll(/(\d+[.,]\d+)\s+kg\b/g)) {
      jaka.add(`prirast ${kanonBroja(m[1])} kg`);
    }
  }
  // Hektar je 10.000 m2 (25 hektara je 250.000 m2).
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:hektara|ha)\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 10000)} m2`);
    jaka.delete(`${kanonBroja(m[1])} hektar`);
  }
  // Promet: potrošnja l/100 km nije udaljenost od 100 km.
  for (const m of bez.matchAll(/(\d+[.,]\d+)\s*l\/100\s*km/g)) {
    jaka.add(`potrosnja ${kanonBroja(m[1])} l/100km`);
    jaka.delete("100 km");
  }
  for (const m of bez.matchAll(/(\d+[.,]\d+)\s+lit\w*\s+na\s+(?:sto|100)\s+kilometara/g)) {
    jaka.add(`potrosnja ${kanonBroja(m[1])} l/100km`);
    jaka.delete("100 km");
  }
  // Četvrt sata je 15 minuta.
  if (/cetvrt sata/.test(bez)) jaka.add("15 minuta");
  // Nosivost: kilogrami s tisućicama su tone (24.000 kg je 24 t).
  // Goli broj i sidro kg brišu se, tona je kanon, kao kod km2.
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+)\s+kg\b/g)) {
    const kg = parseFloat(kanonBroja(m[1]));
    if (kg >= 1000) {
      jaka.add(`${kg / 1000} t`);
      jaka.delete(kanonBroja(m[1]));
      jaka.delete(`${kanonBroja(m[1])} kg`);
    }
  }
  // Polasci: svakih 12 minuta je pet polazaka u satu.
  if (/autobus|polaz/.test(bez)) {
    for (const m of bez.matchAll(/svakih\s+(\d+)\s+minuta/g)) {
      const n = 60 / parseInt(m[1], 10);
      if (Number.isInteger(n)) {
        jaka.add(`polasci ${n}/h`);
        jaka.delete(`${m[1]} minuta`);
      }
    }
    if (/\bsat/.test(bez)) {
      for (const m of spojeno.matchAll(/(\d+)\s+polazaka/g)) {
        jaka.add(`polasci ${m[1]}/h`);
        jaka.delete(`${m[1]} polazak`);
      }
    }
  }
  // Emisija: g/km i grama CO2 po kilometru isti su podatak.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*g\/km\b/g)) {
    jaka.add(`emisija ${kanonBroja(m[1])} g/km`);
    jaka.delete(`${kanonBroja(m[1])} g`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+grama\s+co2\s+po kilometru/g)) {
    jaka.add(`emisija ${kanonBroja(m[1])} g/km`);
  }
  // Duljina u metrima s tisućicama je kilometar (180.000 metara
  // je 180 km), a decimalni kilometar je metar (0,3 km je 300 m).
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+)\s+metara/g)) {
    const metri = parseFloat(kanonBroja(m[1]));
    jaka.add(`${metri / 1000} km`);
    jaka.delete(kanonBroja(m[1]));
    jaka.delete(`${kanonBroja(m[1])} m`);
  }
  for (const m of bez.matchAll(/(\d+[.,]\d+)\s+km(?![\w/])/g)) {
    jaka.add(`${kanonBroja(m[1])} km`);
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 1000)} m`);
  }
  // Čvor je 1,852 km/h, zaokruženo (18 čvorova je 33 km/h).
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+cvorova/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 1.852)} km/h`);
    jaka.delete(`${kanonBroja(m[1])} cvor`);
  }
  // Milijuni s jedinicom: 3,5 milijuna putnika je 3.500.000
  // putnika. Generičko sidro "3.5 mil" briše se.
  const MILIJUN_JEDINICE: Record<string, string> = {
    putnika: "putnik", nocenja: "nocenje", rijeci: "rijec",
    govornika: "ljudi", ljudi: "ljudi",
  };
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+milijun\w*\s+(putnika|nocenja|rijeci|govornika|ljudi)/g)) {
    const ukupno = Math.round(parseFloat(kanonBroja(m[1])) * 1000000);
    jaka.add(`${ukupno} ${MILIJUN_JEDINICE[m[2]]}`);
    jaka.add(String(ukupno));
    jaka.delete(`${kanonBroja(m[1])} mil`);
    jaka.delete(`${kanonBroja(m[1])} mil ljudi`);
  }
  // Turizam: noćenje i dan zadržavanja, ocjena od 5, sezona.
  for (const m of bez.matchAll(/(\d+[.,]\d+)\s+nocenja/g)) {
    jaka.add(`zadrzavanje ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/zadrzavanje[^0-9]{0,30}(\d+[.,]\d+)\s+dana/g)) {
    jaka.add(`zadrzavanje ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/ocjen\w*[^0-9]{0,30}(\d+[.,]\d+)\s+od\s+5\b/g)) {
    jaka.add(`ocjena ${kanonBroja(m[1])}/5`);
  }
  for (const m of bez.matchAll(/(\d+[.,]\d+)\/5\b/g)) {
    jaka.add(`ocjena ${kanonBroja(m[1])}/5`);
  }
  // Sezona od šest mjeseci nije terapija od šest mjeseci: sezona
  // dobiva vlastito sidro, generičko se briše.
  if (/sezona/.test(bez)) {
    for (const m of spojeno.matchAll(/(\d+)\s+mjesec\w*/g)) {
      jaka.add(`sezona ${m[1]} mjesec`);
      jaka.delete(`${m[1]} mjesec`);
    }
    if (/pola godine/.test(bez)) {
      jaka.add("sezona 6 mjesec");
      jaka.delete("6 mjesec");
    }
  }
  // Lingvistika: trosložna je tri sloga, učestalost na milijun,
  // TTR i omjer tipova, BLEU, vokali kad broj nije susjedan.
  const SLOZNE: Record<string, number> = {
    jednoslozn: 1, dvoslozn: 2, troslozn: 3, cetveroslozn: 4,
    petoslozn: 5, sestoslozn: 6, sedmoslozn: 7, osmoslozn: 8,
  };
  for (const [rijec, n] of Object.entries(SLOZNE)) {
    if (bez.includes(rijec)) jaka.add(`${n} slog`);
  }
  for (const m of bez.matchAll(/(\d+)\s+(?:puta\s+)?na milijun/g)) {
    jaka.add(`ucestalost ${m[1]}/milijun`);
  }
  for (const m of bez.matchAll(/\bttr\b[^0-9]{0,20}(\d+[.,]\d+)/g)) {
    jaka.add(`ttr ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/omjer tipova[^0-9]{0,40}(\d+[.,]\d+)/g)) {
    jaka.add(`ttr ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/\bbleu\b[^0-9]{0,20}(\d+)/g)) {
    jaka.add(`bleu ${m[1]}`);
  }
  for (const m of bez.matchAll(/(\d+)\s+bleu\b/g)) {
    jaka.add(`bleu ${m[1]}`);
  }
  for (const m of bez.matchAll(/(?:samoglasnika|vokala)[^0-9]{0,15}(\d+)/g)) {
    jaka.add(`${m[1]} samoglasnik`);
  }
  // Broj noćenja, putnika, soba kad broj nije susjedan jedinici
  // ("broj noćenja iznosi 2.500.000") i vrste naglaska
  // ("4 vrste naglaska" je četiri naglaska).
  const BROJ_JEDINICE: Record<string, string> = {
    nocenja: "nocenje", putnika: "putnik", soba: "soba",
    kreveta: "lezaj", lezajeva: "lezaj", rijeci: "rijec",
  };
  for (const m of bez.matchAll(/broj (nocenja|putnika|soba|kreveta|lezajeva|rijeci)[^0-9]{0,30}(\d{1,3}(?:\.\d{3})+|\d+)/g)) {
    jaka.add(`${kanonBroja(m[2])} ${BROJ_JEDINICE[m[1]]}`);
  }
  for (const m of spojeno.matchAll(/(\d+) (?:vrste |vrsta )?naglaska/g)) {
    jaka.add(`${m[1]} naglasak`);
  }
  }

  // Čuvar bloka, devetnaesti krug: bez ijedne ključne riječi bloka nijedno sidro bloka ne nastaje.
  if (/mast|vlak|secer|zlicic|ugljikohidrat|glikemij|\bgi\b|kcal|kilokalor|natrij|vode|mohs|magnitud|poroznost|\bpora\b|g\/cm3|\bbara\b|\bbar\b|mpa|bakra|bakar|kubicnih kilometara|magm|milijun\w* godina|primjeraka|gledanost|gledalo|share|prilog|posjetitelja|pretplatnika|emitira|prikazuje|mhz|megaherc|citanost|\bcita\b|pregledan|pregleda|stranica|kubik|godova|sastojin|stabala|drva|lava|lave|prirast|\bkg\b|trajanje/.test(bez)) {
  // Nutricionizam, geologija, mediji, šumarstvo, devetnaesti krug.
  // Postotak u specifičnom kontekstu dobiva vlastito sidro i gubi
  // generičko i sidro tržišnog udjela: 28 posto masti u siru i
  // 28 posto udjela u gledanosti nisu isti podatak.
  const specifican19 = (oznaka: string, uzorak: RegExp) => {
    if (!/posto|%/.test(bez) || !uzorak.test(bez)) return;
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
      jaka.add(`${oznaka} ${kanonBroja(m[1])} posto`);
      jaka.delete(`${kanonBroja(m[1])} posto`);
      jaka.delete(`udio trzista ${kanonBroja(m[1])} posto`);
    }
  };
  specifican19("mast", /mast/);
  specifican19("ugljikohidrati", /ugljikohidrat/);
  specifican19("poroznost", /poroznost|\bpora\b/);
  specifican19("bakar", /bakra|bakar/);
  specifican19("citanost", /citanost|\bcita\b/);
  specifican19("sastojina", /sastojin/);
  // Share je udio u gledanosti, gledanost je udio stanovništva:
  // dva različita postotka istog kanala.
  for (const m of bez.matchAll(/udio u gledanosti[^0-9]{0,25}(\d+(?:[.,]\d+)?)\s*(?:%|posto)/g)) {
    jaka.add(`share ${kanonBroja(m[1])} posto`);
    jaka.delete(`${kanonBroja(m[1])} posto`);
    jaka.delete(`udio trzista ${kanonBroja(m[1])} posto`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|posto)\s+share/g)) {
    jaka.add(`share ${kanonBroja(m[1])} posto`);
    jaka.delete(`${kanonBroja(m[1])} posto`);
  }
  if (!/udio u gledanosti|share/.test(bez)) {
    specifican19("gledanost", /gledanost|gledalo/);
  }
  // Čitanost uz građane nije broj ispitanika.
  if (/citanost|\bcita\b/.test(bez)) {
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|posto)\s+gradana/g)) {
      jaka.delete(`${kanonBroja(m[1])} ispitanik`);
    }
  }
  // Energija hrane: kcal je 4,184 kJ, zaokruženo (250 kcal je
  // 1046 kJ). Kilokalorija riječju isti je podatak kao kcal.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:kcal|kilokalorij\w*)/g)) {
    const v = parseFloat(kanonBroja(m[1]));
    jaka.add(`${kanonBroja(m[1])} kcal`);
    jaka.add(`${Math.round(v * 4.184)} kj`);
  }
  // Vlakna u gramima, s obje strane rečenice. Generički gram se
  // briše, 100 grama proizvoda ostaje zajednički podatak.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:grama|g)\s+vlakana/g)) {
    jaka.add(`vlakna ${kanonBroja(m[1])} g`);
    jaka.delete(`${kanonBroja(m[1])} g`);
  }
  for (const m of bez.matchAll(/vlakna[^0-9]{0,20}(\d+(?:[.,]\d+)?)\s+grama/g)) {
    jaka.add(`vlakna ${kanonBroja(m[1])} g`);
    jaka.delete(`${kanonBroja(m[1])} g`);
  }
  // Šećer: žličica je približno 5 grama (7 žličica je 35 grama).
  for (const m of bez.matchAll(/secer\w*[^0-9]{0,30}(\d+(?:[.,]\d+)?)\s+grama/g)) {
    jaka.add(`secer ${kanonBroja(m[1])} g`);
    jaka.delete(`${kanonBroja(m[1])} g`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:grama|g)\s+secera/g)) {
    jaka.add(`secer ${kanonBroja(m[1])} g`);
    jaka.delete(`${kanonBroja(m[1])} g`);
  }
  for (const m of spojeno.matchAll(/(\d+) zlicic\w* secera/g)) {
    jaka.add(`secer ${parseInt(m[1], 10) * 5} g`);
  }
  // Natrij: miligrami i decimalni grami isti su podatak.
  for (const m of bez.matchAll(/natrij\w*[^0-9]{0,30}(\d+(?:[.,]\d+)?)\s*(mg|grama|g)\b/g)) {
    const v = parseFloat(kanonBroja(m[1]));
    jaka.add(`natrij ${m[2] === "mg" ? v : Math.round(v * 1000)} mg`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(mg|grama|g)\s+natrija/g)) {
    const v = parseFloat(kanonBroja(m[1]));
    jaka.add(`natrij ${m[2] === "mg" ? v : Math.round(v * 1000)} mg`);
  }
  // Decimalni kilogram je gram (0,15 kg riže je 150 grama).
  for (const m of bez.matchAll(/(\d+[.,]\d+)\s*kg\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 1000)} g`);
  }
  // Glikemijski indeks i GI isti su podatak.
  for (const m of bez.matchAll(/glikemijsk\w*\s+indeks\w*[^0-9]{0,25}(\d+)/g)) {
    jaka.add(`gi ${m[1]}`);
  }
  for (const m of bez.matchAll(/\bgi\b[^0-9]{0,25}(\d+)/g)) {
    jaka.add(`gi ${m[1]}`);
  }
  // Unos vode: litre i mililitri isti su podatak.
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:litre|litara|litru)\s+vode/g)) {
    jaka.add(`voda ${kanonBroja(m[1])} l`);
    jaka.delete(`${kanonBroja(m[1])} l`);
  }
  for (const m of bez.matchAll(/vode[^0-9]{0,25}(\d{1,3}(?:\.\d{3})+|\d+)\s*ml\b/g)) {
    const l = parseFloat(kanonBroja(m[1])) / 1000;
    jaka.add(`voda ${l} l`);
    jaka.delete(`${l} l`);
    jaka.delete(kanonBroja(m[1]));
  }
  // Geologija: Mohsova tvrdoća, magnituda, starost u milijunima
  // godina, gustoća g/cm3 je kg po kubičnom metru, bar je 100 kPa
  // i MPa je 1000 kPa, volumen lave u kubičnim kilometrima je
  // milijarde kubičnih metara.
  for (const m of bez.matchAll(/mohs\w*[^0-9]{0,30}(\d+(?:[.,]\d+)?)/g)) {
    jaka.add(`mohs ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+po mohsu/g)) {
    jaka.add(`mohs ${kanonBroja(m[1])}`);
  }
  for (const m of bez.matchAll(/magnitud\w*[^0-9]{0,25}(\d+[.,]\d+)/g)) {
    jaka.add(`magnituda ${kanonBroja(m[1])}`);
    const dijelovi = kanonBroja(m[1]).split(".");
    jaka.delete(`datum ${dijelovi[0]}.${parseInt(dijelovi[1], 10)}`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+milijun\w*\s+godina/g)) {
    const ukupno = Math.round(parseFloat(kanonBroja(m[1])) * 1000000);
    jaka.add(`${ukupno} godina`);
    jaka.add(String(ukupno));
    jaka.delete(`${kanonBroja(m[1])} mil`);
  }
  for (const m of bez.matchAll(/(\d+[.,]\d+)\s*g\/cm3\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 1000)} kg/m3`);
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:bara|bar)\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 100)} kpa`);
  }
  for (const m of tekst.matchAll(/(\d+(?:[.,]\d+)?)\s*MPa\b/g)) {
    jaka.add(`${Math.round(parseFloat(kanonBroja(m[1])) * 1000)} kpa`);
    jaka.delete(`${kanonBroja(m[1])} mpa`);
  }
  if (/lava|lave/.test(bez)) {
    for (const m of bez.matchAll(/(\d+[.,]\d+)\s+kubicnih kilometara/g)) {
      jaka.add(`lava ${Math.round(parseFloat(kanonBroja(m[1])) * 1000000000)} m3`);
    }
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+milijun\w*\s+kubicnih metara/g)) {
      jaka.add(`lava ${Math.round(parseFloat(kanonBroja(m[1])) * 1000000)} m3`);
      jaka.delete(`${kanonBroja(m[1])} mil`);
    }
  }
  // Tisuću dvjesto stupnjeva Celzijevih je 1200 °C: složeni broj
  // riječima raspada se na 1000 i 200, ovdje se zbraja natrag.
  for (const m of bez.matchAll(/(?:tisucu|tisuca) ([a-z]+) stupnjeva celzijevih/g)) {
    const ostatak = BROJEVI_RIJECIMA[m[1]];
    if (ostatak !== undefined && ostatak < 1000) {
      jaka.add(`${1000 + ostatak} c`);
      jaka.delete(`${ostatak} c`);
      jaka.delete(`1000${ostatak}`);
    }
  }
  // Mediji: trajanje priloga u minutama i sekundama, milijuni
  // posjetitelja i pregleda, broj kad broj nije susjedan jedinici,
  // emitiranje puta tjedno, frekvencija u MHz.
  for (const m of bez.matchAll(/trajanje[^0-9]{0,25}(\d+)\s+sekundi/g)) {
    jaka.add(`trajanje ${m[1]} s`);
  }
  const MILIJUN19: Record<string, string> = {
    posjetitelja: "posjetitelj", pretplatnika: "pretplatnik",
  };
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+milijun\w*\s+(posjetitelja|pretplatnika)/g)) {
    const ukupno = Math.round(parseFloat(kanonBroja(m[1])) * 1000000);
    jaka.add(`${ukupno} ${MILIJUN19[m[2]]}`);
    jaka.add(String(ukupno));
    jaka.delete(`${kanonBroja(m[1])} mil`);
  }
  if (/pregledan|pogledan/.test(bez)) {
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+milijun\w*\s+puta/g)) {
      const ukupno = Math.round(parseFloat(kanonBroja(m[1])) * 1000000);
      jaka.add(`${ukupno} pregled`);
      jaka.add(String(ukupno));
      jaka.delete(`${kanonBroja(m[1])} mil`);
    }
  }
  const BROJ19: Record<string, string> = {
    posjetitelja: "posjetitelj", pretplatnika: "pretplatnik",
    pregleda: "pregled", stranica: "stranica", primjeraka: "primjerak",
  };
  for (const m of spojeno.matchAll(/broj (posjetitelja|pretplatnika|pregleda|stranica|primjeraka)[^0-9]{0,30}(\d{1,3}(?:\.\d{3})+|\d+)/g)) {
    jaka.add(`${kanonBroja(m[2])} ${BROJ19[m[1]]}`);
  }
  for (const m of spojeno.matchAll(/(\d+) puta tjedno/g)) {
    jaka.add(`emitiranje ${m[1]}/tjedan`);
  }
  for (const m of spojeno.matchAll(/tjedno[^0-9]{0,25}(\d+) emisija/g)) {
    jaka.add(`emitiranje ${m[1]}/tjedan`);
  }
  for (const m of bez.matchAll(/(\d+[.,]\d+)\s*(?:mhz|megaherc\w*)/g)) {
    jaka.add(`frekvencija ${kanonBroja(m[1])} mhz`);
    const dijelovi = kanonBroja(m[1]).split(".");
    jaka.delete(`datum ${dijelovi[0]}.${parseInt(dijelovi[1], 10)}`);
  }
  // Šumarstvo: kubik drva je m3 drva, prirast m3 po hektaru,
  // stabala po hektaru i po četvornom metru.
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+(?:kubika|m3)\s+drva/g)) {
    jaka.add(`drvo ${kanonBroja(m[1])} m3`);
    jaka.delete(`${kanonBroja(m[1])} m3`);
    jaka.delete(kanonBroja(m[1]));
  }
  for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s*m3\s+po hektaru/g)) {
    jaka.add(`prirast sume ${kanonBroja(m[1])} m3/ha`);
    jaka.delete(`${kanonBroja(m[1])} m3`);
  }
  if (/prirast/.test(bez) && /hektar/.test(bez)) {
    for (const m of bez.matchAll(/(\d+(?:[.,]\d+)?)\s+(?:kubicnih|kubnih)\s+metara/g)) {
      jaka.add(`prirast sume ${kanonBroja(m[1])} m3/ha`);
      jaka.delete(`${kanonBroja(m[1])} m3`);
    }
  }
  for (const m of bez.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)\s+stabala po hektaru/g)) {
    jaka.add(`${parseFloat(kanonBroja(m[1])) / 10000} stablo/m2`);
    jaka.delete(kanonBroja(m[1]));
    jaka.delete(`${kanonBroja(m[1])} stablo`);
  }
  for (const m of bez.matchAll(/po hektaru[^0-9]{0,25}(\d{1,3}(?:\.\d{3})+|\d+)\s+stabala/g)) {
    jaka.add(`${parseFloat(kanonBroja(m[1])) / 10000} stablo/m2`);
    jaka.delete(kanonBroja(m[1]));
    jaka.delete(`${kanonBroja(m[1])} stablo`);
  }
  if (/cetvornom metru|kvadratnom metru/.test(bez)) {
    for (const m of bez.matchAll(/(\d+[.,]\d+)\s+stabala/g)) {
      jaka.add(`${kanonBroja(m[1])} stablo/m2`);
    }
  }
  }
  return { jaka, brojevi };
}

// Sinonimi medicine i statistike nad korijenima. Usko, samo zamjene
// koje parafraza stručnog teksta stvarno radi.
export const DOMENSKI_SINONIMI: Record<string, string> = {
  // medicina
  bolesn: "pacijent", pacijent: "pacijent", oboljel: "pacijent",
  oboljen: "bolest", bolest: "bolest", poremecaj: "bolest",
  medikament: "lijek", lijek: "lijek", terapij: "lijecen", lijecen: "lijecen",
  simptom: "znak", znak: "znak",
  povisen: "visok", snizen: "nizak", reduciran: "nizak",
  ucestalost: "prevalenc", prevalenc: "prevalenc", pojavnost: "prevalenc",
  smrtnost: "mortalitet", mortalitet: "mortalitet",
  dijagnoz: "dijagnoz", utvrdjivan: "dijagnoz",
  pregled: "pregled", pretrag: "pregled",
  // statistika
  prosjek: "srednj", prosjecn: "srednj", srednj: "srednj", aritmetick: "srednj",
  uzorak: "uzorak", uzork: "uzorak",
  ispitanik: "sudionik", sudionik: "sudionik",
  povezanost: "korelacij", korelacij: "korelacij", suodnos: "korelacij",
  znacajn: "signifikant", signifikant: "signifikant",
  odstupanj: "devijacij", devijacij: "devijacij",
  rasprs: "varijanc", varijanc: "varijanc",
  predvidjanj: "predikcij", predikcij: "predikcij",
  vjerojatnost: "vjerojatn", sans: "vjerojatn",
  razlik: "razlik", odstup: "razlik",
  porast: "povecanj", povecanj: "povecanj", rast: "povecanj",
  pad: "smanjenj", smanjenj: "smanjenj", opadan: "smanjenj",
  // ekonomija
  inflacij: "inflacij", cijen: "cijen", poskupj: "cijen",
  proracun: "proracun", manjak: "deficit", deficit: "deficit",
  kamatn: "kamat", kamat: "kamat",
  nezaposlen: "nezaposlen", zaposlen: "zaposlen",
  plak: "plac", plac: "plac", zarad: "plac",
  izvoz: "izvoz", izvezen: "izvoz", uvoz: "uvoz", uvezen: "uvoz",
  dug: "dug", zaduz: "dug",
  kredit: "kredit", zajam: "kredit", rata: "rata", otplat: "rata",
  mirovin: "mirovin", umirovljenik: "mirovin",
  gospodr: "gospodarstv", gospodarstv: "gospodarstv",
  turizam: "turizam", turistick: "turizam",
  stanovnik: "stanovnik", populacij: "stanovnik",
  // tehnika
  elektr: "elektran", elektran: "elektran", postroj: "elektran",
  fotonaponsk: "solarn", solarn: "solarn",
  motor: "motor", pogon: "motor",
  bater: "akumulator", akumulator: "akumulator",
  brz: "brzin", brzin: "brzin",
  snazn: "snag", snag: "snag",
  potros: "potrosnj", potrosnj: "potrosnj",
  visok: "visin", visin: "visin",
  kapk: "kapacitet", kapacitet: "kapacitet",
  frekvencij: "frekvencij", napon: "napon",
  kabel: "kabel", svjetlovod: "kabel",
  zgrad: "zgrad", kat: "kat",
  kvadratn: "kvadrat", cetvorn: "kvadrat", kvadrat: "kvadrat",
  spremnik: "spremnik", lopatik: "lopatic", lopatic: "lopatic",
  turbin: "turbin", vjetroturbin: "turbin", vjetrenjac: "turbin",
  goriv: "goriv", vlak: "vlak", pruz: "prug", tras: "prug",
  vozil: "vozil", automobil: "vozil",
  grij: "grijanj", grijanj: "grijanj", zagrij: "grijanj",
  proizvod: "proizvodnj", proizvodnj: "proizvodnj",
  // povijest
  vladr: "vladar", kral: "vladar",
  ustank: "ustanak", pobun: "ustanak",
  sporazum: "ugovor", ugovor: "ugovor",
  stanovn: "stanovnik",
  proglas: "proglas", utemel: "osniv", osniv: "osniv", osn: "osniv",
  propast: "propast", unij: "unij",
  zeljeznik: "zeljeznic", prug: "zeljeznic",
  bitk: "bitk", rat: "rat", sukob: "rat",
  granic: "granic", drzav: "drzav",
  // psihologija
  anksiozn: "tjeskob", tjeskob: "tjeskob",
  depres: "depresij", depresivn: "depresij",
  pamk: "pamcen", zapamt: "pamcen",
  pazn: "koncentracij", koncentracij: "koncentracij",
  motivacij: "motivacij", motivirn: "motivacij",
  samopostov: "samopostov",
  fob: "strah", strah: "strah",
  terap: "terapij", osobn: "osobnost",
  san: "spav", spav: "spav",
  adolescent: "mlad", mlad: "mlad",
  brucos: "student",
  ucink: "postignuc", uspjeh: "postignuc",
  // pedagogija
  odjel: "razred", razred: "razred",
  kurikulum: "kurikulum", zadk: "zadac",
  poucav: "nastav", nastav: "nastav",
  vrtik: "vrtic", odgojitel: "odgojitelj",
  djevojcik: "djevojcica", djeck: "djecak",
  skol: "skol", predmet: "predmet",
  // sociologija
  kucn: "kucanstv", domacin: "kucanstv", kucanstav: "kucanstv",
  domacinstav: "kucanstv",
  samack: "samac", samk: "samac",
  rastav: "razvod", iseljav: "migracij",
  povjer: "povjerenj", vjer: "povjerenj",
  urban: "grad", ruraln: "sel",
  anketirn: "anket", ispitiv: "anket",
  ziv: "ziv", stan: "ziv",
  // politologija
  koalicij: "koalicij", savez: "koalicij",
  zastupnik: "mandat", zastupn: "mandat",
  birk: "birac", glask: "birac",
  izlazn: "izlaznost", izasl: "izlaznost",
  podrsk: "podrska", rejting: "podrska",
  vladajuk: "vlad", preskok: "presl",
  pobijed: "pobjed", predsjedn: "predsjednik",
  // marketing
  dos: "doseg", dosegl: "doseg",
  brend: "brend", mark: "brend",
  trzisn: "trzist", trzist: "trzist",
  pratitel: "pratitelj", sljedbenik: "pratitelj",
  kupac: "kupac", potrosk: "kupac",
  kupn: "kupnj", kup: "kupnj",
  mobiln: "mobitel", mobit: "mobitel",
  oglasav: "oglas", popust: "popust", sniz: "popust",
  pogledn: "pregled",
  lajkov: "lajk", svid: "lajk",
  vid: "video", videozapis: "video",
  otvar: "otvaranj", otvor: "otvaranj",
  uspored: "usporedb", provjerav: "usporedb",
  redizajn: "dizajn", dizajn: "dizajn",
  // pravo
  glob: "kazn", odstet: "odstet", naknad: "odstet",
  ostecenik: "zrtv", pritvor: "zatvor", istrazn: "zatvor",
  osumnjicenik: "optuzenik", pocinitel: "optuzenik",
  zastar: "zastar", zastarij: "zastar",
  dostav: "dostav", primitk: "dostav",
  radnik: "radnik", zaposlen: "radnik",
  // građevina i arhitektura
  etaz: "kat", med: "granic", granik: "granic",
  park: "parcel", cestik: "parcel",
  fasad: "fasad", procel: "fasad",
  stubist: "stubist", stepenik: "stubist", gazist: "stubist",
  balkon: "balkon", teras: "balkon",
  objekt: "zgrad", kuc: "zgrad",
  nagib: "nagib", nagnut: "nagib",
  gradilist: "lokacij", lokacij: "lokacij",
  debel: "debljin", debljin: "debljin",
  orijentirn: "orijentacij", okrenut: "orijentacij",
  stropn: "strop",
  jug: "jug", juzn: "jug",
  // biologija, kemija, fizika, informatika, šesnaesti krug
  protein: "protein", bjelancevin: "protein",
  puls: "puls", otkuk: "puls",
  vijek: "ziv", zivotn: "ziv",
  zabiljezen: "popis", popis: "popis",
  dugack: "dug",
  osob: "covjek", covjek: "covjek",
  vrelist: "vrelist", vrij: "vrelist",
  topljiv: "topljiv", otap: "topljiv",
  tez: "mas", mas: "mas",
  upotrijebljen: "uzet", uzet: "uzet",
  tren: "trenj", trenj: "trenj",
  cip: "procesor", procesor: "procesor",
  prijenos: "prijenos", prenos: "prijenos",
  odgovr: "odgovor", odgovor: "odgovor",
  lozink: "lozink", zapork: "lozink",
  posluzitel: "posluzitel", server: "posluzitel",
  tros: "potrosnj",
  gib: "brzin",
  // geografija, kineziologija, umjetnost, matematika, sedamnaesti krug
  povrsin: "povrsin", prostir: "povrsin", pokriv: "povrsin",
  gustok: "naseljen", st: "stanovnik",
  godis: "godin", mm: "l",
  vo2max: "kisik", hrmax: "srcan", "1rm": "ponavl",
  indeks: "bmi", intenz: "trening",
  udi: "postotk", masn: "mast",
  pogotk: "gol", postig: "postignuc",
  kilokalor: "kcal",
  slik: "platn", platn: "platn", dimenz: "mjer",
  retk: "mjer", stupk: "mjer",
  orkestr: "orkestar", sonet: "pjesm",
  polustepen: "poluton", interval: "udaljen",
  megapiks: "mp", fotograf: "fotoaparat",
  tra: "traj", udark: "bpm", trocetvrtin: "mjer",
  diferenci: "razlik", kardinaln: "elemenat",
  vrijed: "iznos", jednak: "iznos",
  derivacij: "nagib", tangent: "nagib",
  log10: "logaritam", polukrug: "kut",
  protjek: "protok", kubicn: "m3", sekund: "s",
  priblizn: "iznos", stupnjev: "radij", "π": "radij",
  // agronomija, promet, turizam, lingvistika, osamnaesti krug
  uber: "prinos", sjetven: "sjetv", sij: "sjetv",
  organ: "humus", tvar: "humus", tlu: "tlo", tla: "tlo",
  ks: "kw", mlijecn: "mlijek", grl: "krav",
  ber: "zetv", pripravk: "sredstv", prsk: "korist",
  prevest: "nosiv", polaz: "polazk",
  ispust: "emis", co2: "dioksid", aut: "vozil",
  voz: "brzin", vozn: "put",
  raspolaz: "ima", krevet: "lezaj",
  popunjen: "zauzet", smjestajn: "hotel",
  ost: "zadrzav", don: "prihod", nijemac: "njem",
  kupalisn: "kupnj",
  pojavnik: "rij", abeced: "pism", troslozn: "slog",
  naglasn: "naglask", pojavl: "cest",
  rab: "obuhvak", vokal: "samoglasnik", padezn: "padez",
  govor: "govornik", donos: "dod",
  km: "m", h: "s", ha: "kilometr", ton: "g",
  cvor: "brzin",
  // nutricionizam, geologija, mediji, šumarstvo, devetnaesti krug
  dnevn: "dan", unes: "unos", popit: "unos", natr: "natrij",
  miligram: "g", vlak: "vlakn", ugljikohidrat: "ugljikohidr",
  gi: "glikemij", vrijedn: "iznos",
  miner: "mineral", mohsov: "mohs", vapnen: "vapnenk",
  slo: "sloj", deb: "debljin", por: "porozn", lezisn: "lezist",
  izbacen: "izbak",
  tisk: "naklad", gled: "gledn", shar: "gledn", port: "portal",
  mjesecn: "mjesec", prikaz: "emitir", megaherk: "mhz",
  cit: "citn", pregledn: "pregled",
  posjecen: "sjek", kubik: "m3", god: "godin",
  hrastovin: "hrast", sklop: "naseljen", plov: "brzin",
  minut: "s", temperatur: "grijanj",
  // Jedinice kao korijeni: kratica i riječ isti korijen.
  gram: "g", mg: "g", mililitr: "l", ml: "l", litr: "l",
  gigabajt: "mb", megabajt: "mb", gb: "mb",
  herk: "hz", nanometr: "nm", mikrometr: "um", "µm": "um",
  kilodz: "kj", elektronvolt: "ev", oma: "ohm", "ω": "ohm",
  kelvin: "k", celzij: "c", nul: "0",
  km2: "kilometr", hektar: "kilometr", mil: "kilometr", m2: "kilometr",
  metar: "m", cm: "m", inc: "cm", tock: "dpi", tiskarsk: "tisk",
  kg: "g", kilogram: "g",
};

function korijeniInterno(tekst: string): string[] {
  const spremljeno = PREDMEMORIJA_KORIJENA.get(tekst);
  if (spremljeno) return spremljeno;
  const korijeni = korijeniTeksta(rijeciInterno(tekst).join(" "))
    .map((k) => (Object.hasOwn(DOMENSKI_SINONIMI, k) ? DOMENSKI_SINONIMI[k] : k));
  if (PREDMEMORIJA_KORIJENA.size >= GRANICA_PREDMEMORIJE) PREDMEMORIJA_KORIJENA.clear();
  PREDMEMORIJA_KORIJENA.set(tekst, korijeni);
  return korijeni;
}

export function domenskiKorijeni(tekst: string): string[] {
  return [...korijeniInterno(tekst)];
}

// Skup korijena i bigrami po tekstu, osamnaesti krug: isti tekst
// uspoređuje se s mnogo kandidata, pa se skupovi ne grade iznova.
function skupoviInterno(tekst: string): { skup: Set<string>; bigrami: Set<string> } {
  const spremljeno = PREDMEMORIJA_SKUPOVA.get(tekst);
  if (spremljeno) return spremljeno;
  const korijeni = korijeniInterno(tekst);
  const rezultat = { skup: new Set(korijeni), bigrami: bigrami(korijeni) };
  if (PREDMEMORIJA_SKUPOVA.size >= GRANICA_PREDMEMORIJE) PREDMEMORIJA_SKUPOVA.clear();
  PREDMEMORIJA_SKUPOVA.set(tekst, rezultat);
  return rezultat;
}

function dice(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let zajedno = 0;
  for (const x of a) if (b.has(x)) zajedno++;
  return (2 * zajedno) / (a.size + b.size);
}

function bigrami(korijeni: string[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + 1 < korijeni.length; i++) {
    out.add(korijeni[i] + " " + korijeni[i + 1]);
  }
  return out;
}

export interface DomenskaOcjena {
  postotak: number;
  sadrzaj: number;
  sidraOcjena: number;
  zajednickaSidra: string[];
  napomena: string;
}

// Ista formula kao pravnaSlicnost: 75 posto sadržaj, 25 posto sidra.
export function domenskaSlicnost(a: string, b: string): DomenskaOcjena {
  const ka = skupoviInterno(a);
  const kb = skupoviInterno(b);
  const sadrzaj = 0.65 * dice(ka.skup, kb.skup) +
    0.35 * dice(ka.bigrami, kb.bigrami);

  const sa = sidraInterno(a);
  const sb = sidraInterno(b);
  const zajednicka = [...sa.jaka].filter((x) => sb.jaka.has(x)).sort();
  let sidraOcjena = dice(sa.jaka, sb.jaka);
  if (sa.jaka.size === 0 && sb.jaka.size === 0) {
    sidraOcjena = 0.5 * dice(sa.brojevi, sb.brojevi);
  }
  const imaSidra = sa.jaka.size + sb.jaka.size + sa.brojevi.size + sb.brojevi.size > 0;
  const ukupno = imaSidra ? 0.75 * sadrzaj + 0.25 * sidraOcjena : sadrzaj;
  return {
    postotak: Math.round(ukupno * 1000) / 10,
    sadrzaj: Math.round(sadrzaj * 1000) / 10,
    sidraOcjena: Math.round(sidraOcjena * 1000) / 10,
    zajednickaSidra: zajednicka,
    napomena: "Sličnost stručnog teksta nije plagijat. Nastavnik odlučuje.",
  };
}
