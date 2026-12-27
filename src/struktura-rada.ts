// Struktura rada i redoslijed tvrdnji, prototip izvan produkcije.
//
// Rad se pretvara u kostur: naslovi i redoslijed odjeljaka, omjeri
// duljina odjeljaka, mjesta citata, slika i tablica te slijed tvrdnji
// po odlomcima. Dva kostura usporedjuju se kao nizovi. To hvata
// prepisivanje uz preformuliranje i prijevod: recenice su nove, ali
// kostur, primjeri, brojevi, imena i citati ostaju istim redom.
//
// Sidra su jezicno neovisna: brojevi, godine, vlastita imena i citati
// autor godina. Oznake tvrdnji prepoznaju hrvatske i engleske
// diskursne oznake, a naslovi se svode na kanonske znacke s malim
// hrvatsko engleskim rjecnikom akademskih pojmova.
//
// Standardni dijelovi i zadani predlozak kolegija iskljucuju se prije
// bodovanja i iskljucenje je vidljivo u izvjestaju. Uz kohortu istog
// kolegija elementi koji se pojavljuju u mnogim radovima (obvezna
// literatura, zajednicki naslovi) gube tezinu ili izlaze iz racuna.
//
// Visoka razina trazi najmanje dva neovisna jaka signala, od toga
// najmanje jedan sidreni (tvrdnje ili citati i prilozi): naslovi i
// omjeri zajedno mogu doci od istog zadanog predloska, pa sami daju
// najvise srednju razinu. Jedan jak
// signal daje srednju razinu, to jest poziv na provjeru. Nema ocjene
// krivnje i nema AI postotka. Nastavnik odlucuje, student vidi isti
// izvjestaj.
//
// Kostur ne sadrzi tekst rada: samo naslove, vrste, omjere, polozaje
// i hashirane znacke, citate i sidra. Otisak strukture uklanja i
// naslove, za spremanje u indeks samo s metapodacima.

import { createHash } from "node:crypto";

export type VrstaOdjeljka =
  | "uvod" | "teorija" | "metoda" | "rezultati" | "rasprava"
  | "zakljucak" | "literatura" | "sazetak" | "prilog"
  | "standardni" | "ostalo";

export type VrstaTvrdnje =
  | "definicija" | "tvrdnja" | "dokaz" | "primjer" | "protuargument"
  | "uzrok" | "posljedica" | "usporedba" | "ogranicenje" | "preporuka"
  | "metoda" | "zakljucak" | "ostalo";

export interface OdjeljakKostura {
  naslov: string; // prazno u otisku za indeks
  razina: number;
  vrsta: VrstaOdjeljka;
  standardni: boolean;
  rijeci: number;
  udio: number; // udio tijela rada, bez literature i standardnih dijelova
  pocetakUdio: number; // gdje odjeljak pocinje u tijelu, 0 do 1
  odlomci: number;
  citati: string[]; // hashirani identifikatori autor godina, redom
  brojCitata: number; // svi citati, ukljucujuci brojcane
  slike: number[]; // relativni polozaji u tijelu, 0 do 1
  tablice: number[];
  tvrdnje: VrstaTvrdnje[]; // po odlomku
  sidra: string[][]; // hashirana sidra po odlomku
  znacke: string[]; // hashirane kanonske znacke naslova
}

export interface KosturRada {
  odjeljci: OdjeljakKostura[];
  ukupnoRijeci: number; // tijelo, bez literature i standardnih dijelova
  odlomciUkupno: number;
  citatiNiz: string[];
  slike: number[];
  tablice: number[];
  tvrdnjeNiz: VrstaTvrdnje[];
  sidraPoOdlomku: string[][];
  iskljuceniStandardni: string[];
}

export type NazivSignala = "naslovi" | "omjeri" | "citati-prilozi" | "tvrdnje";

export interface SignalStrukture {
  naziv: NazivSignala;
  dostupan: boolean;
  ocjena: number; // 0 do 1, slicnost kostura po ovom signalu
  jak: boolean;
  razlog: string;
  dokazi: string[];
}

export interface IzvjestajStrukture {
  razina: "niska" | "srednja" | "visoka";
  ukupnaOcjena: number; // 0 do 1, ponderirana slicnost kostura
  jakiSignali: NazivSignala[];
  signali: SignalStrukture[];
  iskljuceno: string[];
  dovoljnoStrukture: boolean;
  kosturA: { naslov: string; vrsta: VrstaOdjeljka; udio: number }[];
  kosturB: { naslov: string; vrsta: VrstaOdjeljka; udio: number }[];
  napomena: string;
  granice: string[];
}

export interface OpcijeStrukture {
  // Naslovi zadanog predloska kolegija, iskljucuju se iz signala naslova.
  predlozakNaslovi?: string[];
  // Kosturi kohorte istog kolegija za ucestalost: obvezna literatura i
  // zajednicki naslovi gube tezinu, vrlo cesti elementi izlaze iz racuna.
  kohorta?: KosturRada[];
}

export const GRANICE_STRUKTURE = [
  "slican kostur nije dokaz prepisivanja, disciplina i mentor mogu zadati istu strukturu svima",
  "bez kohorte istog kolegija obvezna literatura i standardni naslovi mogu izgledati kao zajednicki izbor",
  "student koji promijeni redoslijed, primjere, brojeve i citate brise vecinu signala strukture",
  "oznake tvrdnji su pravila nad diskursnim oznakama, ne razumijevanje argumenta",
  "prijevod se hvata preko sidara i malog rjecnika naslova, ne preko znacenja recenica",
  "pragovi se kalibriraju na pravim radovima istog kolegija u tihom pilotu, ne na oglednom skupu",
] as const;

// --- pomocne funkcije ---

const fold = (s: string): string =>
  s.toLowerCase()
    .replace(/č|ć/g, "c").replace(/ž/g, "z").replace(/š/g, "s")
    .replace(/đ/g, "d").replace(/dž/g, "dz")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9%]+/g, " ").trim();

const hash = (s: string): string =>
  createHash("sha256").update(s).digest("hex").slice(0, 12);

const brojRijeci = (s: string): number =>
  s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

const zaokruzi = (x: number): number => Math.round(x * 1000) / 1000;

// Mali rjecnik akademskih pojmova: engleski naslov svodi se na istu
// kanonsku znacku kao hrvatski. Namjerno malen i provjerljiv.
const PRIJEVOD_NASLOVA: Record<string, string> = {
  introduction: "uvod", background: "pozadina", overview: "pregled",
  review: "pregled", literature: "literatura", theory: "teorija",
  theoretical: "teorijski", framework: "okvir", methods: "metode",
  method: "metoda", methodology: "metodologija", results: "rezultati",
  findings: "nalazi", discussion: "rasprava", conclusion: "zakljucak",
  conclusions: "zakljucak", summary: "sazetak", abstract: "sazetak",
  limitations: "ogranicenja", limitation: "ogranicenje",
  recommendations: "preporuke", recommendation: "preporuka",
  analysis: "analiza", impact: "utjecaj", effect: "utjecaj",
  effects: "utjecaj", influence: "utjecaj", role: "uloga",
  relationship: "odnos", relation: "odnos", factors: "cimbenici",
  factor: "cimbenik", challenges: "izazovi", challenge: "izazov",
  future: "buducnost", development: "razvoj", learning: "ucenje",
  education: "obrazovanje", students: "studenti", student: "student",
  teachers: "nastavnici", teacher: "nastavnik", school: "skola",
  schools: "skole", university: "sveuciliste", research: "istrazivanje",
  study: "istrazivanje", studies: "istrazivanja", data: "podaci",
  model: "model", models: "modeli", system: "sustav", systems: "sustavi",
  quality: "kvaliteta", digital: "digitalni", technology: "tehnologija",
  technologies: "tehnologije", assessment: "ocjenjivanje",
  feedback: "povratna", health: "zdravlje", policy: "politika",
  history: "povijest", economy: "ekonomija", economic: "ekonomski",
  environment: "okolis", climate: "klima", change: "promjena",
  changes: "promjene", social: "drustveni", media: "mediji",
  language: "jezik", children: "djeca", use: "koristenje",
  using: "koristenje", survey: "anketa", sample: "uzorak",
  participants: "ispitanici", questionnaire: "upitnik",
  interview: "intervju", interviews: "intervjui", case: "slucaj",
  examples: "primjeri", example: "primjer", definition: "definicija",
  concept: "pojam", approach: "pristup", process: "proces",
  management: "upravljanje", marketing: "marketing", law: "pravo",
  legal: "pravni", culture: "kultura", art: "umjetnost",
  sport: "sport", tourism: "turizam", agriculture: "poljoprivreda",
  energy: "energija", water: "voda", food: "hrana", work: "rad",
  employment: "zaposljavanje", family: "obitelj", youth: "mladi",
  online: "mrezni", artificial: "umjetna", intelligence: "inteligencija",
  ethics: "etika", ethical: "eticki", plagiarism: "plagijat",
  writing: "pisanje", academic: "akademski", higher: "visoko",
  public: "javni", local: "lokalni", regional: "regionalni",
  national: "nacionalni", european: "europski", croatia: "hrvatska",
  croatian: "hrvatski", tools: "alati", tool: "alat",
  pupils: "ucenici", pupil: "ucenik", reading: "citateljske",
  habits: "navike", habit: "navika", fatigue: "umor",
  costs: "troskovi", cost: "trosak", equipment: "oprema",
  rural: "ruralni", libraries: "knjiznice", library: "knjiznica",
  youth: "mladi", coastal: "obalni", cities: "gradovi",
  city: "grad", irrigation: "navodnjavanje", transport: "promet",
  networks: "mreze", network: "mreza", renovation: "obnova",
  consumer: "potrosaci", protection: "zastita", space: "prostor",
  islands: "otoci", island: "otok", supply: "opskrba",
  productivity: "produktivnost", museum: "muzej", museums: "muzeji",
  visits: "posjecenost", evening: "vecernje", centres: "sredista",
  centers: "sredista", centre: "srediste", center: "srediste",
  traffic: "promet", jams: "guzve", dry: "susni", years: "godine",
  year: "godina", home: "kuce", teams: "timova", team: "tim",
  canteens: "menzama", summer: "ljeti", signs: "natpisi",
  buildings: "zgrada", building: "zgrada", retired: "umirovljenika",
  pensioners: "umirovljenika", seasonality: "sezonalnost",
};

const STOP_ZNACKE = new Set([
  "i", "u", "na", "za", "od", "do", "s", "sa", "o", "a", "te", "je",
  "the", "of", "and", "in", "on", "for", "to", "an", "with", "as",
  "by", "between", "medu", "izmedu", "prema", "kroz", "kod", "pri",
]);

// Lagano skracivanje nastavaka: studenti, studentima i studenata daju
// istu znacku. Konzervativno, korijen mora ostati najmanje 4 znaka.
function korijen(rijec: string): string {
  let r = (Object.hasOwn(PRIJEVOD_NASLOVA, rijec) ? PRIJEVOD_NASLOVA[rijec] : rijec);
  for (const nastavak of ["ovima", "evima", "ama", "ima", "oga", "ome", "og", "oj", "om", "em", "ih", "im", "a", "e", "i", "o", "u"]) {
    if (r.length - nastavak.length >= 4 && r.endsWith(nastavak)) {
      r = r.slice(0, -nastavak.length);
      break;
    }
  }
  return r;
}

export function znackeNaslova(naslov: string): string[] {
  const znacke = fold(naslov.replace(/^\d+(\.\d+)*\.?\s+/, ""))
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_ZNACKE.has(w) && !/^\d+$/.test(w))
    .map((w) => hash("z:" + korijen(w)));
  return [...new Set(znacke)];
}

// --- vrste odjeljaka ---

const STANDARDNI_NASLOVI = new Set([
  "zahvala", "zahvale", "izjava", "izjava o samostalnosti",
  "izjava o akademskoj cestitosti", "izjava o autorstvu",
  "izjava o izvornosti", "sadrzaj", "table of contents",
  "popis slika", "popis tablica", "popis grafikona", "popis kratica",
  "popis oznaka", "popis priloga", "zivotopis", "curriculum vitae",
  "acknowledgements", "acknowledgments",
]);

function vrstaOdjeljka(naslov: string): VrstaOdjeljka {
  const n = fold(naslov.replace(/^\d+(\.\d+)*\.?\s+/, ""));
  if (STANDARDNI_NASLOVI.has(n)) return "standardni";
  if (/^(literatura|bibliografija|popis literature|popis izvora|izvori|references|reference list|koristena literatura|popis koristene literature|literatura i izvori)$/.test(n)) return "literatura";
  if (/^(sazetak|summary|abstract)$/.test(n)) return "sazetak";
  if (/^(prilozi|prilog|appendix|appendices)$/.test(n)) return "prilog";
  if (/^(uvod|introduction|uvodna razmatranja)$/.test(n)) return "uvod";
  if (/^(zakljucak|zakljucna razmatranja|conclusion|conclusions|zakljucak i preporuke)$/.test(n)) return "zakljucak";
  if (/^(metodologija|metode|metoda|metode istrazivanja|metodologija istrazivanja|methods|methodology|opis istrazivanja|materijali i metode|materials and methods)$/.test(n)) return "metoda";
  if (/^(rezultati|nalazi|results|findings|rezultati istrazivanja|prikaz rezultata)$/.test(n)) return "rezultati";
  if (/^(rasprava|discussion|rasprava i zakljucak)$/.test(n)) return "rasprava";
  if (/^(teorijski okvir|teorijska podloga|pregled literature|theoretical framework|literature review|teorijski dio)$/.test(n)) return "teorija";
  return "ostalo";
}

// Standardna vrsta odjeljka ne nosi signal naslova: svaki rad ima uvod.
const STANDARDNE_VRSTE = new Set<VrstaOdjeljka>([
  "uvod", "teorija", "metoda", "rezultati", "rasprava", "zakljucak",
  "literatura", "sazetak", "prilog", "standardni",
]);

// --- oznake tvrdnji ---

const OZNAKE_TVRDNJI: [VrstaTvrdnje, RegExp][] = [
  ["protuargument", /\b(međutim|medutim|s druge strane|nasuprot|kritičari|kriticari|prigovor|however|on the other hand|in contrast|critics argue|nevertheless)\b/i],
  ["ogranicenje", /\b(ograničenje|ogranicenje|ograničenja|ogranicenja|nedostatak ovog|slabost istraživanja|limitation|limitations|shortcoming)\b/i],
  ["preporuka", /\b(preporučuje se|preporucuje se|preporuka|trebalo bi|nužno je|nuzno je|recommend|recommendation|should be introduced|it is recommended)\b/i],
  ["primjer", /\b(na primjer|primjerice|primjer toga|primjer za|for example|for instance|such as the case)\b/i],
  ["dokaz", /\b(podaci pokazuju|rezultati pokazuju|istraživanje je pokazalo|istrazivanje je pokazalo|nalazi pokazuju|dokazi upućuju|dokazi upucuju|data show|results show|findings show|evidence suggests|study found|istraživanja pokazuju)\b/i],
  ["definicija", /\b(definira se|pod pojmom|pojam označava|pojam oznacava|is defined as|refers to|definition of)\b/i],
  ["usporedba", /\b(u usporedbi|za razliku od|u odnosu na|compared with|compared to|in comparison|whereas)\b/i],
  ["posljedica", /\b(posljedica|posljedice|dovodi do|rezultira|kao rezultat|consequence|leads to|results in|as a result)\b/i],
  ["uzrok", /\b(zbog toga što|zbog toga sto|uzrok|razlog tome|because|due to|caused by|the reason)\b/i],
  ["zakljucak", /\b(zaključno|zakljucno|može se zaključiti|moze se zakljuciti|in conclusion|to conclude|overall,)\b/i],
  ["metoda", /\b(anketni upitnik|uzorak čini|uzorak cini|ispitanici su|provedeno je istraživanje|provedeno je istrazivanje|sample consisted|participants were|questionnaire was|interviews were conducted)\b/i],
];

function vrstaTvrdnje(odlomak: string): VrstaTvrdnje {
  for (const [vrsta, re] of OZNAKE_TVRDNJI) {
    if (re.test(odlomak)) return vrsta;
  }
  return "tvrdnja";
}

// --- citati i sidra ---

const PREZIME = "[A-ZČĆŽŠĐ][\\p{L}'-]+";

function citatiUtekstu(tekst: string): { ids: string[]; broj: number } {
  const ids: string[] = [];
  let broj = 0;
  for (const m of tekst.matchAll(/\(([^()]{2,120})\)/g)) {
    for (const dio of m[1].split(";")) {
      const ag = dio.match(new RegExp(`^\\s*(${PREZIME})(?:\\s+i\\s+(?:${PREZIME}|sur\\.))?(?:\\s+et al\\.)?\\s*,\\s*((?:19|20)\\d{2})`, "u"));
      if (ag) { ids.push(hash(`c:${fold(ag[1])}:${ag[2]}`)); broj++; }
    }
  }
  const narativni = new RegExp(`(${PREZIME})(?:\\s+i\\s+(?:${PREZIME}|sur\\.))?\\s*\\(((?:19|20)\\d{2})`, "gu");
  for (const m of tekst.matchAll(narativni)) {
    ids.push(hash(`c:${fold(m[1])}:${m[2]}`));
    broj++;
  }
  // Brojcani citati broje se za polozaj, ali se ne usporedjuju medju
  // radovima: [3] u dva rada nije isti izvor.
  for (const m of tekst.matchAll(/\[(\d{1,3}(?:\s*[-,]\s*\d{1,3})*)\]/g)) {
    broj += m[1].split(",").length;
  }
  return { ids, broj };
}

function sidraOdlomka(odlomak: string): string[] {
  const sidra = new Set<string>();
  // Brojevi i postoci, decimalni zarez svodi se na tocku.
  for (const m of odlomak.matchAll(/\b\d+(?:[.,]\d+)?\s*%?/g)) {
    const broj = m[0].replace(/\s+/g, "").replace(",", ".");
    if (/^(19|20)\d{2}$/.test(broj)) continue; // godina citata nije sidro tvrdnje
    sidra.add(hash("n:" + broj));
  }
  // Vlastita imena usred recenice: velika pocetna slova iza malog slova,
  // zareza ili zagrade. Pocetak recenice se preskace.
  for (const m of odlomak.matchAll(/(?<=[a-zčćžšđ,(\s])\b([A-ZČĆŽŠĐ][\p{L}'-]{2,})\b/gu)) {
    const ime = fold(m[1]);
    if (["slika", "tablica", "grafikon", "figure", "table"].includes(ime)) continue;
    sidra.add(hash("i:" + korijen(ime)));
  }
  // Citati namjerno nisu sidra tvrdnji: signal tvrdnji i signal
  // citata moraju biti neovisni za visoku razinu.
  return [...sidra].slice(0, 24);
}

// --- izvlacenje kostura ---

interface SirovOdjeljak {
  naslov: string;
  razina: number;
  retci: string[];
}

function jeNaslov(retak: string): { naslov: string; razina: number } | null {
  const r = retak.trim();
  if (!r || r.length > 110) return null;
  const md = r.match(/^(#{1,6})\s+(.+)$/);
  if (md) return { naslov: md[2].trim(), razina: md[1].length };
  // Sadrzaj s tockicama i brojem stranice nije naslov.
  if (/\.{3,}\s*\d*\s*$/.test(r)) return null;
  const vrsta = vrstaOdjeljka(r);
  if (vrsta !== "ostalo" && brojRijeci(r) <= 6) return { naslov: r, razina: 1 };
  const numerirani = r.match(/^(\d+(?:\.\d+)*)\.?\s+(\p{Lu}.*)$/u);
  if (numerirani && brojRijeci(r) <= 10 && !/[.!?]$/.test(r)) {
    return { naslov: r, razina: numerirani[1].split(".").length };
  }
  // Naslov velikim slovima, kratak, bez zavrsne interpunkcije.
  if (r.length >= 4 && brojRijeci(r) >= 2 && brojRijeci(r) <= 8 &&
      r === r.toUpperCase() && /\p{L}/u.test(r) && !/[.!?:]$/.test(r)) {
    return { naslov: r, razina: 1 };
  }
  return null;
}

export function izvuciKostur(tekst: string): KosturRada {
  const retci = tekst.split(/\r?\n/);
  const sirovi: SirovOdjeljak[] = [];
  let trenutni: SirovOdjeljak = { naslov: "", razina: 0, retci: [] };
  sirovi.push(trenutni);
  for (const retak of retci) {
    const naslov = jeNaslov(retak);
    if (naslov) {
      trenutni = { naslov: naslov.naslov, razina: naslov.razina, retci: [] };
      sirovi.push(trenutni);
    } else {
      trenutni.retci.push(retak);
    }
  }
  // Naslov rada: prvi naslov prve razine, a ostali su dublji.
  const sNaslovom = sirovi.filter((s) => s.naslov);
  if (sNaslovom.length >= 2 && sNaslovom[0].razina === 1 &&
      sNaslovom.slice(1).every((s) => s.razina >= 2) &&
      vrstaOdjeljka(sNaslovom[0].naslov) === "ostalo") {
    const naslovRada = sNaslovom[0];
    naslovRada.retci = [];
    naslovRada.naslov = "";
    naslovRada.razina = 0;
  }

  // Prvi prolaz: rijeci po odjeljku, da se znaju omjeri i polozaji.
  const podaci = sirovi.map((s) => {
    const tijelo = s.retci.join("\n");
    const vrsta = s.naslov ? vrstaOdjeljka(s.naslov) : "ostalo";
    return { s, tijelo, vrsta, rijeci: brojRijeci(tijelo) };
  }).filter((p) => p.s.naslov || p.rijeci > 0);

  const jeTijelo = (vrsta: VrstaOdjeljka) =>
    vrsta !== "literatura" && vrsta !== "standardni";
  const ukupnoRijeci = podaci
    .filter((p) => jeTijelo(p.vrsta))
    .reduce((z, p) => z + p.rijeci, 0);

  const odjeljci: OdjeljakKostura[] = [];
  const iskljuceniStandardni: string[] = [];
  let rijeciDoSada = 0;

  for (const p of podaci) {
    const standardni = !jeTijelo(p.vrsta);
    if (standardni && p.s.naslov) iskljuceniStandardni.push(p.s.naslov);
    const pocetakUdio = ukupnoRijeci ? rijeciDoSada / ukupnoRijeci : 0;

    const odlomciTekst = standardni ? [] : p.tijelo
      .split(/\n\s*\n/)
      .map((o) => o.replace(/\s+/g, " ").trim())
      .filter((o) => brojRijeci(o) >= 4 &&
        !/^(slika|tablica|grafikon|figure|table|chart)\s*\d+/i.test(o));

    const citati: string[] = [];
    let brojCitata = 0;
    const tvrdnje: VrstaTvrdnje[] = [];
    const sidra: string[][] = [];
    for (const odlomak of odlomciTekst) {
      const c = citatiUtekstu(odlomak);
      citati.push(...c.ids);
      brojCitata += c.broj;
      tvrdnje.push(vrstaTvrdnje(odlomak));
      sidra.push(sidraOdlomka(odlomak));
    }

    // Slike i tablice: natpisi, markdown slika i markdown tablica.
    const slike: number[] = [];
    const tablice: number[] = [];
    if (!standardni) {
      let rijeciUOdjeljku = 0;
      for (const retak of p.s.retci) {
        const polozaj = ukupnoRijeci
          ? (rijeciDoSada + rijeciUOdjeljku) / ukupnoRijeci : 0;
        const r = retak.trim();
        if (/^(slika|figure|grafikon|chart|dijagram)\s*\d+/i.test(r) || /^!\[/.test(r)) {
          slike.push(zaokruzi(Math.min(polozaj, 1)));
        }
        if (/^(tablica|table)\s*\d+/i.test(r) || /^\|?[\s:|-]+\|[\s:|-]+$/.test(r)) {
          tablice.push(zaokruzi(Math.min(polozaj, 1)));
        }
        rijeciUOdjeljku += brojRijeci(retak);
      }
    }

    odjeljci.push({
      naslov: p.s.naslov,
      razina: p.s.razina,
      vrsta: p.vrsta,
      standardni,
      rijeci: p.rijeci,
      udio: ukupnoRijeci && jeTijelo(p.vrsta) ? zaokruzi(p.rijeci / ukupnoRijeci) : 0,
      pocetakUdio: zaokruzi(pocetakUdio),
      odlomci: odlomciTekst.length,
      citati,
      brojCitata,
      slike,
      tablice,
      tvrdnje,
      sidra,
      znacke: p.s.naslov ? znackeNaslova(p.s.naslov) : [],
    });
    if (jeTijelo(p.vrsta)) rijeciDoSada += p.rijeci;
  }

  const tijeloOdjeljci = odjeljci.filter((o) => !o.standardni);
  return {
    odjeljci,
    ukupnoRijeci,
    odlomciUkupno: tijeloOdjeljci.reduce((z, o) => z + o.odlomci, 0),
    // Jedinstven redoslijed prvog pojavljivanja: ponovljen obvezni
    // citat ne smije napuhati signal citata.
    citatiNiz: [...new Set(tijeloOdjeljci.flatMap((o) => o.citati))],
    slike: tijeloOdjeljci.flatMap((o) => o.slike),
    tablice: tijeloOdjeljci.flatMap((o) => o.tablice),
    tvrdnjeNiz: tijeloOdjeljci.flatMap((o) => o.tvrdnje),
    sidraPoOdlomku: tijeloOdjeljci.flatMap((o) => o.sidra),
    iskljuceniStandardni,
  };
}

// Otisak za indeks: bez naslova, samo metapodaci i hashirane znacke.
// Teksta rada u kosturu nema ni prije ovoga.
export function otisakStrukture(kostur: KosturRada): KosturRada {
  return {
    ...kostur,
    odjeljci: kostur.odjeljci.map((o) => ({ ...o, naslov: "" })),
    iskljuceniStandardni: [],
  };
}

// --- tezine iz kohorte ---

interface Tezine {
  tezina: (id: string) => number; // 0.15 do 1, rijetko nosi vise
  cest: (id: string) => boolean; // u mnogim radovima kohorte
  velicina: number;
}

function tezineIzKohorte(kohorta: KosturRada[] | undefined): Tezine {
  if (!kohorta || kohorta.length < 5) {
    return { tezina: () => 1, cest: () => false, velicina: kohorta?.length ?? 0 };
  }
  const df = new Map<string, number>();
  for (const k of kohorta) {
    const elementi = new Set<string>([
      ...k.odjeljci.flatMap((o) => o.znacke),
      ...k.citatiNiz,
      ...k.sidraPoOdlomku.flat(),
    ]);
    for (const e of elementi) df.set(e, (df.get(e) ?? 0) + 1);
  }
  const n = kohorta.length;
  const pragCestog = Math.max(3, Math.ceil(n * 0.4));
  return {
    velicina: n,
    cest: (id) => (df.get(id) ?? 0) >= pragCestog,
    tezina: (id) => {
      const d = df.get(id) ?? 0;
      if (!d) return 1;
      return Math.max(0.15, Math.min(1,
        Math.log((n + 1) / (d + 1)) / Math.log(n + 1) * 1.6));
    },
  };
}

// --- usporedba nizova ---

// Poravnanje dvaju nizova: svaki par moze se upariti uz ocjenu
// slicnosti, preskakanje ne kosta, ali se normalizira velicinom niza.
function poravnaj<T>(
  a: T[], b: T[], slicnost: (x: T, y: T) => number, prag: number,
): { zbroj: number; parovi: [number, number, number][] } {
  const n = a.length, m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const s = slicnost(a[i - 1], b[j - 1]);
      dp[i][j] = Math.max(
        dp[i - 1][j], dp[i][j - 1],
        s >= prag ? dp[i - 1][j - 1] + s : 0,
      );
    }
  }
  const parovi: [number, number, number][] = [];
  let i = n, j = m;
  while (i > 0 && j > 0) {
    const s = slicnost(a[i - 1], b[j - 1]);
    if (s >= prag && Math.abs(dp[i][j] - (dp[i - 1][j - 1] + s)) < 1e-9) {
      parovi.push([i - 1, j - 1, s]);
      i--; j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
    else j--;
  }
  return { zbroj: dp[n][m], parovi: parovi.reverse() };
}

function ponderiraniJaccard(a: string[], b: string[], t: Tezine): number {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let presjek = 0, unija = 0;
  for (const x of new Set([...A, ...B])) {
    unija += t.tezina(x);
    if (A.has(x) && B.has(x)) presjek += t.tezina(x);
  }
  if (!unija) return 0;
  // Zajednicke znacke koje ima cijela kohorta nose manje i kad se
  // potpuno podudaraju, inace bi zajednicki predlozak izgledao rijetko.
  const zajednicke = [...A].filter((x) => B.has(x));
  const prosjecnaTezina = zajednicke.length
    ? zajednicke.reduce((z, x) => z + t.tezina(x), 0) / zajednicke.length : 0;
  return (presjek / unija) * (0.35 + 0.65 * prosjecnaTezina);
}

// Najdulji zajednicki podniz citata, ponderiran rijetkoscu.
function lcsPonderiran(a: string[], b: string[], t: Tezine): { zbroj: number; upareno: number } {
  const n = a.length, m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  const broj: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + t.tezina(a[i - 1]);
        broj[i][j] = broj[i - 1][j - 1] + 1;
      } else if (dp[i - 1][j] >= dp[i][j - 1]) {
        dp[i][j] = dp[i - 1][j]; broj[i][j] = broj[i - 1][j];
      } else {
        dp[i][j] = dp[i][j - 1]; broj[i][j] = broj[i][j - 1];
      }
    }
  }
  return { zbroj: dp[n][m], upareno: broj[n][m] };
}

// --- signali ---

function signalNaslova(
  a: KosturRada, b: KosturRada, t: Tezine, predlozak: Set<string>,
  iskljuceno: string[],
): SignalStrukture {
  const odaberi = (k: KosturRada) => k.odjeljci.filter((o) => {
    if (o.standardni || STANDARDNE_VRSTE.has(o.vrsta) || !o.znacke.length) return false;
    const kljuc = o.znacke.slice().sort().join(",");
    if (predlozak.has(kljuc)) {
      iskljuceno.push(`naslov predloska: ${o.naslov || o.vrsta}`);
      return false;
    }
    return true;
  });
  const A = odaberi(a), B = odaberi(b);
  if (Math.min(A.length, B.length) < 2) {
    return {
      naziv: "naslovi", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo nestandardnih naslova za usporedbu, standardni naslovi se ne boduju.",
      dokazi: [],
    };
  }
  const { zbroj, parovi } = poravnaj(A, B,
    (x, y) => ponderiraniJaccard(x.znacke, y.znacke, t), 0.3);
  const sirova = (2 * zbroj) / (A.length + B.length);
  // Dva uparena naslova slabiji su dokaz od pet uparenih.
  const ocjena = sirova * Math.min(1, parovi.length / 3);
  const jak = sirova >= 0.5 && parovi.length >= 3;
  return {
    naziv: "naslovi", dostupan: true, ocjena: zaokruzi(ocjena), jak,
    razlog: `Upareno ${parovi.length} od ${A.length} i ${B.length} nestandardnih naslova istim redoslijedom.`,
    dokazi: parovi.map(([i, j, s]) =>
      `${A[i].naslov || "odjeljak " + (i + 1)} ~ ${B[j].naslov || "odjeljak " + (j + 1)} (${Math.round(s * 100)} posto znacki)`),
  };
}

function signalOmjera(a: KosturRada, b: KosturRada): SignalStrukture {
  const A = a.odjeljci.filter((o) => !o.standardni);
  const B = b.odjeljci.filter((o) => !o.standardni);
  if (Math.min(A.length, B.length) < 3) {
    return {
      naziv: "omjeri", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo odjeljaka za omjere duljina.",
      dokazi: [],
    };
  }
  const n = Math.max(A.length, B.length);
  let razlika = 0, najveca = 0;
  for (let i = 0; i < n; i++) {
    const d = Math.abs((A[i]?.udio ?? 0) - (B[i]?.udio ?? 0));
    razlika += d;
    najveca = Math.max(najveca, d);
  }
  const sirova = Math.max(0, 1 - razlika / 2);
  // Slicni omjeri uobicajeni su kod istog zadatka, pa ocjena raste
  // tek iznad 75 posto podudaranja profila.
  const ocjena = Math.max(0, (sirova - 0.75) / 0.25);
  // Omjeri sami nikad ne nose visoku razinu: isti zadatak daje slicne
  // omjere postenim radovima. Jak je tek gotovo istovjetan profil.
  // Ravnomjeran profil (svi odjeljci podjednako dugi) cest je i kod
  // postenih radova, pa jak trazi i prepoznatljiv, neravnomjeran profil.
  const raspon = (niz: OdjeljakKostura[]) =>
    Math.max(...niz.map((o) => o.udio)) - Math.min(...niz.map((o) => o.udio));
  const jak = sirova >= 0.97 && najveca <= 0.03 &&
    Math.min(A.length, B.length) >= 4 && raspon(A) >= 0.1 && raspon(B) >= 0.1;
  return {
    naziv: "omjeri", dostupan: true, ocjena: zaokruzi(ocjena), jak,
    razlog: `Profil udjela odjeljaka podudara se ${Math.round(sirova * 100)} posto, najveca razlika udjela je ${Math.round(najveca * 100)} postotnih bodova.`,
    dokazi: A.map((o, i) =>
      `${o.naslov || o.vrsta}: ${Math.round(o.udio * 100)} posto prema ${Math.round((B[i]?.udio ?? 0) * 100)} posto`),
  };
}

function signalCitataIPriloga(
  a: KosturRada, b: KosturRada, t: Tezine, iskljuceno: string[],
): SignalStrukture {
  const dokazi: string[] = [];
  const ocjene: number[] = [];
  let jakCitati = false, jakPrilozi = false;

  // Citati: cesti u kohorti (obvezna literatura) izlaze iz racuna.
  const filtriraj = (niz: string[]) => niz.filter((id) => {
    if (t.cest(id)) {
      iskljuceno.push("citat cest u kohorti, vjerojatno obvezna literatura");
      return false;
    }
    return true;
  });
  const A = filtriraj(a.citatiNiz), B = filtriraj(b.citatiNiz);
  if (Math.min(A.length, B.length) >= 3) {
    const { zbroj, upareno } = lcsPonderiran(A, B, t);
    const tezinaA = A.reduce((z, id) => z + t.tezina(id), 0);
    const tezinaB = B.reduce((z, id) => z + t.tezina(id), 0);
    const ocjena = tezinaA + tezinaB ? (2 * zbroj) / (tezinaA + tezinaB) : 0;
    ocjene.push(ocjena * Math.min(1, upareno / 5));
    jakCitati = ocjena >= 0.65 && upareno >= 5;
    dokazi.push(`Citati istim redoslijedom: ${upareno} od ${A.length} i ${B.length}, ponderirano rijetkoscu ${Math.round(ocjena * 100)} posto.`);
  }

  // Slike i tablice: broj i relativni polozaji.
  const priloziA = [...a.slike.map((p) => ({ p, vrsta: "slika" })),
    ...a.tablice.map((p) => ({ p, vrsta: "tablica" }))].sort((x, y) => x.p - y.p);
  const priloziB = [...b.slike.map((p) => ({ p, vrsta: "slika" })),
    ...b.tablice.map((p) => ({ p, vrsta: "tablica" }))].sort((x, y) => x.p - y.p);
  if (Math.min(priloziA.length, priloziB.length) >= 2) {
    const { parovi } = poravnaj(priloziA, priloziB, (x, y) => {
      if (x.vrsta !== y.vrsta) return 0;
      const d = Math.abs(x.p - y.p);
      return d <= 0.1 ? 1 - d * 5 : 0;
    }, 0.4);
    const ocjena = (2 * parovi.reduce((z, [, , s]) => z + s, 0)) /
      (priloziA.length + priloziB.length);
    ocjene.push(ocjena * Math.min(1, parovi.length / 4));
    jakPrilozi = ocjena >= 0.75 && parovi.length >= 3;
    dokazi.push(`Slike i tablice na slicnim mjestima: ${parovi.length} od ${priloziA.length} i ${priloziB.length}.`);
  }

  if (!ocjene.length) {
    return {
      naziv: "citati-prilozi", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo citata, slika ili tablica za ovaj signal.",
      dokazi,
    };
  }
  const ocjena = Math.max(...ocjene);
  return {
    naziv: "citati-prilozi", dostupan: true, ocjena: zaokruzi(ocjena),
    jak: jakCitati || jakPrilozi,
    razlog: jakCitati
      ? "Isti citati pojavljuju se istim redoslijedom, uz tezinu rijetkosti."
      : jakPrilozi
        ? "Slike i tablice stoje na gotovo istim mjestima u radu."
        : "Citati i prilozi ne prate isti redoslijed ni mjesta u jakoj mjeri.",
    dokazi,
  };
}

function signalTvrdnji(a: KosturRada, b: KosturRada, t: Tezine): SignalStrukture {
  const A = a.tvrdnjeNiz.map((vrsta, i) => ({ vrsta, sidra: a.sidraPoOdlomku[i] ?? [] }));
  const B = b.tvrdnjeNiz.map((vrsta, i) => ({ vrsta, sidra: b.sidraPoOdlomku[i] ?? [] }));
  if (Math.min(A.length, B.length) < 4) {
    return {
      naziv: "tvrdnje", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo odlomaka za slijed tvrdnji.",
      dokazi: [],
    };
  }
  const { zbroj, parovi } = poravnaj(A, B, (x, y) => {
    const sidra = ponderiraniJaccard(x.sidra, y.sidra, t);
    const vrsta = x.vrsta === y.vrsta && x.vrsta !== "tvrdnja" ? 1
      : x.vrsta === y.vrsta ? 0.4 : 0;
    return 0.75 * sidra + 0.25 * vrsta;
  }, 0.3);
  const ocjena = zbroj / Math.max(A.length, B.length);
  const saSidrima = parovi.filter(([i, j]) =>
    ponderiraniJaccard(A[i].sidra, B[j].sidra, t) >= 0.25).length;
  const jak = ocjena >= 0.4 && saSidrima >= 4;
  return {
    naziv: "tvrdnje", dostupan: true, ocjena: zaokruzi(ocjena), jak,
    razlog: `Slijed tvrdnji poravnan je na ${parovi.length} odlomaka, od toga ${saSidrima} sa zajednickim sidrima (brojevi i imena).`,
    dokazi: parovi.slice(0, 12).map(([i, j, s]) =>
      `odlomak ${i + 1} (${A[i].vrsta}) ~ odlomak ${j + 1} (${B[j].vrsta}), podudaranje ${Math.round(s * 100)} posto`),
  };
}

// --- glavna usporedba ---

export function usporediKosture(
  a: KosturRada, b: KosturRada, opcije: OpcijeStrukture = {},
): IzvjestajStrukture {
  const t = tezineIzKohorte(opcije.kohorta);
  const predlozak = new Set((opcije.predlozakNaslovi ?? [])
    .map((n) => znackeNaslova(n).slice().sort().join(",")));
  const iskljuceno: string[] = [
    ...a.iskljuceniStandardni.map((n) => `standardni dio: ${n}`),
    ...b.iskljuceniStandardni.map((n) => `standardni dio: ${n}`),
  ];

  const signali = [
    signalNaslova(a, b, t, predlozak, iskljuceno),
    signalOmjera(a, b),
    signalCitataIPriloga(a, b, t, iskljuceno),
    signalTvrdnji(a, b, t),
  ];
  const tezineSignala: Record<NazivSignala, number> = {
    naslovi: 0.3, tvrdnje: 0.3, "citati-prilozi": 0.25, omjeri: 0.15,
  };
  const dostupni = signali.filter((s) => s.dostupan);
  const zbrojTezina = dostupni.reduce((z, s) => z + tezineSignala[s.naziv], 0);
  const ukupna = zbrojTezina
    ? dostupni.reduce((z, s) => z + s.ocjena * tezineSignala[s.naziv], 0) / zbrojTezina
    : 0;
  const jaki = signali.filter((s) => s.jak).map((s) => s.naziv);
  const dovoljno = Math.min(a.odlomciUkupno, b.odlomciUkupno) >= 4 &&
    Math.min(
      a.odjeljci.filter((o) => !o.standardni).length,
      b.odjeljci.filter((o) => !o.standardni).length) >= 2;

  const imaSidreni = jaki.includes("tvrdnje") || jaki.includes("citati-prilozi");
  let razina: IzvjestajStrukture["razina"] = "niska";
  if (dovoljno && jaki.length >= 2 && imaSidreni && ukupna >= 0.5) razina = "visoka";
  else if (dovoljno && (jaki.length >= 1 || ukupna >= 0.45)) razina = "srednja";

  const sazetak = (k: KosturRada) => k.odjeljci
    .filter((o) => !o.standardni)
    .map((o) => ({ naslov: o.naslov || "(bez naslova)", vrsta: o.vrsta, udio: o.udio }));

  return {
    razina,
    ukupnaOcjena: zaokruzi(ukupna),
    jakiSignali: jaki,
    signali,
    iskljuceno: [...new Set(iskljuceno)],
    dovoljnoStrukture: dovoljno,
    kosturA: sazetak(a),
    kosturB: sazetak(b),
    napomena: !dovoljno
      ? "Premalo strukture za zakljucak iz kostura. Niska razina ovdje znaci da signal nije dostupan, ne da je rad izvoran."
      : razina === "visoka"
        ? "Kosturi se podudaraju u najmanje dva neovisna signala. To je razlog za provjeru s drugim slojevima i razgovor sa studentom, ne ocjena krivnje."
        : razina === "srednja"
          ? "Jedan signal strukture odskace. Provjerite ga uz citate, otiske i trag nastanka prije bilo kakvog zakljucka."
          : "Kosturi se ne podudaraju iznad standardne strukture discipline i zadatka.",
    granice: [...GRANICE_STRUKTURE],
  };
}

export function usporediStrukturu(
  tekstA: string, tekstB: string, opcije: OpcijeStrukture = {},
): IzvjestajStrukture {
  return usporediKosture(izvuciKostur(tekstA), izvuciKostur(tekstB), opcije);
}

// Usporedba jednog rada s kohortom: ucestalost se racuna iz kohorte,
// izvjestaji se vracaju od najslicnijeg kostura prema najmanje slicnom.
export function usporediSKohortom(
  rad: KosturRada,
  kohorta: { id: string; kostur: KosturRada }[],
  opcije: Omit<OpcijeStrukture, "kohorta"> & { iskljuciId?: string } = {},
): { id: string; izvjestaj: IzvjestajStrukture }[] {
  const ostali = kohorta.filter((k) => k.id !== opcije.iskljuciId);
  const kosturi = ostali.map((k) => k.kostur);
  return ostali
    .map((k) => ({
      id: k.id,
      izvjestaj: usporediKosture(rad, k.kostur, { ...opcije, kohorta: kosturi }),
    }))
    .sort((x, y) => y.izvjestaj.ukupnaOcjena - x.izvjestaj.ukupnaOcjena);
}

// Kratak tekstualni izvjestaj, isti za nastavnika i studenta.
export function tekstIzvjestajaStrukture(izvjestaj: IzvjestajStrukture): string {
  const retci = [
    `Razina slicnosti kostura: ${izvjestaj.razina} (ukupno ${Math.round(izvjestaj.ukupnaOcjena * 100)} posto). Slicnost kostura nije ocjena krivnje.`,
    izvjestaj.napomena,
    "Kostur prvog rada: " + izvjestaj.kosturA
      .map((o) => `${o.naslov} (${Math.round(o.udio * 100)} posto)`).join(", "),
    "Kostur drugog rada: " + izvjestaj.kosturB
      .map((o) => `${o.naslov} (${Math.round(o.udio * 100)} posto)`).join(", "),
  ];
  for (const s of izvjestaj.signali) {
    retci.push(`${s.naziv}: ${s.dostupan ? Math.round(s.ocjena * 100) + " posto" : "nije dostupan"}${s.jak ? ", jak signal" : ""}. ${s.razlog}`);
    for (const d of s.dokazi.slice(0, 6)) retci.push(`  ${d}`);
  }
  if (izvjestaj.iskljuceno.length) {
    retci.push("Iskljuceno prije bodovanja: " + izvjestaj.iskljuceno.join("; "));
  }
  return retci.join("\n");
}
