// Hvatanje parafraze, izvan produkcije. Bez novih ovisnosti.
// Ideja: riječi se svode na korijen (skidanje nastavaka), mali rječnik
// sinonima spaja akademske istoznačnice, pa se uspoređuju korijeni,
// bigrami korijena i otisci od 5 korijena. Sličnost nije plagijat.

import { normalizeWords, ngramHashes, winnow, type Fingerprint } from "./plagijat.ts";

export type { Fingerprint };

// Funkcijske riječi nose malo značenja i u parafrazi se najčešće mijenjaju,
// pa se izbacuju prije usporedbe. Negacija se time gubi, vidi docs/03.
export const STOP_RIJECI = new Set([
  "i", "te", "pa", "ali", "ili", "a", "o", "u", "na", "od", "za", "s", "sa",
  "se", "je", "su", "sam", "si", "smo", "ste", "bi", "bio", "bila", "bilo",
  "bili", "bile", "biti", "budem", "bude", "budu", "ce", "cu", "ces", "cemo",
  "cete", "jest", "jesu", "ne", "nije", "nisu", "nisam", "nismo", "niste",
  "ni", "niti", "da", "sto", "koji", "koja", "koje", "kojeg", "kojoj",
  "kojim", "kojih", "koju", "kojem", "ovaj", "ova", "ovo", "ovi", "ove",
  "ovog", "ovom", "ovu", "ovih", "ovim", "ovoga", "ovome", "taj", "ta",
  "to", "ti", "tog", "tom", "tu", "tih", "tim", "toga", "tome", "on", "ona",
  "ono", "oni", "one", "njega", "njoj", "njemu", "njih", "njima", "ga",
  "joj", "mu", "im", "ih", "mi", "vi", "ja", "nas", "vas", "nam", "vam",
  "moj", "moja", "moje", "moji", "tvoj", "tvoja", "njegov", "njegova",
  "njezin", "njezina", "njihov", "njihova", "njihovo", "njihovi", "njihove",
  "svoj", "svoja", "svoje", "svoji", "svog", "svom", "svojim", "svih",
  "svi", "sve", "svaka", "svaki", "svako", "svakog", "svakom", "svakim",
  "neka", "neki", "neko", "nekog", "nekom", "kroz", "pri", "po", "pod",
  "nad", "iz", "do", "bez", "zbog", "radi", "prema", "izmedju", "iznad",
  "ispod", "nakon", "prije", "poslije", "tijekom", "tokom", "dok", "kada",
  "kad", "ako", "jer", "zato", "stoga", "medjutim", "ipak", "takodjer",
  "naime", "dakle", "odnosno", "primjerice", "zapravo", "ustvari", "pritom",
  "osim", "najprije", "zatim", "potom", "onda", "tada", "sada", "vec",
  "kako", "zasto", "gdje", "tko", "nego",
  "jos", "samo", "tek", "bas", "upravo", "cak", "vrlo", "jako", "dosta",
  "isto", "tako", "takoder", "medutim", "izmedu",
]);

// Nastavci koji se skidaju, s najmanjom duljinom korijena koji smije ostati.
// Dulji nastavci probaju se prvi, skidanje se ponavlja najviše 3 puta.
// Kratke riječi (do 3 slova) se ne diraju.
const NASTAVCI: [string, number][] = [
  // glagolske i imeničke tvorbe
  ["ivati", 3], ["avati", 3], ["ovati", 3], ["evati", 3], ["irati", 3],
  ["anje", 3], ["enje", 3], ["anja", 3], ["enja", 3], ["anju", 3], ["enju", 3],
  ["stvo", 5], ["stva", 5], ["stvu", 5],
  ["izam", 4], ["izma", 4], ["izmu", 4],
  ["itet", 5], ["osti", 4], ["ost", 4],
  // komparativ: "važniji" i "važan" daju isti korijen
  ["ijega", 3], ["ijeg", 3], ["ijem", 3], ["ijoj", 3], ["ijih", 3],
  ["ijim", 3], ["iji", 3], ["ija", 3], ["ije", 3],
  // pridjevi na -ski i -čki
  ["ickoga", 3], ["ickome", 3], ["ickom", 3], ["ickog", 3], ["ickoj", 3],
  ["ickih", 3], ["ickim", 3], ["icka", 3], ["icke", 3], ["icki", 3],
  ["icko", 3], ["icku", 3],
  ["skoga", 3], ["skome", 3], ["skom", 3], ["skog", 3], ["skoj", 3],
  ["skih", 3], ["skim", 3], ["ska", 3], ["ske", 3], ["ski", 3],
  ["sko", 3], ["sku", 3],
  ["ckoga", 3], ["ckome", 3], ["ckom", 3], ["ckog", 3], ["ckoj", 3],
  ["ckih", 3], ["ckim", 3], ["cka", 3], ["cke", 3], ["cki", 3],
  ["cko", 3], ["cku", 3],
  // glagolski oblici
  ["ujemo", 3], ["ujete", 3], ["ujes", 3], ["ujem", 3], ["uje", 3], ["uju", 3],
  ["aju", 3], ["iju", 3],
  ["amo", 4], ["ate", 4], ["emo", 4], ["imo", 4], ["ite", 4],
  ["ati", 3], ["iti", 4], ["uti", 3],
  ["ala", 4], ["alo", 4], ["ali", 4], ["ale", 4], ["ao", 3],
  ["ila", 4], ["ilo", 4], ["ili", 4], ["ile", 4], ["io", 3],
  ["ela", 4], ["elo", 4], ["eli", 4], ["ele", 4], ["eo", 3],
  ["ula", 4], ["ulo", 4], ["uli", 4], ["ule", 4], ["uo", 3],
  ["eci", 3], ["uci", 3], ["aci", 3],
  ["ana", 4], ["ano", 4], ["ani", 4], ["ane", 4],
  ["nja", 4], ["nje", 4], ["nju", 4], ["nji", 4],
  // padežni nastavci
  ["ovima", 3], ["evima", 3], ["ijama", 3], ["ijima", 3],
  ["ama", 3], ["ima", 3],
  ["oga", 3], ["ega", 3], ["ome", 3], ["emu", 3], ["omu", 3],
  ["om", 3], ["em", 3], ["oj", 3], ["ej", 3], ["og", 3], ["eg", 3],
  ["ih", 3], ["im", 3],
  ["ju", 3], ["ja", 3], ["je", 3], ["ji", 3], ["jo", 3],
  ["a", 3], ["e", 3], ["i", 3], ["o", 3], ["u", 3],
].sort((x, y) => y[0].length - x[0].length);

// Sinonimi: korijen -> zajednički oblik. Ključevi su korijeni kakve daje
// korijenRijeci, pa rječnik pokriva sve padeže i glagolske oblike odjednom.
export const SINONIMI: Record<string, string> = {
  // istraživanje i studija
  istraziv: "studij", istraz: "studij", proucav: "studij", prouc: "studij",
  studir: "studij", stud: "studij",
  // pokazati i ukazati
  ukaz: "pokaz",
  naglasav: "naglas", istik: "naglas", istakn: "naglas",
  // važan, značajan, bitan
  znacajn: "vazn", bitn: "vazn", znac: "vazn",
  // rezultat, nalaz, ishod
  rezultt: "rezultat", nalaz: "rezultat", ishod: "rezultat",
  // način, metoda, postupak, pristup
  metod: "nacin", postupk: "nacin", pristup: "nacin",
  // cilj, svrha, namjera
  svrh: "cilj", namjer: "cilj", cil: "cilj",
  // rast i pad
  porast: "rast", povec: "rast", povecav: "rast",
  sman: "smanj", pad: "smanj", opad: "smanj", uman: "smanj",
  // utjecaj i djelovanje
  djelov: "utjec",
  // uporaba, upotreba, primjena, korištenje
  uporab: "korist", upotreb: "korist", primjen: "korist",
  upotrebljav: "korist", upotreblj: "korist",
  // nastavnik, profesor, učitelj
  profesor: "nastavnik", ucitel: "nastavnik",
  // autor i pisac
  pisk: "autor",
  // znanje i vještina, znanost i znanstven
  vjestin: "znan", znanstven: "znan",
  // obrazovanje
  obraz: "obrazovanje", obrazovn: "obrazovanje",
  // kvaliteta i kakvoća
  kakvok: "kvalitet",
  // ocjena i vrednovanje
  vrednov: "ocjen", vredn: "ocjen",
  // temelj i osnova, glavni i osnovni
  osnov: "temelj", osnovn: "glavn", primarn: "glavn",
  // velik, nov i suvremen, dobar i bolji, malen i manji
  vek: "velik", znatn: "velik", suvremen: "nov",
  bol: "dobr", man: "mal",
  // težak i zahtjevan, lak i jednostavan
  zahtjevn: "tesk", jednostavn: "lak", polak: "spor",
  zahtijev: "zahtij", zahtjev: "zahtij",
  // često i učestalo
  ucestal: "cest",
  // problem, poteškoća, izazov
  poteskok: "problem", izazov: "problem",
  // rješenje
  rjes: "rjesenj", rjesav: "rjesenj",
  // tvrdnja, stav, mišljenje, smatrati
  tvrdnj: "tvrd", tvrdn: "tvrd", smatr: "tvrd", misl: "tvrd", stav: "tvrd",
  // uzrok i razlog, veza i odnos
  razlog: "uzrok", vez: "odnos",
  // razlika i različit
  razlicit: "razlik",
  // uspjeh i postignuće
  postignuk: "uspjeh", uspjes: "uspjeh", uspjesn: "uspjeh",
  // greška i pogreška
  pogresk: "gresk",
  // točan i precizan, jasan i razumljiv
  precizn: "tocn", razumljiv: "jasn",
  razumijev: "razum", razumij: "razum", razumj: "razum",
  // moguće, potrebno
  moz: "moguc", mog: "moguc", mogucn: "moguc",
  treb: "potrebn",
  // početak i završetak
  zapoc: "poc", pocetk: "poc", pocin: "poc", zapocin: "poc",
  okonc: "zavrs", zavrsav: "zavrs", zavrsetk: "zavrs", zavrsn: "zavrs",
  // dobiti i steći, poboljšati i unaprijediti
  dobiv: "dob", stek: "dob",
  unaprijed: "poboljs", poboljsav: "poboljs", unapredj: "poboljs",
  // društvo i zajednica, osoba i pojedinac, skupina i grupa, cjelina
  zajednik: "drustv", pojedink: "osob", grup: "skupin", cjelin: "cijel",
  specificn: "posebn", osobit: "posebn",
  // primjer, uključuje i sadrži
  primjerik: "primjer", sadrz: "ukljuc",
  // promjena i mijenjanje
  mijenj: "promjen", mijen: "promjen", promijen: "promjen",
  // broj i količina, razina i nivo, vrijeme i razdoblje
  kolicin: "broj", bro: "broj", niv: "razin",
  vremen: "vrijem", period: "vrijem", razdoblj: "vrijem",
  // podatak i činjenica, dokaz i potvrda
  cinjenik: "podatk", potvrd: "dokaz", potvrdj: "dokaz",
  // analiza i obrada, anketa i anketni
  obrad: "analiz", obradj: "analiz", analizir: "analiz", anketn: "anket",
  // nastava i nastavni, sveučilište i sveučilišni
  nastavn: "nastav", sveucilisn: "sveucilist",
  // učenje, pisanje, radnja
  ucit: "ucen", uci: "ucen", pismen: "pis", radn: "rad",
  // govoriti, kazati, navoditi; odgovor
  kaz: "govor", navod: "govor", nave: "govor", odgovar: "odgovor",
  // izrada, izraditi; napraviti; odabrati i izabrati
  izradj: "izrad", izradjen: "izrad",
  napravlj: "naprav", napravljen: "naprav",
  odabr: "odabir", izabr: "odabir", izabir: "odabir",
  // ponavljati
  ponav: "ponavlj",
  // spriječiti i onemogućiti
  onemoguc: "sprijec",
  // učinak i efekt, područje i oblast
  efekt: "ucink", ucinkovit: "ucink", oblast: "podrucj",
  // razvoj i napredak
  napredk: "razvoj", napretk: "razvoj", razvij: "razvoj",
  // država i državni, pravo i pravni, sloboda i slobodan
  drzavn: "drzav", pravn: "prav", slobodn: "slobod",
  // prijedlog, predlagati
  predlaz: "prijedlog", predlog: "prijedlog",
  // sredstvo, korak, mjesec, pomoć, običaj, kupac, stranac, istraživač
  sredstav: "sredstv", clanstv: "clan", kork: "korak",
  mjesek: "mjesec", pomok: "pomoc", ponok: "ponoc", obik: "obicaj",
  kupk: "kupac", prodavk: "prodavac", strank: "stranac",
  istrazivk: "istrazivac",
  // tehnika i tehnički, politika i politički, informacija
  tehnik: "tehn", politik: "polit", inform: "informacij",
  // nema i nedostaje, dopušteno i smjeti
  nem: "nema", nedost: "nema", smi: "dopusten", smij: "dopusten",
  dopust: "dopusten",
  // nastanak i nastati, ostati, opasnost i rizik, savjet i preporuka
  nastank: "nast", ostaj: "ost", opasn: "rizik",
  savjet: "preporuk", barem: "najm", bar: "najm", unapred: "poboljs",
  // oblici koje pravila ne pogode, pa se spajaju rječnikom
  vec: "velik", seminr: "seminar", seminarsk: "seminar",
  autorsk: "autor", profesorsk: "nastavnik", direktorsk: "direktor",
  rektorsk: "rektor", englesk: "englez", francusk: "francuz",
  seosk: "sel", radnick: "radnik", nastavnick: "nastavnik",
  djack: "djak", njemack: "nijemac", nijemk: "nijemac", lijecn: "lijecnik",
  aktivnost: "aktivn", mogucnost: "moguc", slicnost: "slicn",
  vaznost: "vazn", znanost: "znan", sigurnost: "sigurn",
  opasnost: "rizik", prednost: "predn", javnost: "javn",
  obrazovan: "obrazovanje", istrazivan: "studij", ocjenjivan: "ocjen",
  pisan: "pis", citan: "cit", pitan: "pit",
  ocjenjiv: "ocjen", primjenjiv: "korist",
  kred: "kredit", depoz: "depozit", prof: "profit",
  kandid: "kandidat", apar: "aparat", mand: "mandat",
  pitat: "pit", citat: "cit", hvatat: "hvat", radit: "rad", dobit: "dob",
  pocet: "poc", zapocet: "poc", razumjet: "razum", vidjet: "vid",
  zivjet: "ziv", dijet: "dijete", djetet: "dijete", djek: "djeca",
  navest: "govor", dovest: "dovod", dovodj: "dovod",
  informak: "informacij", organizak: "organizacij",
  generak: "generacij", komunikak: "komunikacij", kem: "kemij",
  biolog: "biologij", organizir: "organizacij", informir: "informacij",
  ribr: "ribar", vjetr: "vjetar", vjetrov: "vjetar",
  centr: "centar", metr: "metar", pomaz: "pomag", izl: "izlaz",
  podiz: "podik", podigl: "podik", ostavil: "ostav", postavil: "postav",
  imen: "ime", sjemen: "sjem", tan: "tanak", tank: "tanak",
  dugij: "dug", meks: "mek", vis: "visok", niz: "nizak", nizk: "nizak",
  oci: "oko", ok: "oko", ocij: "oko", usi: "uho", uh: "uho", usij: "uho",
  junk: "junak", muskark: "muskarac", igr: "igrac", igrk: "igrac",
  navij: "navijac", navijk: "navijac", obrask: "obrazac",
  obrazk: "obrazac", plok: "ploca", prik: "prica",
  objavljen: "objav", tiskan: "tisk", bolesk: "bolest",
  bolestn: "bolest", bolesn: "bolest",
  studenat: "student", studentik: "student",
  informaci: "informacij", koncentraci: "koncentracij",
  organizaci: "organizacij", generaci: "generacij",
  komunikaci: "komunikacij", studi: "studij", kemi: "kemij",
  biologi: "biologij", psihologi: "psihologij",
  najavl: "najav", objavl: "objav", izlask: "izlaz", izlazk: "izlaz",
  zavrsnik: "zavrs", dvorn: "dvoran", biljkam: "biljk",
  sestram: "sestr", kor: "korov", produzetk: "produzetak",
  produzek: "produzetak", radil: "rad", pisal: "pis", cital: "cit",
  dobil: "dob", ucil: "ucen", tijel: "tijelo", vidj: "vid", zivj: "ziv",
  postiz: "uspjeh", postik: "uspjeh", daj: "dob", dat: "dob",
  dobij: "dob", uvest: "uved", uvodj: "uved",
  racunr: "racunarstvo", vidit: "vid", citam: "cit", pitam: "pit",
  pisem: "pis", imam: "ima", imat: "ima", znam: "zna", znat: "zna",
  radim: "rad", vidim: "vid", ucim: "ucen",
  // zemlja, volja, želja, kraj
  zemlj: "zeml", volj: "vol", zelj: "zel", kra: "kraj", kon: "konj",
  // Derivacijske obitelji, prošireno 16.12.2026. mjerenjem na 91 paru
  // oblika iste riječi (docs/10): pridjev, imenica i glagol iste obitelji
  // moraju dati isti korijen, inače parafraza s promjenom vrste riječi
  // gubi podudaranje.
  istrazivack: "studij", uciteljik: "nastavnik", citatel: "cit",
  ocjenjivk: "ocjen", moguk: "moguc", kvalitetn: "kvalitet",
  razvoj: "razv", korisnik: "korist", analit: "analiz",
  metodolosk: "nacin", teorij: "teor", prakticn: "praks",
  znanstvenik: "znan", knjiznicr: "knjiznik", boln: "bolnik",
  zdravstven: "zdravl", okolisn: "okolis", gospodarsk: "gospodr",
  drustven: "drustv", kulturn: "kultur", politicr: "polit",
  ekonomist: "ekonomij", psihol: "psihologij", sociol: "sociologij",
  povijesn: "povijest", zemljopisn: "zemljopis", racunaln: "racun",
  podatkovn: "podatk", sustavn: "sustav", pravilnik: "pravil",
  odluciv: "odluk", predlag: "prijedl", rezult: "rezultat",
  neuspjesn: "neuspjeh", pogresn: "gresk", jasnok: "jasn",
  brzin: "brz", snag: "snazn", tezin: "tesk", tezk: "tesk",
  lakost: "lak", velicin: "velik", duljin: "dug", visin: "visok",
  dubin: "dubok", sirin: "sirok", ljepot: "lijep", dobrot: "dobr",
  novost: "nov", apstraktn: "apstraktan",
  studentsk: "student", uciteljsk: "nastavnik", skolsk: "skol",
  fakultetsk: "fakultet", bolnick: "bolnik", knjiznick: "knjiznik",
  slusatel: "slus", gledatel: "gled", citatelj: "cit",
  predavac: "predav", predavk: "predav", izlagac: "izlag",
  voditelj: "vod", voditel: "vod", ravnatelj: "ravn", ravnatel: "ravn",
  osnivac: "osniv", osnivk: "osniv", utemeljitelj: "utemelj",
  suradnik: "surad", suradnica: "surad",
  zaposlenik: "zaposlen", zaposlenica: "zaposlen",
  umirovljenik: "umirovljen", polaznik: "polaz", polaznica: "polaz",
  natjecatelj: "natjec", natjecatel: "natjec",
  pobjednik: "pobjed", gubitnik: "gubit",
  gradjanin: "gradjan", gradjanka: "gradjan",
  seljak: "sel", seljanka: "sel", gradsk: "grad",
  drzavljanin: "drzavljan", drzavljanka: "drzavljan",
  znanstvenica: "znan", istrazivacica: "studij",
  obrazovanj: "obrazovanje", skolovanj: "skol", skolovanje: "skol",
  ucenik: "ucen", ucenica: "ucen", ucenick: "ucen",
  predskolsk: "predskol", srednjoskolsk: "srednjoskol",
  visokoskolsk: "visokoskol", akademsk: "akademij",
  teoretsk: "teor", praktick: "praks", metodick: "nacin",
  analitick: "analiz", statistick: "statistik", matematick: "matematik",
  fizick: "fizik", kemijsk: "kemij", biolosk: "biologij",
  psiholosk: "psihologij", sociolosk: "sociologij",
  ekonomsk: "ekonomij", pravnick: "prav", medicinsk: "medicin",
  tehnolosk: "tehnologij", informatick: "informatik",
  digitalizacij: "digitaln", digitalizir: "digitaln",
  modernizacij: "modern", modernizir: "modern",
  organizacijsk: "organizacij", komunikacijsk: "komunikacij",
  informacijsk: "informacij", generacijsk: "generacij",
  statist: "statistik", matemat: "matematik", fiz: "fizik",
  ekonom: "ekonomij", informat: "informatik", akadem: "akademij",
  zaposl: "zaposlen", natjek: "natjec",
  istrazivac: "studij", povek: "rast", povecao: "rast",
};
function sinonim(korijen: string): string {
  let k = korijen;
  for (let i = 0; i < 3 && Object.hasOwn(SINONIMI, k) && SINONIMI[k] !== k; i++) {
    k = SINONIMI[k];
  }
  return k;
}

const SAMOGLASNIK = /[aeiou]/;

// Svođenje jedne riječi na korijen. Dijakritici se skidaju, kao u
// varijanti bez kvačica u plagijat.ts, pa "često" i "cesto" daju isto.
// Cijele riječi koje bi pravila krivo srezala: "pravila" nije "pravo".
const IZNIMKE: Record<string, string> = {
  pravila: "pravil", pravilo: "pravil", pravili: "pravil",
};

const poznatiKorijeni = new Map<string, string>();
export function korijenRijeci(rijec: string): string {
  let k = poznatiKorijeni.get(rijec);
  if (k === undefined) {
    if (poznatiKorijeni.size > 300_000) poznatiKorijeni.clear();
    poznatiKorijeni.set(rijec, k = izracunajKorijen(rijec));
  }
  return k;
}
function izracunajKorijen(rijec: string): string {
  let w = normalizeWords(rijec, true)[0] ?? "";
  // Tekst smije sadrzavati i rijec "constructor", koju obican objekt nasljedjuje.
  if (Object.hasOwn(IZNIMKE, w)) return IZNIMKE[w];
  if (w.length <= 3) return sinonim(w);

  // Drugi prolaz smije skinuti samo zadnji samoglasnik, inače se reže
  // preduboko: "vrijeme" bi postalo "vri", "nedostaju" bi postalo "ned".
  for (let prolaz = 0; prolaz < 2; prolaz++) {
    let skinuto = false;
    for (const [nastavak, najmanje] of NASTAVCI) {
      if (prolaz === 1 && nastavak.length > 1) continue;
      if (w.length <= nastavak.length || !w.endsWith(nastavak)) continue;
      const korijen = w.slice(0, -nastavak.length);
      if (korijen.length < najmanje) continue;
      // "studija" ne smije postati "studi", skida se samo zadnje slovo.
      if (["ja", "je", "ji", "jo"].includes(nastavak) && korijen.endsWith("i")) continue;
      // "programa" je genitiv od "program", ne dativ množine na -ama.
      if (nastavak === "ama" && !SAMOGLASNIK.test(korijen[korijen.length - 2])) continue;
      // "rezultati" i "informaciju" nisu glagoli, nastavak se ne skida.
      if (nastavak === "ati" && korijen.endsWith("t")) continue;
      if (nastavak === "iju" && korijen.endsWith("c")) continue;
      // "informaciju" u drugom prolazu ne smije postati "informac".
      if (prolaz === 1 && nastavak === "i" && korijen.endsWith("c")) continue;
      // "studije" i "informacije" nisu komparativi.
      if (nastavak.startsWith("ij") && nastavak.length >= 3 &&
          /[cdmg]$/.test(korijen)) continue;
      // "seminarski", "engleski" i "pogreške" ne režu se na -ski, -ske.
      if ((nastavak.includes("sk") || nastavak.includes("ck")) &&
          (korijen.endsWith("r") || SAMOGLASNIK.test(korijen[korijen.length - 1]))) continue;
      w = korijen;
      skinuto = true;
      break;
    }
    if (!skinuto) break;
  }

  // Superlativ: "najvažniji" i "važniji" daju isti korijen.
  if (w.startsWith("naj") && w.length - 3 >= 3 &&
      !SAMOGLASNIK.test(w[3])) w = w.slice(3);
  // "pokazuje" i "pokazuju" svode se na "pokaz".
  if (w.endsWith("uj") && w.length >= 5) w = w.slice(0, -2);
  // "utjecaj", "sadržaj", "značaj" svode se na korijen bez -aj.
  if (w.endsWith("aj") && w.length >= 6) w = w.slice(0, -2);
  // "učitelj" i "učitelja", "zemlju" i "zemlja" daju isto.
  if ((w.endsWith("lj") || w.endsWith("nj")) && w.length >= 5) w = w.slice(0, -1);
  // Genitiv množine i posvojni pridjev: "radova" i "rad", "studentov" i
  // "student". "osnova" se ne dira jer ispred -ov stoji suglasnički skup.
  if ((w.endsWith("ov") || w.endsWith("ev")) && w.length >= 5 && w !== "djelov") {
    const prije = w[w.length - 3];
    const prijePrije = w[w.length - 4];
    if (!SAMOGLASNIK.test(prije) && SAMOGLASNIK.test(prijePrije)) {
      w = w.slice(0, -2);
    }
  }
  // Nepostojano a: "postupak" i "postupka", "važan" i "važna".
  // Samo ispred k, c, n, r, inače bi "pokaz" i "uporab" izgubili korijen.
  if (w.length >= 5 && w[w.length - 2] === "a" && "kcnr".includes(w[w.length - 1])) {
    const prije = w[w.length - 3];
    const zadnje = w[w.length - 1];
    const prijePrije = w[w.length - 4];
    if (!SAMOGLASNIK.test(prije) && !SAMOGLASNIK.test(zadnje) &&
        SAMOGLASNIK.test(prijePrije)) {
      w = w.slice(0, -2) + zadnje;
    }
  }
  // Derivacijski pridjevi na -ački, -ički, -ečki: "istraživački" i
  // "istraživanje", "analitički" i "analiza" (preko rječnika sinonima).
  if (/(ack|ick|eck)$/.test(w) && w.length >= 7) w = w.slice(0, -3);
  // Apstraktne imenice na -ost s kratkim korijenom: "lakost" i "lak",
  // "novost" i "nov". Dulje riječi rješava nastavak -ost u popisu.
  if (w.endsWith("ost") && w.length >= 6) w = w.slice(0, -3);
  // Sibilarizacija: "nastavnici" i "nastavnik", "pedagozi" i "pedagog".
  if (w.endsWith("c") && w.length >= 4) w = w.slice(0, -1) + "k";
  if (w.endsWith("oz") && w.length >= 6) w = w.slice(0, -1) + "g";

  return sinonim(w);
}

// Korijeni sadržajnih riječi teksta, redom kako se pojavljuju.
export function korijeniTeksta(tekst: string): string[] {
  return normalizeWords(tekst, true)
    .filter((r) => !STOP_RIJECI.has(r))
    .map(korijenRijeci)
    .filter(Boolean);
}

// Otisci nad korijenima, kraći n-gram nego kod doslovnog prepisivanja:
// 5 korijena, winnowing prozor 4. Dijeljeni niz od 8 korijena uvijek se hvata.
export function otisciParafraze(tekst: string, n = 5, w = 4): Fingerprint[] {
  return winnow(ngramHashes(korijeniTeksta(tekst), n), w);
}

export interface DetaljiParafraze {
  postotak: number;
  diceKorijena: number;
  diceBigrama: number;
  podudaranjeOtisaka: number;
  zajednickiKorijeni: string[];
  brojKorijenaA: number;
  brojKorijenaB: number;
  napomena: string;
}

function zaokruzi(x: number): number {
  return Math.round(x * 10) / 10;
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

// Usporedba dvaju tekstova kao parafraze. Postotak je težinski zbroj:
// 55 posto Dice nad korijenima (hvata zamjenu riječi i promjenu reda),
// 30 posto Dice nad bigramima korijena (hvata zadržane spojeve riječi),
// 15 posto podudaranje otisaka od 5 korijena (hvata zadržane nizove).
export function detaljiParafraze(a: string, b: string): DetaljiParafraze {
  const ka = korijeniTeksta(a);
  const kb = korijeniTeksta(b);
  const setA = new Set(ka);
  const setB = new Set(kb);
  const zajednicki = [...setA].filter((k) => setB.has(k)).sort();

  const dKorijena = dice(setA, setB);
  const ba = bigrami(ka);
  const bb = bigrami(kb);
  const dBigrama = ba.size && bb.size ? dice(ba, bb) : dKorijena;

  const otisciA = new Set(ngramHashes(ka, 5).map((f) => f.hash));
  const otisciB = new Set(ngramHashes(kb, 5).map((f) => f.hash));
  let podudaranje: number;
  if (otisciA.size && otisciB.size) {
    let zajedno = 0;
    for (const h of otisciA) if (otisciB.has(h)) zajedno++;
    podudaranje = zajedno / Math.min(otisciA.size, otisciB.size);
  } else {
    podudaranje = dBigrama;
  }

  const postotak = zaokruzi(
    (0.55 * dKorijena + 0.3 * dBigrama + 0.15 * podudaranje) * 100,
  );
  return {
    postotak,
    diceKorijena: zaokruzi(dKorijena * 100),
    diceBigrama: zaokruzi(dBigrama * 100),
    podudaranjeOtisaka: zaokruzi(podudaranje * 100),
    zajednickiKorijeni: zajednicki,
    brojKorijenaA: ka.length,
    brojKorijenaB: kb.length,
    napomena: "Sličnost parafraze nije plagijat. Nastavnik odlučuje.",
  };
}

export function usporediParafrazu(a: string, b: string): number {
  return detaljiParafraze(a, b).postotak;
}

export interface TestniPar {
  naziv: string;
  parafraza: boolean;
  a: string;
  b: string;
}

// Testni parovi za mjerenje: 5 parafraza i 5 nepovezanih tekstova.
// Jedna parafraza namjerno je teža, s drugim redom i drugim riječima,
// a tri nepovezana para iz istog su područja (obrazovanje),
// da mjerenje ne bude prelagano.
export const TESTNI_PAROVI: TestniPar[] = [
  {
    naziv: "pravila o umjetnoj inteligenciji",
    parafraza: true,
    a: "Istraživanje pokazuje da fakulteti nemaju jasna pravila o uporabi " +
      "umjetne inteligencije u nastavi. Studenti zato ne znaju što je " +
      "dopušteno pri pisanju seminarskih radova, a nastavnici teško " +
      "ocjenjuju nastanak teksta i autorstvo studentskih radova.",
    b: "Studija ukazuje da na fakultetima nedostaju jasna pravila za " +
      "korištenje umjetne inteligencije u nastavi. Zbog toga studenti ne " +
      "znaju što smiju pri izradi seminarskih radova, dok nastavnici teško " +
      "vrednuju kako je tekst nastao i tko je autor studentskog rada.",
  },
  {
    naziv: "anketa o digitalnim alatima",
    parafraza: true,
    a: "Analiza podataka iz ankete pokazala je da većina studenata " +
      "redovito koristi digitalne alate za učenje. Rezultati također " +
      "ukazuju na važnost jasnih uputa nastavnika jer studenti bez " +
      "povratne informacije često ponavljaju iste pogreške u radovima.",
    b: "Obrada anketnih podataka ukazala je da većina studenata redovito " +
      "upotrebljava digitalne alate pri učenju. Nalazi isto tako pokazuju " +
      "koliko su važne jasne upute nastavnika, jer bez povratne " +
      "informacije studenti često ponavljaju iste greške u svojim radovima.",
  },
  {
    naziv: "kvaliteta obrazovanja",
    parafraza: true,
    a: "Kvaliteta obrazovanja ovisi o znanju i iskustvu nastavnika, ali i " +
      "o uvjetima rada na fakultetu. Kada studenti dobivaju redovitu " +
      "povratnu informaciju, njihovo razumijevanje gradiva raste, a broj " +
      "pogrešaka u završnim radovima postupno se smanjuje.",
    b: "Kakvoća obrazovanja ovisi o znanju i iskustvu profesora te o " +
      "uvjetima rada na fakultetu. Ako studenti redovito dobivaju " +
      "povratnu informaciju, bolje razumiju gradivo, pa se broj grešaka " +
      "u završnim radovima postupno smanjuje.",
  },
  {
    naziv: "tjelesna aktivnost i zdravlje",
    parafraza: true,
    a: "Redovita tjelesna aktivnost poboljšava zdravlje srca i smanjuje " +
      "rizik od kroničnih bolesti. Liječnici preporučuju najmanje " +
      "trideset minuta hodanja dnevno, osobito osobama koje većinu dana " +
      "provode sjedeći za računalom.",
    b: "Redovito kretanje unapređuje zdravlje srca te umanjuje opasnost " +
      "od kroničnih bolesti. Liječnici savjetuju barem trideset minuta " +
      "hodanja svaki dan, posebno osobama koje većinu dana provode " +
      "sjedeći za računalom.",
  },
  {
    naziv: "provjera izvornosti, teža parafraza",
    parafraza: true,
    a: "Fakultet je odlučio uvesti obveznu provjeru izvornosti za sve " +
      "završne radove jer želi zaštititi akademsku čestitost i osigurati " +
      "jednake uvjete za sve studente.",
    b: "Kako bi se očuvalo poštenje u znanosti i svi studenti bili u " +
      "ravnopravnom položaju, na fakultetu će se ubuduće svaki završni " +
      "rad obvezno provjeravati na izvornost.",
  },
  {
    naziv: "rukomet i vrtlarstvo",
    parafraza: false,
    a: "Rukometna reprezentacija pobijedila je u završnici prvenstva " +
      "nakon produžetaka. Igrači su u posljednjim minutama zabili tri " +
      "gola, a navijači su pobjedu slavili do kasno u noć pred dvoranom.",
    b: "Vrtlar u proljeće sadi rajčice i paprike na sunčanoj gredici. " +
      "Redovito zalijevanje i uklanjanje korova pomažu biljkama da " +
      "rastu, a plodovi dozrijevaju tijekom ljeta bez umjetnih gnojiva.",
  },
  {
    naziv: "vrijeme i kamatne stope",
    parafraza: false,
    a: "Meteorolozi najavljuju obilnu kišu i jak vjetar na obali tijekom " +
      "vikenda. Temperature će pasti za desetak stupnjeva, a more će " +
      "biti valovito, pa se ribarima savjetuje oprez pri izlasku na pučinu.",
    b: "Središnja banka podigla je kamatne stope kako bi obuzdala rast " +
      "cijena. Krediti za stanove postaju skuplji, dok štediše na " +
      "depozitima napokon dobivaju nešto veće prinose nego prošlih godina.",
  },
  {
    naziv: "knjižnica i laboratorij",
    parafraza: false,
    a: "Knjižnica fakulteta produljila je radno vrijeme tijekom " +
      "ispitnih rokova. Studenti mogu posuditi udžbenike na trideset " +
      "dana, a tiha čitaonica ostaje otvorena do ponoći svakim radnim " +
      "danom u tjednu.",
    b: "Novi laboratorij za kemiju opremljen je suvremenim instrumentima " +
      "za analizu uzoraka vode. Istraživači će mjeriti koncentraciju " +
      "metala i rezultate objavljivati u znanstvenim časopisima tijekom " +
      "sljedeće godine.",
  },
  {
    naziv: "stipendije i radionice pisanja",
    parafraza: false,
    a: "Sveučilište je raspisalo natječaj za stipendije namijenjene " +
      "studentima slabijeg imovinskog stanja. Prijave se podnose putem " +
      "mrežnog obrasca do kraja mjeseca, a rezultati će biti objavljeni " +
      "na oglasnoj ploči fakulteta.",
    b: "Gradska knjižnica organizira radionice kreativnog pisanja za " +
      "srednjoškolce tijekom školskih praznika. Polaznici će učiti kako " +
      "oblikovati likove i radnju priče, a najbolji radovi bit će " +
      "tiskani u lokalnom časopisu.",
  },
  {
    naziv: "upisi i ispitni rokovi, isto područje",
    parafraza: false,
    a: "Fakultet je ove godine upisao rekordnih dvije tisuće novih " +
      "studenata, najviše na studijima računarstva i medicine, pa je " +
      "najavio zapošljavanje dodatnih nastavnika.",
    b: "Fakultet je objavio raspored ispitnih rokova za ljetni semestar, " +
      "a studenti prijave za ispite podnose putem sustava najkasnije " +
      "sedam dana prije početka roka.",
  },
];

export interface RezultatPara {
  naziv: string;
  parafraza: boolean;
  postotak: number;
  predvidjenaParafraza: boolean;
  tocno: boolean;
}

export interface Mjerenje {
  prag: number;
  ukupno: number;
  tocno: number;
  tocnostPostotak: number;
  prosjekParafraza: number | null;
  prosjekNepovezanih: number | null;
  najmanjaParafraza: number | null;
  najveciNepovezani: number | null;
  rezultati: RezultatPara[];
}

// Mjerenje na testnim parovima. Par se označava kao parafraza kad je
// postotak sličnosti barem prag. Prag je podesiv, zadano 25.
export function izmjeriParove(
  parovi: TestniPar[] = TESTNI_PAROVI,
  prag = 25,
): Mjerenje {
  const rezultati = parovi.map((par) => {
    const postotak = usporediParafrazu(par.a, par.b);
    const predvidjenaParafraza = postotak >= prag;
    return {
      naziv: par.naziv,
      parafraza: par.parafraza,
      postotak,
      predvidjenaParafraza,
      tocno: predvidjenaParafraza === par.parafraza,
    };
  });
  const tocno = rezultati.filter((r) => r.tocno).length;
  const postoci = (parafraza: boolean) =>
    rezultati.filter((r) => r.parafraza === parafraza).map((r) => r.postotak);
  const prosjek = (xs: number[]) =>
    xs.length ? zaokruzi(xs.reduce((s, x) => s + x, 0) / xs.length) : null;
  const parafraze = postoci(true);
  const nepovezani = postoci(false);
  return {
    prag,
    ukupno: rezultati.length,
    tocno,
    tocnostPostotak: rezultati.length
      ? zaokruzi((tocno / rezultati.length) * 100)
      : 0,
    prosjekParafraza: prosjek(parafraze),
    prosjekNepovezanih: prosjek(nepovezani),
    najmanjaParafraza: parafraze.length ? Math.min(...parafraze) : null,
    najveciNepovezani: nepovezani.length ? Math.max(...nepovezani) : null,
    rezultati,
  };
}
