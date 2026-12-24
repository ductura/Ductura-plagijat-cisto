// Prevedeni plagijat, početni signal, izvan produkcije.
//
// Hrvatski rad prevodi se riječ po riječ malim rječnikom u engleske tokene,
// pa se otisci prevedenog teksta uspoređuju s engleskim izvorom.
//
// Granice pristupa, važno:
// - Rječnik ne hvata sintaksu ni idiome. Red riječi ostaje hrvatski, a
//   engleski red riječi, članovi (the, a, an) i glagolska vremena lome
//   podudaranja. Povratno "se", padeži i prijedlozi često nemaju
//   jednoznačan engleski parnjak.
// - Višeznačne riječi imaju samo jedan prijevod u rječniku, pa dio
//   prevedenih odlomaka promaši i kad je izvor stvarno prepisan.
// - Pravi prijevod traži strojno prevođenje, a to otvara pravna pitanja
//   (gdje tekst putuje, tko ga obrađuje, pravna osnova i rok čuvanja,
//   GDPR i ugovor s fakultetom) i troškovna pitanja (cijena po radu,
//   obujam, ovisnost o vanjskom pružatelju). Ovdje toga nema.
// - Ovo je samo početni signal za nastavnika, ne dokaz i ne ocjena.
//   Sličnost nije plagijat. Nastavnik odlučuje.

import {
  fingerprints,
  ngramHashes,
  normalizeWords,
  type Fingerprint,
  type Match,
  type Report,
} from "./plagijat.ts";

/**
 * Mali hrvatsko-engleski rječnik akademskih i čestih riječi.
 * Ključ je hrvatska riječ, uključujući česte padežne i glagolske oblike,
 * vrijednost je jedan engleski token, da prijevod ostane riječ po riječ
 * i da položaji riječi u prevedenom tekstu odgovaraju hrvatskom izvorniku.
 */
export const HR_EN_DICTIONARY: Readonly<Record<string, string>> = {
  // Funkcijske i česte riječi
  i: "and", ili: "or", ali: "but", jer: "because", da: "that",
  je: "is", su: "are", bio: "was", bila: "was", bili: "were",
  biti: "be", nije: "not", nisu: "not", ne: "not", nema: "no",
  može: "can", mogu: "can", mogao: "could", treba: "should",
  trebaju: "should", mora: "must", moraju: "must",
  u: "in", na: "on", od: "of", za: "for", s: "with", sa: "with",
  o: "about", po: "by", prema: "according", kroz: "through",
  između: "between", nakon: "after", prije: "before", tijekom: "during",
  bez: "without", zbog: "due", kod: "at", do: "to", iz: "from",
  ovaj: "this", ova: "this", ovo: "this", ovog: "this", ovoga: "this",
  ovoj: "this", ovom: "this", ovi: "these", ove: "these", ovih: "these",
  taj: "that", ta: "that", to: "that", tog: "that", toga: "that",
  koji: "which", koja: "which", koje: "which", kojeg: "which",
  kojoj: "which", kojima: "which", što: "what", kako: "how",
  kada: "when", gdje: "where", zašto: "why", tko: "who",
  više: "more", manje: "less", vrlo: "very", također: "also",
  međutim: "however", stoga: "therefore", primjerice: "example",
  odnosno: "respectively", često: "often", uvijek: "always",
  nikad: "never", već: "already", još: "still", samo: "only",
  čak: "even", gotovo: "almost", uglavnom: "mainly",
  posebno: "especially", osobito: "especially", dalje: "further",
  zatim: "then", potom: "then", prvo: "first", drugo: "second",
  konačno: "finally", ukratko: "briefly", zapravo: "actually",
  svaki: "each", svaka: "each", svako: "each", svi: "all",
  sve: "all", neki: "some", neka: "some", neke: "some",
  drugi: "other", druga: "other", drugog: "other", iste: "same",
  isti: "same", ista: "same", takav: "such", takva: "such",
  mnogi: "many", mnoge: "many", nekoliko: "several",
  jedan: "one", jedna: "one", jedno: "one", dva: "two", tri: "three",
  novi: "new", nova: "new", novo: "new", veliki: "large",
  velika: "large", mali: "small", mala: "small", važan: "important",
  važna: "important", važno: "important", glavni: "main",
  glavna: "main", opći: "general", opća: "general",

  // Akademski pojmovi
  istraživanje: "research", istraživanja: "research",
  istraživanju: "research", istraživač: "researcher",
  istraživači: "researchers", studija: "study", studije: "studies",
  studiju: "study", analiza: "analysis", analize: "analysis",
  analizu: "analysis", rezultat: "result", rezultati: "results",
  rezultata: "results", rezultatima: "results", podatak: "data",
  podaci: "data", podataka: "data", podacima: "data",
  metoda: "method", metode: "methods", metodom: "method",
  metodologija: "methodology", pristup: "approach", pristupa: "approach",
  teorija: "theory", teorije: "theory", teoriju: "theory",
  hipoteza: "hypothesis", hipoteze: "hypothesis",
  zaključak: "conclusion", zaključka: "conclusion",
  zaključci: "conclusions", uvod: "introduction", uvoda: "introduction",
  rasprava: "discussion", rasprave: "discussion",
  pregled: "review", pregleda: "review", literatura: "literature",
  literature: "literature", izvor: "source", izvori: "sources",
  izvora: "sources", autor: "author", autori: "authors",
  autora: "authors", autorstvo: "authorship", autorstva: "authorship",
  rad: "paper", rada: "paper", radovi: "papers", radova: "papers",
  radu: "paper", članak: "article", članka: "article",
  članci: "articles", tekst: "text", teksta: "text", tekstu: "text",
  sadržaj: "content", sadržaja: "content", tema: "topic",
  teme: "topic", pitanje: "question", pitanja: "questions",
  problem: "problem", problema: "problem", problemi: "problems",
  cilj: "goal", cilja: "goal", ciljevi: "goals", svrha: "purpose",
  svrhe: "purpose", primjer: "example", primjera: "example",
  primjeri: "examples", dokaz: "evidence", dokaza: "evidence",
  dokazi: "evidence", tvrdnja: "claim", tvrdnje: "claim",
  argument: "argument", argumenti: "arguments",
  definicija: "definition", definicije: "definition",
  pojam: "concept", pojma: "concept", pojmovi: "concepts",
  model: "model", modela: "model", sustav: "system",
  sustava: "system", sustavu: "system", proces: "process",
  procesa: "process", razvoj: "development", razvoja: "development",
  promjena: "change", promjene: "changes", promjenu: "change",
  utjecaj: "impact", utjecaja: "impact", učinak: "effect",
  učinka: "effect", učinci: "effects", odnos: "relationship",
  odnosa: "relationship", odnosi: "relationships",
  razlika: "difference", razlike: "differences",
  sličnost: "similarity", sličnosti: "similarity",
  kvaliteta: "quality", kvalitete: "quality",
  vrijednost: "value", vrijednosti: "value",
  razina: "level", razine: "level", razini: "level",
  skupina: "group", skupine: "group", skupini: "group",
  uzorak: "sample", uzorka: "sample", ispitanik: "participant",
  ispitanici: "participants", ispitanika: "participants",
  anketa: "survey", ankete: "survey", intervju: "interview",
  intervjua: "interview", opažanje: "observation",
  mjerenje: "measurement", mjerenja: "measurements",
  postotak: "percent", postotka: "percent", broj: "number",
  broja: "number", prosjek: "average", prosjeka: "average",
  tablica: "table", tablice: "table", slika: "figure",
  slike: "figure", poglavlje: "chapter", poglavlja: "chapter",
  odlomak: "paragraph", odlomka: "paragraph",
  rečenica: "sentence", rečenice: "sentence",
  riječ: "word", riječi: "words", verzija: "version",
  verzije: "versions", komentar: "comment",
  komentari: "comments", komentare: "comments", komentara: "comments",
  detektor: "detector", detektora: "detector", integritet: "integrity",
  integriteta: "integrity", jezik: "language",
  jezika: "language", prijevod: "translation", prijevoda: "translation",
  plagijat: "plagiarism", plagijata: "plagiarism",
  citat: "citation", citata: "citation", citiranje: "citation",
  referenca: "reference", reference: "references",
  bibliografija: "bibliography", sažetak: "abstract",
  sažetka: "abstract", ključne: "key", ključna: "key",

  // Obrazovanje i ustanove
  student: "student", studenti: "students", studenata: "students",
  studentima: "students", studentica: "student",
  nastavnik: "teacher", nastavnici: "teachers",
  nastavnika: "teachers", profesor: "professor",
  profesori: "professors", profesora: "professors",
  fakultet: "faculty", fakulteta: "faculty", fakultetu: "faculty",
  fakulteti: "faculties", sveučilište: "university",
  sveučilišta: "university", sveučilištu: "university",
  škola: "school", škole: "school", obrazovanje: "education",
  obrazovanja: "education", obrazovanju: "education",
  nastava: "teaching", nastave: "teaching",
  nastavi: "teaching", učenje: "learning", učenja: "learning",
  poučavanje: "teaching", kolegij: "course", kolegija: "course",
  kolegiji: "courses", predmet: "subject", predmeta: "subject",
  ispit: "exam", ispita: "exam", ocjena: "grade", ocjene: "grade",
  ocjenjivanje: "assessment", ocjenjivanja: "assessment",
  ocjenjivanju: "assessment",
  provjera: "check", provjere: "check", pravilo: "rule",
  pravila: "rules", pravilima: "rules", zakon: "law",
  zakona: "law", propis: "regulation", propisi: "regulations",
  politika: "policy", politike: "policy", ustanova: "institution",
  ustanove: "institution", ustanovi: "institution",
  znanost: "science", znanosti: "science", znanstveni: "scientific",
  znanstvena: "scientific", znanstveno: "scientific",
  akademski: "academic", akademska: "academic",
  akademsko: "academic", seminarski: "seminar",
  seminarskog: "seminar", seminarskih: "seminar",
  studentski: "student", studentskog: "student",
  studentska: "student", visokom: "higher",
  diplomski: "graduate", završni: "final", doktorski: "doctoral",
  studij: "studies", program: "program",
  programa: "program", projekt: "project", projekta: "project",
  projekti: "projects", tehnologija: "technology",
  tehnologije: "technology", alat: "tool", alata: "tool",
  alati: "tools", alate: "tools", umjetna: "artificial",
  umjetne: "artificial", umjetnu: "artificial", inteligencija: "intelligence",
  inteligencije: "intelligence", računalo: "computer",
  računala: "computer", softver: "software", podatkovna: "data",
  baza: "database", baze: "database", internet: "internet",
  mreža: "network", mreže: "network", sigurnost: "security",
  sigurnosti: "security", privatnost: "privacy",
  privatnosti: "privacy", pristupnost: "accessibility",

  // Društvo, vrijeme i opći pojmovi
  čovjek: "person", ljudi: "people", društvo: "society",
  društva: "society", zajednica: "community", zajednice: "community",
  država: "state", države: "state", vlada: "government",
  vlade: "government", ministarstvo: "ministry",
  ministarstva: "ministry", tržište: "market", tržišta: "market",
  cijena: "price", cijene: "price", trošak: "cost",
  troškovi: "costs", troškova: "costs", novac: "money",
  vrijeme: "time", vremena: "time", godina: "year",
  godine: "year", godini: "year",  mjesec: "month", mjeseca: "month", tjedan: "week",
  dan: "day", dana: "days", povijest: "history", povijesti: "history",
  budućnost: "future", budućnosti: "future", sadašnjost: "present",
  područje: "field", područja: "field", području: "field",
  okolina: "environment", okoline: "environment",
  zdravlje: "health", zdravlja: "health", život: "life",
  života: "life", radnik: "worker", posao: "work", posla: "work",
  tvrtka: "company", tvrtke: "company", organizacija: "organization",
  organizacije: "organization", upravljanje: "management",
  upravljanja: "management", odluka: "decision", odluke: "decision",
  izazov: "challenge", izazovi: "challenges", prilika: "opportunity",
  prilike: "opportunities", potreba: "need", potrebe: "needs",
  mogućnost: "possibility", mogućnosti: "possibilities",
  način: "way", načina: "way", načini: "ways", oblik: "form",
  oblika: "form", vrsta: "type", vrste: "types", dio: "part",
  dijela: "part", dijelovi: "parts", cjelina: "whole",
  početak: "beginning", početka: "beginning", kraj: "end",
  kraja: "end", sredina: "middle",

  // Glagoli, česti oblici
  pokazuje: "shows", pokazuju: "show", pokazati: "show",
  pokazalo: "showed", pokazali: "showed", ukazuje: "indicates",
  ukazuju: "indicate", znači: "means", značiti: "mean",
  uključuje: "includes", uključuju: "include",
  uključivati: "include", sadrži: "contains", sadrže: "contain",
  temelji: "based", temeljiti: "base",
  odnositi: "refer", koristi: "uses", koriste: "use",
  koristiti: "use", uporaba: "use", uporabe: "use",
  upotreba: "use", upotrebe: "use", primjenjuje: "applies",
  primjenjuju: "apply", primjena: "application",
  primjene: "application", istražuje: "investigates",
  istražuju: "investigate", analizira: "analyzes",
  analiziraju: "analyze", analizirati: "analyze",
  uspoređuje: "compares", uspoređuju: "compare",
  uspoređivati: "compare", opisuje: "describes",
  opisuju: "describe", opisati: "describe", objašnjava: "explains",
  objašnjavaju: "explain", objašnjavati: "explain",
  razmatra: "considers", razmatraju: "consider",
  ispituje: "examines", ispituju: "examine",
  proučava: "studies", proučavaju: "study",
  utvrđuje: "determines", utvrđuju: "determine",
  utvrditi: "determine", utvrdilo: "found", pronađeno: "found",
  nalazi: "findings", pronalazi: "finds", pronalaze: "find",
  predlaže: "proposes", predlažu: "propose",
  preporučuje: "recommends", preporučuju: "recommend",
  preporuka: "recommendation", preporuke: "recommendations",
  tvrdi: "argues", tvrde: "argue", navodi: "states",
  navode: "state", ističe: "emphasizes", ističu: "emphasize",
  zaključuje: "concludes", zaključuju: "conclude",
  zaključiti: "conclude", piše: "writes", pišu: "write",
  pisati: "write", pisanje: "writing", pisanja: "writing",
  pisanju: "writing",
  čita: "reads", čitaju: "read", čitati: "read",
  uči: "learns", uče: "learn", učiti: "learn",
  podučava: "teaches", podučavaju: "teach",
  ocjenjuje: "assesses", ocjenjuju: "assess",
  provjerava: "checks", provjeravaju: "check",
  omogućuje: "enables", omogućuju: "enable",
  omogućava: "allows", omogućavaju: "allow",
  dopušta: "allows", dopuštaju: "allow",
  zahtijeva: "requires", zahtijevaju: "require",
  ovisi: "depends", ovise: "depend", utječe: "affects",
  utječu: "affect", mijenja: "changes", mijenjaju: "change",
  mijenjati: "change", raste: "grows", rastu: "grow",
  povećava: "increases", povećavaju: "increase",
  smanjuje: "decreases", smanjuju: "decrease",
  poboljšava: "improves", poboljšavaju: "improve",
  razvija: "develops", razvijaju: "develop",
  stvara: "creates", stvaraju: "create", stvarati: "create",
  nastaje: "arises", nastaju: "arise", nastanak: "creation",
  nastanka: "creation", postoji: "exists", postoje: "exist",
  postojati: "exist", ostaje: "remains", ostaju: "remain",
  postaje: "becomes", postaju: "become", vodi: "leads",
  vode: "lead", donosi: "brings", donose: "bring",
  daje: "gives", daju: "give", dobiva: "receives",
  dobivaju: "receive", prima: "receives", primaju: "receive",
  šalje: "sends", šalju: "send", prati: "follows",
  prate: "follow", pratiti: "follow", praćenje: "tracking",
  bilježi: "records", bilježe: "record", čuva: "stores",
  čuvaju: "store", dijeli: "shares", dijele: "share",
  objavljuje: "publishes", objavljuju: "publish",
  predstavlja: "presents", predstavljaju: "present",
  predstaviti: "present", raspravlja: "discusses",
  raspravljaju: "discuss", govori: "speaks", govore: "speak",
  kaže: "says", kažu: "say", misli: "thinks", misle: "think",
  vjeruje: "believes", vjeruju: "believe", zna: "knows",
  znaju: "know", razumije: "understands", razumiju: "understand",
  pomaže: "helps", pomažu: "help", podržava: "supports",
  podržavaju: "support", štiti: "protects", štite: "protect",

  // Pridjevi i prilozi
  visok: "high", visoka: "high", visoko: "high",
  nizak: "low", niska: "low", nisko: "low",
  dobar: "good", dobra: "good", dobro: "good",
  loš: "bad", loša: "bad", jak: "strong", jaka: "strong",
  slab: "weak", slaba: "weak", jasan: "clear", jasna: "clear",
  jasno: "clear", točan: "accurate", točna: "accurate",
  pouzdan: "reliable", pouzdana: "reliable",
  valjan: "valid", valjana: "valid", značajan: "significant",
  značajna: "significant", značajno: "significant",
  statistički: "statistical", statistička: "statistical",
  kvalitativni: "qualitative", kvalitativna: "qualitative",
  kvantitativni: "quantitative", kvantitativna: "quantitative",
  empirijski: "empirical", empirijska: "empirical",
  teorijski: "theoretical", teorijska: "theoretical",
  praktični: "practical", praktična: "practical",
  digitalni: "digital", digitalna: "digital", digitalno: "digital",
  digitalne: "digital", digitalnih: "digital",
  javni: "public", javna: "public", javno: "public",
  privatni: "private", privatna: "private",
  osobni: "personal", osobna: "personal",
  zajednički: "common", zajednička: "common",
  različit: "different", različita: "different",
  različiti: "different", sličan: "similar", slična: "similar",
  mogući: "possible", moguća: "possible", moguće: "possible",
  vjerojatan: "likely", vjerojatna: "likely",
  vjerojatno: "probably", sigurno: "certainly",
  nedavno: "recently", ranije: "earlier", kasnije: "later",
  danas: "today", sutra: "tomorrow", jučer: "yesterday",
  sada: "now", tada: "then", ovdje: "here", ondje: "there",
  svugdje: "everywhere", nigdje: "nowhere",
  brzo: "quickly", sporo: "slowly", lako: "easily",
  teško: "hard", pažljivo: "carefully", redovito: "regularly",
  povremeno: "occasionally", rijetko: "rarely",
  djelomično: "partially",
  potpuno: "completely", 
  posebice: "particularly", naročito: "especially",
 };

const DIACRITICS: Record<string, string> = {
  č: "c", ć: "c", ž: "z", š: "s", đ: "d",
};

function stripDiacritics(word: string): string {
  return word.replace(/[čćžšđ]/g, (c) => DIACRITICS[c] ?? c);
}

// Isti rječnik bez dijakritika, da "istrazivanje" pogodi "istraživanje".
const PLAIN_DICTIONARY: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(HR_EN_DICTIONARY).map(([hr, en]) => [stripDiacritics(hr), en]),
);

function lookup(word: string): string | undefined {
  if (Object.hasOwn(HR_EN_DICTIONARY, word)) return HR_EN_DICTIONARY[word];
  const plain = stripDiacritics(word);
  if (Object.hasOwn(PLAIN_DICTIONARY, plain)) return PLAIN_DICTIONARY[plain];
  return undefined;
}

/** Prevede jednu riječ. Nepoznata riječ ostaje kakva jest. */
export function translateWordHrEn(word: string): string {
  const w = word.toLowerCase();
  return lookup(w) ?? w;
}

/**
 * Prijevod riječ po riječ hrvatskog teksta u engleske tokene.
 * Normalizacija je ista kao u plagijat.ts, mala slova i bez interpunkcije.
 * Nepoznate riječi ostaju kakve jesu, pa položaj tokena odgovara
 * položaju hrvatske riječi u izvorniku.
 */
export function translateWordsHrEn(text: string): string[] {
  return normalizeWords(text).map(translateWordHrEn);
}

/** Prevedeni tekst kao jedan niz, tokeni odvojeni razmakom. */
export function translateTextHrEn(text: string): string {
  return translateWordsHrEn(text).join(" ");
}

/**
 * Duljina n-grama za prevedeni tekst. Kraća je od 8 iz plagijat.ts jer
 * prijevod unosi šum, članove, red riječi i višeznačnost, pa bi 8 riječi
 * zaredom rijetko preživjelo. Cijena je više slučajnih podudaranja,
 * zato je rezultat samo signal.
 */
export const TRANSLATED_NGRAM = 5;

/**
 * Otisci nad prevedenim tekstom, winnowing kao u plagijat.ts.
 * Zadani n=5 i prozor 3 jamče da se prevedeni niz od 7 i više riječi
 * koji postoji u izvoru uvijek uhvati u indeksu.
 */
export function translatedFingerprints(
  textHr: string,
  n = TRANSLATED_NGRAM,
  w = 3,
): Fingerprint[] {
  return fingerprints(translateTextHrEn(textHr), n, w);
}

export interface TranslatedReport extends Report {
  /** Engleski tokeni, jedan po hrvatskoj riječi, istim redom. */
  translatedWords: string[];
  /** Koliko je hrvatskih riječi rječnik preveo. */
  knownWords: number;
  /** Koliko je riječi ostalo neprevedeno, kakve jesu. */
  unknownWords: number;
  /** Udio prevedenih riječi, 0 do 100. Nizak udio znači slab signal. */
  dictionaryCoveragePercent: number;
}

/**
 * Usporedba hrvatskog rada s engleskim izvorom.
 * Rad se prevede riječ po riječ, zatim se svi 5-grami prevedenog teksta
 * traže u izvoru. Vraća postotak sličnosti i spojena podudaranja.
 * Položaji u podudaranjima odnose se na riječi hrvatskog rada, jer je
 * prijevod jedan na jedan. Postotak je udio riječi rada obuhvaćenih
 * podudaranjima, ne ocjena plagijata.
 */
export function compareHrWithEnSource(
  textHr: string,
  sourceEn: string,
  sourceId = "engleski-izvor",
): TranslatedReport {
  const originalWords = normalizeWords(textHr);
  const translatedWords = originalWords.map(translateWordHrEn);
  const knownWords = originalWords.filter((w) => lookup(w) !== undefined).length;

  const n = TRANSLATED_NGRAM;
  const sourceHashes = new Set(
    ngramHashes(normalizeWords(sourceEn), n).map((f) => f.hash),
  );

  const matched = new Set<number>();
  const rawMatches: Match[] = [];
  for (const f of ngramHashes(translatedWords, n)) {
    if (!sourceHashes.has(f.hash)) continue;
    rawMatches.push({
      sourceId,
      startWord: f.position,
      endWord: f.position + n - 1,
      lengthWords: n,
    });
    for (let i = f.position; i < f.position + n; i++) matched.add(i);
  }

  // Spoji preklapajuća i susjedna podudaranja u odlomke.
  const matches: Match[] = [];
  rawMatches.sort((a, b) => a.startWord - b.startWord);
  for (const m of rawMatches) {
    const cur = matches[matches.length - 1];
    if (cur && m.startWord <= cur.endWord + 1) {
      cur.endWord = Math.max(cur.endWord, m.endWord);
      cur.lengthWords = cur.endWord - cur.startWord + 1;
    } else {
      matches.push({ ...m });
    }
  }
  matches.sort((a, b) => b.lengthWords - a.lengthWords);

  const wordCount = originalWords.length;
  return {
    wordCount,
    matchedWords: matched.size,
    similarityPercent: wordCount
      ? Math.round((matched.size / wordCount) * 1000) / 10
      : 0,
    matches,
    sources: matched.size
      ? [{ sourceId, matchedWords: matched.size }]
      : [],
    note:
      "Početni signal iz rječničkog prijevoda. Sličnost nije plagijat. " +
      "Nastavnik odlučuje.",
    translatedWords,
    knownWords,
    unknownWords: wordCount - knownWords,
    dictionaryCoveragePercent: wordCount
      ? Math.round((knownWords / wordCount) * 1000) / 10
      : 0,
  };
}
