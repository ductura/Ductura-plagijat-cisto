// Kod i formule, prototip izvan produkcije.
//
// Prema dokumentu plagijat-drugi-nacini.md, odjeljak Kod i formule.
// Stariji moduli kod.ts i formule.ts daju tokene, funkcije i stablo
// formule. Ovaj sloj od toga radi izvjestaj s razinom, kao moduli
// strukture i priloga:
//
// - kod-otisci: normalizirani tokeni (komentari i razmaci van,
//   identifikatori po ulozi unutar funkcije, literali po vrsti,
//   ekvivalentne konstrukcije svedene: === i ==, ** i ^, x++ i
//   x += 1, and i &&, def i function, tipovi i deklaracije van,
//   viticaste zagrade i tocka-zarez van, pa Python i JavaScript
//   oblik istog rjesenja ostaju bliski). Otisci su shingle od pet
//   tokena po funkciji, redoslijed funkcija ne utjece. Pocetni kod
//   zadatka (predlozak) izbacuje se prije bodovanja, a shingle
//   cesti u kohorti istog kolegija gube tezinu.
// - kod-struktura: kostur upravljanja (grananje, petlje, pozivi,
//   dodjele, povratci) po funkciji, bez operatora i imena. Hvata
//   prepisivanje u kojem su izrazi prepisani drugim operatorima.
//   Sam kostur nikad ne daje visoku razinu: jednostavan zadatak ima
//   malo točnih kostura.
// - kod-konstante: prepoznatljive konstante, stringovi i pozivi
//   biblioteka. Preimenovanje varijabli to ne brise. Uobicajene
//   vrijednosti (0, 1, 2, 10, 100) nose malu tezinu, konstante iz
//   predloska i ceste u kohorti izlaze iz racuna.
// - formule-slijed: formule normalizirane u kanonski zapis
//   (komutativnost, LaTeX i Unicode i obican zapis, x*x i x^2,
//   (a+b)^2 i razvijeni oblik polinoma, sqrt i potencija 1/2,
//   preimenovane varijable), usporedene kao slijed izvodjenja.
//   Jedna poznata formula iz udzbenika nije signal: jak slijed
//   trazi najmanje tri netrivijalne formule istim redom. Formule
//   predloska i ceste u kohorti gube tezinu.
// - formule-konstante: rijetke brojcane konstante u formulama
//   (9,81, 0,37, 273,15), neovisno o oznakama varijabli.
//
// Visoka razina trazi najmanje dva jaka neovisna signala, od toga
// najmanje jedan sadrzajni (otisci, konstante ili slijed formula).
// Nema iznimke za jedan signal, ma koliko jak bio. Nema ocjene
// krivnje i nema AI postotka. Nastavnik odlucuje, student vidi isti
// izvjestaj.

import {
  tokenizirajKod, funkcijeKoda, blokoviKoda,
} from "./kod.ts";
import {
  parsirajFormulu, kanoniziraj, zapisCvora, formuleIzTeksta2,
  type Cvor,
} from "./formule.ts";

export interface KodFormuleRada {
  // Kod kao jedan tekst ili vise blokova. Ako nedostaje, blokovi se
  // citaju iz teksta rada.
  kod?: string | string[];
  // Tekst rada: iz njega se citaju blokovi koda i formule.
  tekst?: string;
  // Formule kao LaTeX ili obican zapis, redoslijedom u radu.
  formule?: string[];
}

export type NazivSignalaKoda =
  | "kod-otisci" | "kod-struktura" | "kod-konstante"
  | "formule-slijed" | "formule-struktura" | "formule-konstante";

export interface SignalKoda {
  naziv: NazivSignalaKoda;
  dostupan: boolean;
  ocjena: number; // 0 do 1
  jak: boolean;
  razlog: string;
  dokazi: string[];
}

export interface IzvjestajKodaFormula {
  razina: "niska" | "srednja" | "visoka";
  ukupnaOcjena: number;
  jakiSignali: NazivSignalaKoda[];
  signali: SignalKoda[];
  iskljuceno: string[];
  dovoljnoPodataka: boolean;
  napomena: string;
  granice: string[];
}

export interface OpcijeKodaFormula {
  // Pocetni kod zadatka i zadane formule: iskljucuju se prije
  // bodovanja i iskljucenje je vidljivo u izvjestaju.
  predlozakKod?: string;
  predlozakFormule?: string[];
  // Radovi istog kolegija za ucestalost: cesti shingle, konstante
  // i formule gube tezinu.
  kohorta?: KodFormuleRada[];
}

export const GRANICE_KODA_FORMULA = [
  "jednostavan zadatak ima malo tocnih rjesenja: isti algoritam postenih studenata daje slican kod i slican kostur, pa bez predloska i kohorte signal precjenjuje",
  "student koji prepise algoritam vlastitim konstrukcijama, promijeni konstante i stringove i premjesti korake brise vecinu signala koda, ostaju trag nastanka i obrana",
  "ista formula u svakom udzbeniku nije plagijat: slijed formula bez rijetkih konstanti i bez drugog signala ostaje ispod visoke razine",
  "izvodjenje prepisano drugim putem do istog rezultata, s drugim medukoracima, ovaj modul ne vidi kao slijed, vidi ga samo ako ostanu iste rijetke konstante",
  "normalizacija pokriva Python, JavaScript i C obitelj grubo, bez pravog parsiranja jezika: makroi, generatori i metaprogramiranje mogu zavarati tokene",
  "pragovi se kalibriraju na pravim rjesenjima istog kolegija u tihom pilotu, ne na oglednom skupu",
] as const;

const zaokruzi = (x: number): number => Math.round(x * 1000) / 1000;

// --- normalizacija koda ---

const API_POZIVI = new Set([
  "filter", "map", "reduce", "foreach", "push", "append", "pop",
  "sort", "sorted", "split", "join", "trim", "strip", "replace",
  "includes", "indexof", "keys", "values", "items", "get", "set",
  "add", "remove", "delete", "has", "read", "write", "parseint",
  "parsefloat", "abs", "sqrt", "pow", "min", "max", "floor",
  "ceil", "round", "random", "upper", "lower", "startswith",
  "endswith", "find", "slice", "splice", "concat", "reverse",
  "sum", "len", "range", "print", "input", "open", "str", "int",
  "float", "list", "dict", "set", "tuple", "enumerate", "zip",
]);

const MAPA_KLJUCNIH: Record<string, string> = {
  def: "FUNC", function: "FUNC", func: "FUNC", fn: "FUNC",
  and: "&&", or: "||", not: "!",
  none: "NULL", null: "NULL", nil: "NULL", undefined: "NULL",
  true: "true", false: "false",
  raise: "throw", elif: "elif", self: "this",
};

// Deklaracije i tipovi ne nose algoritam, a razlikuju jezike.
const VAN_KLJUCNE = new Set([
  "let", "var", "const", "public", "private", "protected",
  "static", "void", "int", "long", "short", "float", "double",
  "char", "bool", "boolean", "string", "final", "abstract",
  "virtual", "override", "async", "await", "unsigned", "signed",
  "extern", "inline", "mut", "typedef", "typename", "template",
  "namespace", "package", "using", "global", "nonlocal",
]);

// Normalizirani tokeni jednog bloka koda. Identifikatori se mapiraju
// po ulozi unutar funkcije (ID1, ID2 po prvom pojavljivanju), pa se
// razlikuje uporaba dviju varijabli, a preimenovanje ne mijenja
// slijed. Pozivi biblioteka zadrzavaju ime: filter i reduce dio su
// algoritma i preimenovanje ih ne smije obrisati.
export function normaliziraniTokeniKoda(kod: string): string[] {
  const funkcije = funkcijeKoda(kod);
  const dijelovi = funkcije.length ? funkcije.map((f) => f.tijelo) : [kod];
  const svi: string[] = [];
  for (const dio of dijelovi) {
    svi.push(...normalizirajDio(dio), "KRAJ-FUNKCIJE");
  }
  return svi;
}

function normalizirajDio(kod: string): string[] {
  const sirovi = tokenizirajKod(kod);
  // Zagrade zaglavlja for/if/while u C obitelji nemaju par u
  // Pythonu: uklanjaju se s pripadajucom zatvorenom zagradom.
  const preskoci = new Set<number>();
  for (let i = 0; i < sirovi.length; i++) {
    const v = sirovi[i].vrijednost.toLowerCase();
    if (["for", "if", "while", "switch", "catch"].includes(v) &&
        sirovi[i + 1]?.vrijednost === "(") {
      let dubina = 0;
      for (let j = i + 1; j < sirovi.length; j++) {
        if (sirovi[j].vrijednost === "(") dubina++;
        else if (sirovi[j].vrijednost === ")") {
          dubina--;
          if (dubina === 0) { preskoci.add(i + 1); preskoci.add(j); break; }
        }
      }
    }
  }
  const mapa = new Map<string, string>();
  const tokeni: string[] = [];
  for (let i = 0; i < sirovi.length; i++) {
    if (preskoci.has(i)) continue;
    const t = sirovi[i];
    if (t.vrsta === "broj") { tokeni.push("NUM"); continue; }
    if (t.vrsta === "string") { tokeni.push("STR"); continue; }
    if (t.vrsta === "operator") {
      if (["{", "}", ";", ":"].includes(t.vrijednost)) continue;
      const op = t.vrijednost === "===" ? "=="
        : t.vrijednost === "!==" ? "!="
        : t.vrijednost === "**" ? "^"
        : t.vrijednost === "=>" ? "FUNC"
        : t.vrijednost;
      tokeni.push(op);
      continue;
    }
    if (t.vrsta === "kljucna") {
      const nisko = t.vrijednost.toLowerCase();
      if (VAN_KLJUCNE.has(nisko)) continue;
      if (nisko === "elif") { tokeni.push("else", "if"); continue; }
      if (nisko === "in" || nisko === "of") { tokeni.push("IN"); continue; }
      if (nisko === "print" || nisko === "len" || nisko === "range") {
        tokeni.push("API:" + nisko);
        continue;
      }
      tokeni.push(MAPA_KLJUCNIH[nisko] ?? nisko);
      continue;
    }
    // Identifikator.
    const nisko = t.vrijednost.toLowerCase();
    const prije = sirovi[i - 1]?.vrijednost;
    const poslije = sirovi[i + 1]?.vrijednost;
    if (nisko === "console" && poslije === ".") continue; // console.log -> log
    if (nisko === "math" && poslije === ".") continue;
    if (nisko === "log" && prije === ".") { tokeni.push("API:print"); continue; }
    if (nisko === "length" || nisko === "size") { tokeni.push("API:len"); continue; }
    if (prije === "." || API_POZIVI.has(nisko)) {
      tokeni.push("API:" + nisko);
      continue;
    }
    if (!mapa.has(t.vrijednost)) mapa.set(t.vrijednost, "ID" + (mapa.size + 1));
    tokeni.push(mapa.get(t.vrijednost)!);
  }
  return svediEkvivalente(tokeni);
}

// Ekvivalentne konstrukcije: x++ i ++x i x += 1, x = x + 1 grubo,
// usporedba s true i false, dvostruka negacija.
function svediEkvivalente(tokeni: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokeni.length; i++) {
    const t = tokeni[i], sljedeci = tokeni[i + 1], treci = tokeni[i + 2];
    if (/^ID\d+$/.test(t) && (sljedeci === "++" || sljedeci === "--")) {
      out.push(t, sljedeci === "++" ? "+=" : "-=", "NUM");
      i++;
      continue;
    }
    if ((t === "++" || t === "--") && sljedeci && /^ID\d+$/.test(sljedeci)) {
      out.push(sljedeci, t === "++" ? "+=" : "-=", "NUM");
      i++;
      continue;
    }
    if ((t === "==" || t === "!=") && (sljedeci === "true" || sljedeci === "false")) {
      const zadrzi = (t === "==") === (sljedeci === "true");
      if (!zadrzi) out.splice(out.length, 0, "!");
      i++;
      continue;
    }
    if (t === "!" && sljedeci === "!") { i++; continue; }
    if (t === "return" && sljedeci === "(" && treci !== undefined) {
      // return (x) i return x: zagrada se ne brise ovdje, shingle
      // je ionako dijeli; ostaje kako je.
    }
    out.push(t);
  }
  return out;
}

// Shingle od pet tokena, ne prelazi granicu funkcije.
export function shingleNormaliziranogKoda(tokeni: string[], k = 5): Set<string> {
  const out = new Set<string>();
  let pocetak = 0;
  for (let i = 0; i <= tokeni.length; i++) {
    if (i === tokeni.length || tokeni[i] === "KRAJ-FUNKCIJE") {
      for (let j = pocetak; j + k <= i; j++) {
        out.add(tokeni.slice(j, j + k).join(" "));
      }
      pocetak = i + 1;
    }
  }
  return out;
}

// Kostur upravljanja: dogadjaji bez operatora i imena.
export function kosturKoda(tokeni: string[]): string[] {
  const dogadjaji: string[] = [];
  for (let i = 0; i < tokeni.length; i++) {
    const t = tokeni[i];
    if (t === "FUNC") dogadjaji.push("FUNC");
    else if (t === "if") dogadjaji.push("IF");
    else if (t === "else") dogadjaji.push("ELSE");
    else if (t === "for" || t === "while" || t === "do") dogadjaji.push("LOOP");
    else if (t === "switch") dogadjaji.push("SWITCH");
    else if (t === "case") dogadjaji.push("CASE");
    else if (t === "return") dogadjaji.push("RETURN");
    else if (t === "try") dogadjaji.push("TRY");
    else if (t === "catch" || t === "except") dogadjaji.push("CATCH");
    else if (t === "throw") dogadjaji.push("THROW");
    else if (t === "break") dogadjaji.push("BREAK");
    else if (t === "continue") dogadjaji.push("CONTINUE");
    else if (t === "class") dogadjaji.push("CLASS");
    else if (["=", "+=", "-=", "*=", "/=", "%="].includes(t)) dogadjaji.push("ASSIGN");
    else if (["==", "!=", "<", ">", "<=", ">="].includes(t)) dogadjaji.push("CMP");
    else if ((/^ID\d+$/.test(t) || t.startsWith("API:")) &&
             tokeni[i + 1] === "(" && tokeni[i - 1] !== "FUNC") {
      dogadjaji.push("CALL");
    }
    else if (t === "KRAJ-FUNKCIJE") dogadjaji.push("KRAJ");
  }
  return dogadjaji;
}

function ngrami(niz: string[], k: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + k <= niz.length; i++) out.add(niz.slice(i, i + k).join(" "));
  return out;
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

// Najdulji zajednicki neprekinuti slijed tokena, dokaz za izvjestaj.
function najduljiZajednickiSlijed(a: string[], b: string[]): number {
  const A = a.filter((t) => t !== "KRAJ-FUNKCIJE");
  const B = b.filter((t) => t !== "KRAJ-FUNKCIJE");
  if (A.length * B.length > 4_000_000) return 0;
  let najbolji = 0;
  const dp = new Array(B.length + 1).fill(0);
  for (let i = 1; i <= A.length; i++) {
    let prije = 0;
    for (let j = 1; j <= B.length; j++) {
      const staro = dp[j];
      dp[j] = A[i - 1] === B[j - 1] ? prije + 1 : 0;
      if (dp[j] > najbolji) najbolji = dp[j];
      prije = staro;
    }
  }
  return najbolji;
}

// --- konstante koda ---

interface Konstanta {
  kljuc: string;
  tezina: number;
  prikaz: string;
}

const UOBICAJENE = new Set([0, 1, 2, 3, 4, 5, 10, 100, 1000]);

const UOBICAJENE_DECIMALE = new Map([
  [0.5, 0.15], [0.25, 0.3], [0.75, 0.3], [1.5, 0.35], [3.14, 0.4],
]);

export function tezinaKonstante(v: number): number {
  const a = Math.abs(v);
  if (UOBICAJENE.has(a)) return 0.05;
  if (UOBICAJENE_DECIMALE.has(a)) return UOBICAJENE_DECIMALE.get(a)!;
  if (!Number.isInteger(v)) return 1;
  if (a >= 10000) return 0.8;
  if (a >= 100) return 0.55;
  if (a >= 20) return 0.4;
  return 0.25;
}

function konstanteKoda(kod: string): Konstanta[] {
  const out: Konstanta[] = [];
  const vidjene = new Set<string>();
  const dodaj = (k: Konstanta) => {
    if (!vidjene.has(k.kljuc)) { vidjene.add(k.kljuc); out.push(k); }
  };
  for (const t of tokenizirajKod(kod)) {
    if (t.vrsta === "broj") {
      const v = Number(t.vrijednost);
      if (Number.isFinite(v)) {
        dodaj({ kljuc: "broj:" + v, tezina: tezinaKonstante(v), prikaz: String(v) });
      }
    } else if (t.vrsta === "string") {
      const sadrzaj = t.vrijednost.slice(1, -1).trim().toLowerCase()
        .replace(/\s+/g, " ");
      if (sadrzaj.length >= 3) {
        dodaj({
          kljuc: "string:" + sadrzaj,
          tezina: Math.min(1, 0.4 + sadrzaj.length / 30),
          prikaz: `"${sadrzaj.slice(0, 40)}"`,
        });
      }
    }
  }
  return out;
}

// --- formule: ekvivalentni zapisi ---

const NADPIS: Record<string, string> = {
  "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4",
  "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-",
};

// Priprema zapisa koji stari parser ne zna: LaTeX naredbe izvan
// popisa, nadpisane znamenke, ** i pow, okruzenja.
export function pripremiZapisFormule(f: string): string {
  let s = f
    .replace(/\\begin\{[^}]*\}|\\end\{[^}]*\}/g, " ")
    .replace(/&=/g, "=").replace(/\\\\/g, " ")
    .replace(/\\(times|cdot|ast)\b/g, "*")
    .replace(/\\div\b/g, "/")
    .replace(/\\(le|leq)\b/g, "<=")
    .replace(/\\(ge|geq)\b/g, ">=")
    .replace(/\\(ne|neq)\b/g, "!=")
    .replace(/\\approx\b/g, "~=")
    .replace(/\\pm\b/g, "+")
    .replace(/\\[,;:! ]/g, " ")
    .replace(/\\quad|\\qquad/g, " ")
    .replace(/\*\*/g, "^")
    .replace(/\bpow\s*\(/g, "pow(");
  s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) =>
    "^(" + [...m].map((c) => NADPIS[c]).join("") + ")");
  return s;
}

// Polinomski kanonski oblik: razvija zbrojeve i umnoske, skuplja
// istovrsne clanove, x*x postaje x^2, (a+b)^2 postaje a^2+2ab+b^2,
// a+a postaje 2a, x/2 i 0,5x postaju isto. Funkcije i necijelobrojne
// potencije su atomi. Vraca null kad izraz nije polinom (dijeljenje
// izrazom, korijen zbroja i slicno), tada vrijedi zapis stabla.
type Monom = Map<string, number>; // atom -> eksponent
type Polinom = Map<string, { koef: number; monom: Monom }>;

const kljucMonoma = (m: Monom): string =>
  [...m.entries()].filter(([, e]) => e !== 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([a, e]) => e === 1 ? a : `${a}^${e}`).join("*") || "1";

// Vrijednost cisto brojcanog izraza: 1/2, -1, 2^3. Inace null.
function numerickaVrijednost(c: Cvor): number | null {
  if (c.vrsta === "broj") return c.vrijednost;
  if (c.vrsta !== "operator") return null;
  const vrijednosti = c.djeca.map(numerickaVrijednost);
  if (vrijednosti.some((v) => v === null)) return null;
  const v = vrijednosti as number[];
  if (c.op === "+") return v.reduce((z, x) => z + x, 0);
  if (c.op === "*") return v.reduce((z, x) => z * x, 1);
  if (c.op === "^" && v.length === 2) return v[0] ** v[1];
  return null;
}

function polinomIzCvora(c: Cvor): Polinom | null {
  if (c.vrsta === "broj") {
    return new Map([["1", { koef: c.vrijednost, monom: new Map() }]]);
  }
  if (c.vrsta === "varijabla") {
    const m = new Map([[c.naziv, 1]]);
    return new Map([[kljucMonoma(m), { koef: 1, monom: m }]]);
  }
  if (c.vrsta === "funkcija") {
    // sqrt(x) je x^(1/2), pow(x, n) je x^n, ostalo atom.
    if (c.naziv === "sqrt" && c.argumenti.length === 1) {
      return polinomIzCvora({
        vrsta: "operator", op: "^",
        djeca: [c.argumenti[0], { vrsta: "broj", vrijednost: 0.5 }],
      });
    }
    const atom = zapisCvora(kanoniziraj(c));
    const m = new Map([[atom, 1]]);
    return new Map([[kljucMonoma(m), { koef: 1, monom: m }]]);
  }
  if (c.op === "+") {
    const out: Polinom = new Map();
    for (const d of c.djeca) {
      const p = polinomIzCvora(d);
      if (!p) return null;
      for (const [k, v] of p) {
        const staro = out.get(k);
        out.set(k, { koef: (staro?.koef ?? 0) + v.koef, monom: v.monom });
      }
    }
    for (const [k, v] of out) if (Math.abs(v.koef) < 1e-12) out.delete(k);
    return out.size ? out : new Map([["1", { koef: 0, monom: new Map() }]]);
  }
  if (c.op === "*") {
    let out: Polinom = new Map([["1", { koef: 1, monom: new Map() }]]);
    for (const d of c.djeca) {
      const p = polinomIzCvora(d);
      if (!p) return null;
      const novi: Polinom = new Map();
      for (const a of out.values()) {
        for (const b of p.values()) {
          const m = new Map(a.monom);
          for (const [atom, e] of b.monom) m.set(atom, (m.get(atom) ?? 0) + e);
          const k = kljucMonoma(m);
          const staro = novi.get(k);
          novi.set(k, { koef: (staro?.koef ?? 0) + a.koef * b.koef, monom: m });
        }
      }
      out = novi;
      if (out.size > 64) return null; // zastita od eksplozije clanova
    }
    return out;
  }
  if (c.op === "^") {
    const [baza, eksponent] = c.djeca;
    const e = numerickaVrijednost(eksponent);
    if (e !== null) {
      if (baza.vrsta === "broj") {
        return new Map([["1", {
          koef: baza.vrijednost ** e, monom: new Map(),
        }]]);
      }
      if (Number.isInteger(e) && e >= 0 && e <= 6) {
        let out: Polinom = new Map([["1", { koef: 1, monom: new Map() }]]);
        const p = polinomIzCvora(baza);
        if (!p) return null;
        for (let i = 0; i < e; i++) {
          out = polinomIzCvora({
            vrsta: "operator", op: "*",
            djeca: [cvorIzPolinoma(out), cvorIzPolinoma(p)],
          }) ?? out;
          if (out.size > 64) return null;
        }
        return out;
      }
      // Negativna ili razlomljena potencija: atom baze s eksponentom.
      const bazaP = polinomIzCvora(baza);
      if (bazaP && bazaP.size === 1) {
        const jedini = [...bazaP.values()][0];
        if (jedini.koef === 1 && jedini.monom.size === 1) {
          const [[atom, stari]] = [...jedini.monom.entries()];
          const m = new Map([[atom, stari * e]]);
          return new Map([[kljucMonoma(m), { koef: 1, monom: m }]]);
        }
      }
      const atom = zapisCvora(kanoniziraj(c));
      const m = new Map([[atom, 1]]);
      return new Map([[kljucMonoma(m), { koef: 1, monom: m }]]);
    }
    return null;
  }
  return null;
}

// Pomocni obrat za mnozenje polinoma kroz isti put. Monomi se
// zapisuju kao umnozak atoma, koeficijent kao broj.
function cvorIzPolinoma(p: Polinom): Cvor {
  const clanovi: Cvor[] = [];
  for (const { koef, monom } of p.values()) {
    const faktori: Cvor[] = [{ vrsta: "broj", vrijednost: koef }];
    for (const [atom, e] of monom) {
      const baza: Cvor = /^[A-Za-zα-ωΑ-Ω∞∂]/.test(atom) && !atom.includes("(")
        ? { vrsta: "varijabla", naziv: atom }
        : { vrsta: "varijabla", naziv: atom };
      faktori.push(e === 1 ? baza
        : { vrsta: "operator", op: "^", djeca: [baza, { vrsta: "broj", vrijednost: e }] });
    }
    clanovi.push(faktori.length === 1 ? faktori[0]
      : { vrsta: "operator", op: "*", djeca: faktori });
  }
  return clanovi.length === 1 ? clanovi[0]
    : { vrsta: "operator", op: "+", djeca: clanovi };
}

function zapisPolinoma(p: Polinom): string {
  const clanovi = [...p.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${Math.round(v.koef * 1e9) / 1e9}:${k}`);
  return "P[" + clanovi.join(" + ") + "]";
}

function brojCvorova(c: Cvor): number {
  if (c.vrsta === "broj" || c.vrsta === "varijabla") return 1;
  if (c.vrsta === "funkcija") {
    return 1 + c.argumenti.reduce((z, a) => z + brojCvorova(a), 0);
  }
  return 1 + c.djeca.reduce((z, d) => z + brojCvorova(d), 0);
}

interface NormalnaFormula {
  izvorna: string;
  // Kanonski zapis s pravim oznakama i s preimenovanim varijablama.
  zapis: string;
  zapisPreimenovano: string;
  cvorova: number;
  konstante: Konstanta[];
  // Kostur koraka: relacija, obrasci eksponenata clanova, funkcije.
  dogadjaji: string[];
}

const KONSTANTE_FORMULE = new Set(["π", "e", "∞"]);

function preimenujCvor(c: Cvor, mapa: Map<string, string>): Cvor {
  if (c.vrsta === "varijabla") {
    if (KONSTANTE_FORMULE.has(c.naziv)) return c;
    if (!mapa.has(c.naziv)) mapa.set(c.naziv, "V" + (mapa.size + 1));
    return { vrsta: "varijabla", naziv: mapa.get(c.naziv)! };
  }
  if (c.vrsta === "funkcija") {
    return { ...c, argumenti: c.argumenti.map((a) => preimenujCvor(a, mapa)) };
  }
  if (c.vrsta === "operator") {
    return { ...c, djeca: c.djeca.map((d) => preimenujCvor(d, mapa)) };
  }
  return c;
}

// Kanonski zapis formule: relacija se dijeli na strane, svaka strana
// polinomski ako moze, inace zapis kanoniziranog stabla. Strane
// jednakosti sortiraju se, pa a = b i b = a daju isti zapis.
const predmemorijaZapisa = new Map<string, string>();

export function kanonskiZapisFormule2(f: string, preimenovano = false): string {
  const kljuc = (preimenovano ? "P:" : "T:") + f;
  const spremljeno = predmemorijaZapisa.get(kljuc);
  if (spremljeno !== undefined) return spremljeno;
  const rezultat = izracunajZapisFormule(f, preimenovano);
  if (predmemorijaZapisa.size > 5000) predmemorijaZapisa.clear();
  predmemorijaZapisa.set(kljuc, rezultat);
  return rezultat;
}

function izracunajZapisFormule(f: string, preimenovano: boolean): string {
  const stablo = parsirajFormulu(pripremiZapisFormule(f));
  if (!stablo) return "";
  const kanon = kanoniziraj(stablo);
  const zapisSMapi = (mapa: Map<string, string> | null): string => {
    const obradi = (c: Cvor): string => {
      const cc = mapa ? preimenujCvor(c, new Map(mapa)) : c;
      const p = polinomIzCvora(cc);
      return p ? zapisPolinoma(p) : zapisCvora(kanoniziraj(cc));
    };
    if (kanon.vrsta === "operator" &&
        ["=", "!=", ">", ">=", "~="].includes(kanon.op)) {
      const strane = kanon.djeca.map(obradi);
      if (kanon.op === "=" || kanon.op === "!=") strane.sort();
      return `(${kanon.op} ${strane.join(" ")})`;
    }
    return obradi(kanon);
  };
  if (!preimenovano) return zapisSMapi(null);
  // Preimenovanje po redoslijedu pojavljivanja ovisi o izvornim
  // oznakama kad se clanovi sortiraju. Zato se za do sest varijabli
  // uzima najmanji zapis medu svim preimenovanjima: kanonski oblik
  // ne ovisi o tome koja je varijabla prva po abecedi.
  const varijable = new Set<string>();
  const skupljaj = (c: Cvor) => {
    if (c.vrsta === "varijabla" && !KONSTANTE_FORMULE.has(c.naziv)) {
      varijable.add(c.naziv);
    } else if (c.vrsta === "funkcija") c.argumenti.forEach(skupljaj);
    else if (c.vrsta === "operator") c.djeca.forEach(skupljaj);
  };
  skupljaj(kanon);
  const popis = [...varijable].sort();
  if (popis.length < 2 || popis.length > 6) {
    return zapisSMapi(new Map(popis.map((v, i) => [v, "V" + (i + 1)])));
  }
  let najbolji = "";
  const permutiraj = (ostatak: number[], odabrano: number[]) => {
    if (!ostatak.length) {
      const mapa = new Map(popis.map((v, i) => [v, "V" + odabrano[i]]));
      const zapis = zapisSMapi(mapa);
      if (!najbolji || zapis < najbolji) najbolji = zapis;
      return;
    }
    for (let i = 0; i < ostatak.length; i++) {
      permutiraj(
        [...ostatak.slice(0, i), ...ostatak.slice(i + 1)],
        [...odabrano, ostatak[i]]);
    }
  };
  permutiraj(popis.map((_, i) => i + 1), []);
  return najbolji;
}

function konstanteFormule(f: string): Konstanta[] {
  const stablo = parsirajFormulu(pripremiZapisFormule(f));
  const out: Konstanta[] = [];
  const vidjene = new Set<string>();
  const obidji = (c: Cvor) => {
    if (c.vrsta === "broj") {
      const v = c.vrijednost;
      const kljuc = "broj:" + v;
      if (Number.isFinite(v) && v !== -1 && !vidjene.has(kljuc)) {
        vidjene.add(kljuc);
        out.push({ kljuc, tezina: tezinaKonstante(v), prikaz: String(v) });
      }
    } else if (c.vrsta === "funkcija") c.argumenti.forEach(obidji);
    else if (c.vrsta === "operator") c.djeca.forEach(obidji);
  };
  if (stablo) obidji(stablo);
  return out;
}

// Kostur jedne formule bez koeficijenata i oznaka: po strani
// relacije obrasci eksponenata clanova polinoma, inace operatori i
// funkcije stabla. Preimenovanje i ekvivalentan zapis ne mijenjaju
// kostur, drugi put izvodjenja ga mijenja.
function dogadjajiFormule(c: Cvor): string[] {
  const kanon = kanoniziraj(c);
  if (kanon.vrsta === "operator" &&
      ["=", "!=", ">", ">=", "~="].includes(kanon.op)) {
    return [kanon.op, ...kanon.djeca.flatMap(dogadjajiFormule)];
  }
  const p = polinomIzCvora(kanon);
  if (p) {
    const obrasci = [...p.values()].map(({ monom }) => {
      const eksponenti = [...monom.entries()]
        .map(([atom, e]) => atom.includes("(")
          ? atom.split("(")[0] + "^" + e
          : "^" + e)
        .sort().join(",");
      return "CLAN[" + eksponenti + "]";
    }).sort();
    return obrasci;
  }
  const out: string[] = [];
  const obidji = (x: Cvor) => {
    if (x.vrsta === "operator") { out.push(x.op); x.djeca.forEach(obidji); }
    else if (x.vrsta === "funkcija") {
      out.push("F:" + x.naziv); x.argumenti.forEach(obidji);
    } else out.push(x.vrsta === "broj" ? "NUM" : "VAR");
  };
  obidji(kanon);
  return out;
}

function normalnaFormula(f: string): NormalnaFormula {
  const stablo = parsirajFormulu(pripremiZapisFormule(f));
  return {
    izvorna: f,
    zapis: kanonskiZapisFormule2(f),
    zapisPreimenovano: kanonskiZapisFormule2(f, true),
    cvorova: stablo ? brojCvorova(stablo) : 0,
    konstante: konstanteFormule(f),
    dogadjaji: stablo ? dogadjajiFormule(stablo) : [],
  };
}

// --- priprema rada i kohorte ---

interface NormalanRad {
  kodTekst: string;
  tokeni: string[];
  shingle: Set<string>;
  kostur: string[];
  kosturGrami: Set<string>;
  konstanteKoda: Konstanta[];
  formule: NormalnaFormula[];
  konstanteFormula: Konstanta[];
  dogadjajiFormula: string[];
  gramiFormula: Set<string>;
}

function normalanRad(rad: KodFormuleRada): NormalanRad {
  const blokovi: string[] = [];
  if (typeof rad.kod === "string") blokovi.push(rad.kod);
  else if (Array.isArray(rad.kod)) blokovi.push(...rad.kod);
  if (!blokovi.length && rad.tekst) blokovi.push(...blokoviKoda(rad.tekst));
  const kodTekst = blokovi.join("\n");
  const tokeni = kodTekst.trim() ? normaliziraniTokeniKoda(kodTekst) : [];
  const formuleSirove = rad.formule ??
    (rad.tekst ? formuleIzTeksta2(rad.tekst) : []);
  const formule = formuleSirove.map(normalnaFormula).filter((f) => f.zapis);
  const konstanteFormula: Konstanta[] = [];
  const vidjene = new Set<string>();
  for (const f of formule) {
    for (const k of f.konstante) {
      if (!vidjene.has(k.kljuc)) { vidjene.add(k.kljuc); konstanteFormula.push(k); }
    }
  }
  // Kostur po funkciji, funkcije sortirane po dogadjajima:
  // premjestena funkcija ne mijenja kostur ni grame.
  const dijeloviKostura: string[][] = [[]];
  for (const d of kosturKoda(tokeni)) {
    if (d === "KRAJ") dijeloviKostura.push([]);
    else dijeloviKostura[dijeloviKostura.length - 1].push(d);
  }
  const sortiraniDijelovi = dijeloviKostura
    .filter((d) => d.length)
    .sort((x, y) => y.length - x.length || x.join(" ").localeCompare(y.join(" ")));
  const kostur = sortiraniDijelovi.flat();
  const dogadjajiFormula = formule.flatMap((f) => [...f.dogadjaji, "KORAK"]);
  return {
    kodTekst,
    tokeni,
    shingle: shingleNormaliziranogKoda(tokeni),
    kostur,
    kosturGrami: new Set(sortiraniDijelovi.flatMap((d) => [...ngrami(d, 4)])),
    konstanteKoda: kodTekst.trim() ? konstanteKoda(kodTekst) : [],
    formule,
    konstanteFormula,
    dogadjajiFormula,
    gramiFormula: ngrami(dogadjajiFormula, 4),
  };
}

interface Ucestalost {
  tezinaShingle: (s: string) => number;
  tezinaKonstante: (kljuc: string) => number;
  tezinaFormule: (zapisPreimenovano: string) => number;
  tezinaGramaFormule: (gram: string) => number;
  velicina: number;
}

const predmemorijaKohorte = new WeakMap<KodFormuleRada[], Ucestalost>();

function ucestalostIzKohorte(kohorta: KodFormuleRada[] | undefined): Ucestalost {
  if (kohorta) {
    const spremljena = predmemorijaKohorte.get(kohorta);
    if (spremljena) return spremljena;
  }
  const izracunata = izracunajUcestalost(kohorta);
  if (kohorta) predmemorijaKohorte.set(kohorta, izracunata);
  return izracunata;
}

function izracunajUcestalost(kohorta: KodFormuleRada[] | undefined): Ucestalost {
  if (!kohorta || kohorta.length < 5) {
    return {
      tezinaShingle: () => 1, tezinaKonstante: () => 1,
      tezinaFormule: () => 1, tezinaGramaFormule: () => 1,
      velicina: kohorta?.length ?? 0,
    };
  }
  const dfShingle = new Map<string, number>();
  const dfKonstante = new Map<string, number>();
  const dfFormule = new Map<string, number>();
  const dfGrami = new Map<string, number>();
  for (const rad of kohorta) {
    const n = normalanRad(rad);
    for (const s of n.shingle) dfShingle.set(s, (dfShingle.get(s) ?? 0) + 1);
    for (const k of [...n.konstanteKoda, ...n.konstanteFormula]) {
      dfKonstante.set(k.kljuc, (dfKonstante.get(k.kljuc) ?? 0) + 1);
    }
    const zapisi = new Set(n.formule.map((f) => f.zapisPreimenovano));
    for (const z of zapisi) dfFormule.set(z, (dfFormule.get(z) ?? 0) + 1);
    for (const g of n.gramiFormula) dfGrami.set(g, (dfGrami.get(g) ?? 0) + 1);
  }
  const n = kohorta.length;
  const tezina = (df: number) => df === 0 ? 1
    : Math.max(0.1, Math.min(1,
        Math.log((n + 1) / (df + 1)) / Math.log(n + 1) * 1.7));
  return {
    velicina: n,
    tezinaShingle: (s) => tezina(dfShingle.get(s) ?? 0),
    tezinaKonstante: (k) => tezina(dfKonstante.get(k) ?? 0),
    tezinaFormule: (z) => tezina(dfFormule.get(z) ?? 0),
    tezinaGramaFormule: (g) => tezina(dfGrami.get(g) ?? 0),
  };
}

// Ponderirani F1 dvaju skupova kljuceva.
function ponderiraniF1(
  a: Set<string>, b: Set<string>, tezina: (k: string) => number,
): { ocjena: number; zajednickih: number } {
  let zajednicka = 0, ukupnaA = 0, ukupnaB = 0, zajednickih = 0;
  for (const k of a) {
    ukupnaA += tezina(k);
    if (b.has(k)) { zajednicka += tezina(k); zajednickih++; }
  }
  for (const k of b) ukupnaB += tezina(k);
  return {
    ocjena: ukupnaA + ukupnaB ? (2 * zajednicka) / (ukupnaA + ukupnaB) : 0,
    zajednickih,
  };
}

function usporediKonstante(
  a: Konstanta[], b: Konstanta[],
  iskljucene: Set<string>, u: Ucestalost,
): { ocjena: number; uparene: Konstanta[]; uparenaTezina: number } {
  const filtriraj = (niz: Konstanta[]) =>
    niz.filter((k) => !iskljucene.has(k.kljuc));
  const A = filtriraj(a), B = filtriraj(b);
  const tezina = (k: Konstanta) => k.tezina * u.tezinaKonstante(k.kljuc);
  const kljuceviB = new Map(B.map((k) => [k.kljuc, k]));
  const uparene = A.filter((k) => kljuceviB.has(k.kljuc));
  const uparenaTezina = uparene.reduce(
    (z, k) => z + Math.min(tezina(k), tezina(kljuceviB.get(k.kljuc)!)), 0);
  const ukupna = A.reduce((z, k) => z + tezina(k), 0) +
    B.reduce((z, k) => z + tezina(k), 0);
  return {
    ocjena: ukupna ? (2 * uparenaTezina) / ukupna : 0,
    uparene, uparenaTezina,
  };
}

// --- signali ---

function signalOtisaka(
  a: NormalanRad, b: NormalanRad,
  predlozakShingle: Set<string>, u: Ucestalost,
): SignalKoda {
  const A = new Set([...a.shingle].filter((s) => !predlozakShingle.has(s)));
  const B = new Set([...b.shingle].filter((s) => !predlozakShingle.has(s)));
  const tokena = Math.min(
    a.tokeni.filter((t) => t !== "KRAJ-FUNKCIJE").length,
    b.tokeni.filter((t) => t !== "KRAJ-FUNKCIJE").length);
  if (Math.min(A.size, B.size) < 8 || tokena < 30) {
    return {
      naziv: "kod-otisci", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo koda izvan predloska za otiske, kratak isjecak ne nosi signal.",
      dokazi: [`tokena izvan predloska: ${tokena}, shinglea: ${A.size} i ${B.size}`],
    };
  }
  const f1 = ponderiraniF1(A, B, u.tezinaShingle);
  const slijed = najduljiZajednickiSlijed(a.tokeni, b.tokeni);
  // Zajednicki shingle koji ima cijela kohorta (pocetni kod koji
  // nije dan kao predlozak) ne dokazuje nista: ocjena se mnozi
  // prosjecnom rijetkoscu zajednickih shinglea.
  const zajednicki = [...A].filter((x) => B.has(x));
  const rijetkost = zajednicki.length
    ? zajednicki.reduce((z, x) => z + u.tezinaShingle(x), 0) / zajednicki.length
    : 1;
  // Najdulji slijed smije samo pojacati shingle ocjenu, ne nositi
  // je sam: zajednicki predlozak daje dug slijed i postenim radovima.
  const ocjena = f1.ocjena * (0.85 + 0.15 * Math.min(1, slijed / 30)) *
    (0.35 + 0.65 * rijetkost);
  const jak = ocjena >= 0.55 && f1.zajednickih >= 10;
  return {
    naziv: "kod-otisci", dostupan: true, ocjena: zaokruzi(ocjena), jak,
    razlog: jak
      ? "Normalizirani tokeni podudaraju se i nakon preimenovanja, komentara i ekvivalentnih konstrukcija."
      : "Slijed tokena ne podudara se iznad onoga sto daje isti zadatak.",
    dokazi: [
      `zajednickih shinglea ${f1.zajednickih} od ${A.size} i ${B.size}, najdulji zajednicki slijed ${slijed} tokena`,
    ],
  };
}

function signalStrukture(
  a: NormalanRad, b: NormalanRad, predlozakGrami: Set<string>,
): SignalKoda {
  const A = new Set([...a.kosturGrami].filter((g) => !predlozakGrami.has(g)));
  const B = new Set([...b.kosturGrami].filter((g) => !predlozakGrami.has(g)));
  const dogadjaja = Math.min(a.kostur.length, b.kostur.length);
  if (dogadjaja < 14 || Math.min(A.size, B.size) < 6) {
    return {
      naziv: "kod-struktura", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo dogadjaja kostura, jednostavan zadatak ima isti kostur za sve.",
      dokazi: [`dogadjaja kostura: ${dogadjaja}`],
    };
  }
  const f1 = ponderiraniF1(A, B, () => 1);
  const kosturA = a.kostur;
  const kosturB = b.kostur;
  const lcs = (2 * lcsDuljina(kosturA, kosturB)) / (kosturA.length + kosturB.length);
  const ocjena = 0.6 * f1.ocjena + 0.4 * lcs;
  const jak = ocjena >= 0.78 && f1.zajednickih >= 8;
  return {
    naziv: "kod-struktura", dostupan: true, ocjena: zaokruzi(ocjena), jak,
    razlog: jak
      ? "Kostur upravljanja podudara se korak po korak, i kad su izrazi prepisani drugim operatorima."
      : "Kostur upravljanja ne podudara se iznad oblika koji daje isti zadatak.",
    dokazi: [
      `dogadjaja ${kosturA.length} i ${kosturB.length}, zajednickih cetverograma ${f1.zajednickih} od ${A.size} i ${B.size}`,
    ],
  };
}

function signalKonstantiKoda(
  a: NormalanRad, b: NormalanRad,
  iskljucene: Set<string>, u: Ucestalost,
): SignalKoda {
  const v = usporediKonstante(a.konstanteKoda, b.konstanteKoda, iskljucene, u);
  const prepoznatljive = v.uparene.filter((k) => k.tezina >= 0.55);
  const ostaloA = a.konstanteKoda.filter((k) => !iskljucene.has(k.kljuc)).length;
  const ostaloB = b.konstanteKoda.filter((k) => !iskljucene.has(k.kljuc)).length;
  if (Math.min(ostaloA, ostaloB) < 3) {
    return {
      naziv: "kod-konstante", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo konstanti i stringova u kodu za signal.",
      dokazi: [],
    };
  }
  const jak = v.ocjena >= 0.5 && prepoznatljive.length >= 3;
  return {
    naziv: "kod-konstante", dostupan: true,
    // Jedna zajednicka konstanta ne smije dati punu ocjenu.
    ocjena: zaokruzi(v.ocjena * Math.min(1, v.uparenaTezina / 2.5)), jak,
    razlog: jak
      ? "Prepoznatljive konstante i stringovi podudaraju se, preimenovanje varijabli to ne brise."
      : "Konstante i stringovi ne podudaraju se iznad uobicajenih vrijednosti zadatka.",
    dokazi: v.uparene.length
      ? [`zajednicke konstante: ${v.uparene.slice(0, 8).map((k) => k.prikaz).join(", ")}`]
      : ["nema zajednickih konstanti izvan uobicajenih"],
  };
}

function signalSlijedaFormula(
  a: NormalanRad, b: NormalanRad,
  predlozakZapisi: Set<string>, u: Ucestalost,
): SignalKoda {
  const filtriraj = (niz: NormalnaFormula[]) =>
    niz.filter((f) => !predlozakZapisi.has(f.zapisPreimenovano));
  const A = filtriraj(a.formule), B = filtriraj(b.formule);
  if (Math.min(A.length, B.length) < 2) {
    return {
      naziv: "formule-slijed", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo formula izvan predloska, jedna poznata formula nije signal.",
      dokazi: [`formula izvan predloska: ${A.length} i ${B.length}`],
    };
  }
  const tezinaFormule = (f: NormalnaFormula) =>
    Math.min(1, f.cvorova / 9) * u.tezinaFormule(f.zapisPreimenovano);
  // Pohlepno uparivanje po tocnosti zapisa, svaka formula jednom.
  const parovi: { i: number; j: number; bod: number }[] = [];
  A.forEach((fa, i) => {
    B.forEach((fb, j) => {
      const bod = fa.zapis === fb.zapis ? 1
        : fa.zapisPreimenovano === fb.zapisPreimenovano ? 0.9 : 0;
      if (bod > 0) parovi.push({ i, j, bod });
    });
  });
  parovi.sort((x, y) => y.bod - x.bod);
  const koristeniA = new Set<number>(), koristeniB = new Set<number>();
  const upareni: { i: number; j: number; bod: number }[] = [];
  for (const p of parovi) {
    if (koristeniA.has(p.i) || koristeniB.has(p.j)) continue;
    koristeniA.add(p.i); koristeniB.add(p.j); upareni.push(p);
  }
  const uparenaTezina = upareni.reduce(
    (z, p) => z + p.bod * Math.min(tezinaFormule(A[p.i]), tezinaFormule(B[p.j])), 0);
  const ukupna = A.reduce((z, f) => z + tezinaFormule(f), 0) +
    B.reduce((z, f) => z + tezinaFormule(f), 0);
  const pokrivenost = ukupna ? (2 * uparenaTezina) / ukupna : 0;
  // Redoslijed: udio uparenih koji idu istim redom (LCS indeksa).
  const poRedu = [...upareni].sort((x, y) => x.i - y.i).map((p) => String(p.j));
  const sortirani = [...poRedu].sort((x, y) => Number(x) - Number(y));
  const redoslijed = upareni.length
    ? lcsDuljina(poRedu, sortirani) / upareni.length : 0;
  const rijetkost = upareni.length
    ? upareni.reduce((z, p) => z + u.tezinaFormule(A[p.i].zapisPreimenovano), 0) /
      upareni.length
    : 1;
  const ocjena = pokrivenost * (0.7 + 0.3 * redoslijed) *
    (0.35 + 0.65 * rijetkost);
  const netrivijalne = upareni.filter(
    (p) => Math.min(A[p.i].cvorova, B[p.j].cvorova) >= 5).length;
  const jak = ocjena >= 0.6 && netrivijalne >= 3;
  return {
    naziv: "formule-slijed", dostupan: true, ocjena: zaokruzi(ocjena), jak,
    razlog: jak
      ? "Slijed izvodjenja podudara se i nakon preimenovanja varijabli i drugog zapisa formula."
      : "Formule se ne podudaraju kao slijed iznad poznatih formula kolegija.",
    dokazi: [
      `upareno formula ${upareni.length} od ${A.length} i ${B.length}, od toga netrivijalnih ${netrivijalne}, istim redom ${Math.round(redoslijed * 100)} posto`,
      ...upareni.slice(0, 4).map((p) =>
        `${A[p.i].izvorna.slice(0, 60)} ~ ${B[p.j].izvorna.slice(0, 60)}`),
    ],
  };
}

function signalStruktureFormula(
  a: NormalanRad, b: NormalanRad,
  predlozakGrami: Set<string>, u: Ucestalost,
): SignalKoda {
  const A = new Set([...a.gramiFormula].filter((g) => !predlozakGrami.has(g)));
  const B = new Set([...b.gramiFormula].filter((g) => !predlozakGrami.has(g)));
  const koraka = Math.min(a.formule.length, b.formule.length);
  const dogadjaja = Math.min(a.dogadjajiFormula.length, b.dogadjajiFormula.length);
  if (koraka < 4 || dogadjaja < 16 || Math.min(A.size, B.size) < 6) {
    return {
      naziv: "formule-struktura", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo koraka izvodjenja, kratko izvodjenje ima isti kostur za sve.",
      dokazi: [`koraka: ${koraka}, dogadjaja: ${dogadjaja}`],
    };
  }
  const f1 = ponderiraniF1(A, B, u.tezinaGramaFormule);
  const zajednicki = [...A].filter((x) => B.has(x));
  const rijetkost = zajednicki.length
    ? zajednicki.reduce((z, x) => z + u.tezinaGramaFormule(x), 0) /
      zajednicki.length
    : 1;
  const lcs = (2 * lcsDuljina(a.dogadjajiFormula, b.dogadjajiFormula)) /
    (a.dogadjajiFormula.length + b.dogadjajiFormula.length);
  const ocjena = (0.6 * f1.ocjena + 0.4 * lcs) * (0.7 + 0.3 * rijetkost);
  const jak = ocjena >= 0.75 && f1.zajednickih >= 8;
  return {
    naziv: "formule-struktura", dostupan: true,
    ocjena: zaokruzi(ocjena), jak,
    razlog: jak
      ? "Kostur izvodjenja podudara se korak po korak, bez obzira na oznake i koeficijente."
      : "Kostur izvodjenja ne podudara se iznad zadanog standardnog postupka.",
    dokazi: [
      `koraka ${a.formule.length} i ${b.formule.length}, zajednickih cetverograma ${f1.zajednickih} od ${A.size} i ${B.size}`,
    ],
  };
}

function signalKonstantiFormula(
  a: NormalanRad, b: NormalanRad,
  iskljucene: Set<string>, u: Ucestalost,
): SignalKoda {
  const v = usporediKonstante(
    a.konstanteFormula, b.konstanteFormula, iskljucene, u);
  const prepoznatljive = v.uparene.filter((k) => k.tezina >= 0.55);
  const ostaloA = a.konstanteFormula.filter((k) => !iskljucene.has(k.kljuc)).length;
  const ostaloB = b.konstanteFormula.filter((k) => !iskljucene.has(k.kljuc)).length;
  if (Math.min(ostaloA, ostaloB) < 3) {
    return {
      naziv: "formule-konstante", dostupan: false, ocjena: 0, jak: false,
      razlog: "Premalo brojcanih konstanti u formulama za signal.",
      dokazi: [],
    };
  }
  const jak = v.ocjena >= 0.5 && prepoznatljive.length >= 3;
  return {
    naziv: "formule-konstante", dostupan: true,
    ocjena: zaokruzi(v.ocjena * Math.min(1, v.uparenaTezina / 2.5)), jak,
    razlog: jak
      ? "Rijetke konstante u formulama podudaraju se neovisno o oznakama varijabli."
      : "Konstante formula ne podudaraju se iznad uobicajenih vrijednosti.",
    dokazi: v.uparene.length
      ? [`zajednicke konstante formula: ${v.uparene.slice(0, 8).map((k) => k.prikaz).join(", ")}`]
      : ["nema zajednickih rijetkih konstanti formula"],
  };
}

// --- glavna usporedba ---

export function usporediKodFormule(
  a: KodFormuleRada, b: KodFormuleRada, opcije: OpcijeKodaFormula = {},
): IzvjestajKodaFormula {
  const u = ucestalostIzKohorte(opcije.kohorta);
  const A = normalanRad(a), B = normalanRad(b);
  const predlozak = normalanRad({
    kod: opcije.predlozakKod,
    formule: opcije.predlozakFormule,
  });
  const predlozakShingle = predlozak.shingle;
  const predlozakGrami = predlozak.kosturGrami;
  const predlozakZapisi = new Set(
    predlozak.formule.map((f) => f.zapisPreimenovano));
  const iskljuceneKonstante = new Set(
    [...predlozak.konstanteKoda, ...predlozak.konstanteFormula]
      .map((k) => k.kljuc));

  const iskljuceno: string[] = [];
  if (predlozakShingle.size) {
    iskljuceno.push(`predlozak koda: ${predlozakShingle.size} shinglea izbaceno prije bodovanja`);
  }
  if (predlozakZapisi.size) {
    iskljuceno.push(`predlozak formula: ${predlozakZapisi.size} formula izbaceno prije bodovanja`);
  }
  if (u.velicina >= 5) {
    iskljuceno.push(`kohorta od ${u.velicina} radova: cesti shingle, konstante i formule nose manju tezinu`);
  }

  const signali = [
    signalOtisaka(A, B, predlozakShingle, u),
    signalStrukture(A, B, predlozakGrami),
    signalKonstantiKoda(A, B, iskljuceneKonstante, u),
    signalSlijedaFormula(A, B, predlozakZapisi, u),
    signalStruktureFormula(A, B, predlozak.gramiFormula, u),
    signalKonstantiFormula(A, B, iskljuceneKonstante, u),
  ];
  const tezine: Record<NazivSignalaKoda, number> = {
    "kod-otisci": 0.27, "kod-struktura": 0.13, "kod-konstante": 0.18,
    "formule-slijed": 0.22, "formule-struktura": 0.12,
    "formule-konstante": 0.08,
  };
  const dostupni = signali.filter((s) => s.dostupan);
  const zbrojTezina = dostupni.reduce((z, s) => z + tezine[s.naziv], 0);
  const ukupna = zbrojTezina
    ? dostupni.reduce((z, s) => z + s.ocjena * tezine[s.naziv], 0) / zbrojTezina
    : 0;
  const jaki = signali.filter((s) => s.jak).map((s) => s.naziv);
  const sadrzajni: NazivSignalaKoda[] = [
    "kod-otisci", "kod-konstante", "formule-slijed", "formule-konstante",
  ];
  const imaSadrzajni = jaki.some((n) => sadrzajni.includes(n));
  const dovoljno = dostupni.length > 0;

  // Konstante su potvrdni signal: same ne dizu razinu, jer mogu
  // biti zadane u tekstu zadatka. Vrijede tek uz drugi signal.
  const jakiBezKonstanti = jaki.filter(
    (n) => n !== "kod-konstante" && n !== "formule-konstante");
  let razina: IzvjestajKodaFormula["razina"] = "niska";
  if (dovoljno && jaki.length >= 2 && imaSadrzajni) {
    razina = "visoka";
  } else if (dovoljno && (jakiBezKonstanti.length === 1 ||
             (ukupna >= 0.5 && dostupni.length >= 2))) {
    razina = "srednja";
  }

  return {
    razina,
    ukupnaOcjena: zaokruzi(ukupna),
    jakiSignali: jaki,
    signali,
    iskljuceno,
    dovoljnoPodataka: dovoljno,
    napomena: !dovoljno
      ? "Nema dovoljno koda ni formula za usporedbu. Niska razina ovdje znaci da signal nije dostupan, ne da je rad izvoran."
      : razina === "visoka"
        ? "Kod ili formule podudaraju se u najmanje dva neovisna signala. To je razlog za provjeru izvora i razgovor sa studentom, ne ocjena krivnje."
        : razina === "srednja"
          ? "Jedan signal koda ili formula odskace. Provjerite predlozak zadatka i deklaraciju izvora prije bilo kakvog zakljucka."
          : jaki.length
            ? "Zajednicke konstante bez drugog signala mogu biti zadane u zadatku, pa razina ostaje niska. Konstante vrijede tek uz otiske, strukturu ili slijed formula."
            : "Kod i formule ne podudaraju se iznad onoga sto daje isti zadatak, predlozak i poznate formule.",
    granice: [...GRANICE_KODA_FORMULA],
  };
}

export function tekstIzvjestajaKodaFormula(
  izvjestaj: IzvjestajKodaFormula,
): string {
  const retci = [
    `Razina slicnosti koda i formula: ${izvjestaj.razina} (ukupno ${Math.round(izvjestaj.ukupnaOcjena * 100)} posto). Slicnost nije ocjena krivnje.`,
    izvjestaj.napomena,
  ];
  for (const s of izvjestaj.signali) {
    retci.push(`${s.naziv}: ${s.dostupan ? Math.round(s.ocjena * 100) + " posto" : "nije dostupan"}${s.jak ? ", jak signal" : ""}. ${s.razlog}`);
    for (const d of s.dokazi.slice(0, 4)) retci.push(`  ${d}`);
  }
  if (izvjestaj.iskljuceno.length) {
    retci.push("Iskljuceno prije bodovanja: " + izvjestaj.iskljuceno.join("; "));
  }
  return retci.join("\n");
}
