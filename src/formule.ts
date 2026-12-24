// Matematičke formule, izvan produkcije. Šesti krug.
//
// Dosadašnja usporedba formula (citati.ts) normalizira znakove, ali
// b + a i a + b nisu ista formula, preimenovane varijable lome
// podudaranje, a LaTeX, Unicode i OCR oblik iste formule izgledaju
// različito. Ovaj modul parsira formulu u stablo, kanonizira ga
// (komutativni operatori se sortiraju, konstante skupljaju, oduzimanje
// i dijeljenje svode se na zbrajanje i množenje s inverzom), pa
// uspoređuje točno, uz preimenovanje varijabli i po podstablima.
// Ista formula u svakom udžbeniku nije plagijat: signal vrijedi samo
// uz tekst, rijetke konstante i slijed izvođenja. Nastavnik odlučuje.

export type Cvor =
  | { vrsta: "broj"; vrijednost: number }
  | { vrsta: "varijabla"; naziv: string }
  | { vrsta: "funkcija"; naziv: string; argumenti: Cvor[] }
  | { vrsta: "operator"; op: string; djeca: Cvor[] };

const GRCKA: Record<string, string> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε",
  zeta: "ζ", eta: "η", theta: "θ", lambda: "λ", mu: "μ", nu: "ν",
  xi: "ξ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ",
  chi: "χ", psi: "ψ", omega: "ω", infty: "∞", partial: "∂",
};

const FUNKCIJE = new Set([
  "sin", "cos", "tan", "cot", "arcsin", "arccos", "arctan", "sinh",
  "cosh", "tanh", "log", "ln", "exp", "sqrt", "abs", "min", "max",
  "lim", "sum", "prod", "int", "det", "gcd", "lcm",
]);

// LaTeX i Unicode u zajednički oblik prije parsiranja. OCR inačice:
// znak množenja x između brojeva, minus kao crtica, eksponent bez ^.
// Uravnotežena skupina u vitičastim zagradama od položaja otvaranja.
function skupina(s: string, od: number): { sadrzaj: string; kraj: number } | null {
  if (s[od] !== "{") return null;
  let dubina = 0;
  for (let i = od; i < s.length; i++) {
    if (s[i] === "{") dubina++;
    else if (s[i] === "}") {
      dubina--;
      if (dubina === 0) return { sadrzaj: s.slice(od + 1, i), kraj: i + 1 };
    }
  }
  return null;
}

// \frac i \sqrt s ugniježđenim zagradama, npr. kvadratna formula
// \frac{-b + \sqrt{b^2 - 4ac}}{2a}, gdje regex bez ugniježđenja puca.
function obradiFracSqrt(s: string): string {
  for (;;) {
    const m = /\\(dfrac|tfrac|frac|sqrt)\s*/.exec(s);
    if (!m) return s;
    let pos = m.index + m[0].length;
    let korijen = "";
    if (m[1] === "sqrt" && s[pos] === "[") {
      const zatvori = s.indexOf("]", pos);
      if (zatvori === -1) return s;
      korijen = s.slice(pos + 1, zatvori);
      pos = zatvori + 1;
      while (s[pos] === " ") pos++;
    }
    const prva = skupina(s, pos);
    if (!prva) return s.replace(m[0], " ");
    if (m[1] === "sqrt") {
      const zamjena = korijen
        ? `((${prva.sadrzaj})^(1/(${korijen})))`
        : `sqrt(${prva.sadrzaj})`;
      s = s.slice(0, m.index) + zamjena + s.slice(prva.kraj);
    } else {
      let pos2 = prva.kraj;
      while (s[pos2] === " ") pos2++;
      const druga = skupina(s, pos2);
      if (!druga) return s.replace(m[0], " ");
      s = s.slice(0, m.index) +
        `((${prva.sadrzaj})/(${druga.sadrzaj}))` + s.slice(druga.kraj);
    }
  }
}

export function pripremiFormulu(f: string): string {
  let s = obradiFracSqrt(f.replace(/\$\$?/g, " "))
    .replace(/\\left|\\right|\\displaystyle|\\text\{[^}]*\}|\\mathrm\{([^}]*)\}/g,
      (_m, g1) => g1 ?? " ")
    .replace(/\\(sum|prod|int|lim)\b/g, "$1")
    .replace(/\\([a-zA-Z]+)/g, (_m, n: string) =>
      GRCKA[n] ?? (FUNKCIJE.has(n) ? n : " " + n + " "))
    .replace(/[{}]/g, (c) => c === "{" ? "(" : ")")
    .replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/≠/g, "!=")
    .replace(/≈/g, "~=").replace(/·|×|∙/g, "*").replace(/÷/g, "/")
    .replace(/−|–|—/g, "-").replace(/√/g, "sqrt")
    .replace(/∑/g, "sum").replace(/∏/g, "prod").replace(/∫/g, "int")
    .replace(/∞/g, "∞").replace(/∂/g, "∂")
    .replace(/(\d),(\d)/g, "$1.$2")
    // OCR: slovo x kao množenje između brojeva ili varijabli.
    .replace(/(\d)\s*x\s*(\d)/g, "$1*$2")
    .replace(/\s+/g, " ")
    .trim();
  // Indeksi: x_1, x_i, a_{n+1} postaju varijabla x1, xi, an+1.
  s = s.replace(/([A-Za-zα-ωΑ-Ω])_\(([^)]*)\)/g, "$1$2")
       .replace(/([A-Za-zα-ωΑ-Ω])_([A-Za-z0-9]+)/g, "$1$2");
  return s;
}

interface Token { vrsta: string; vrijednost: string }

function tokeniziraj(s: string): Token[] {
  const tokeni: Token[] = [];
  const re = /\d+(?:\.\d+)?|[A-Za-z]+|[α-ωΑ-Ω∞∂]|<=|>=|!=|~=|[+\-*/^=<>(),|!]/g;
  for (const m of s.matchAll(re)) {
    const v = m[0];
    if (/^\d/.test(v)) tokeni.push({ vrsta: "broj", vrijednost: v });
    else if (/^[A-Za-z]+$/.test(v) && FUNKCIJE.has(v.toLowerCase())) {
      tokeni.push({ vrsta: "funkcija", vrijednost: v.toLowerCase() });
    } else if (/^[A-Za-zα-ωΑ-Ω∞∂]/.test(v)) {
      // Višeslovni naziv koji nije funkcija: svako slovo je varijabla,
      // osim naziva s indeksom (x1 je već spojeno u pripremi, ali
      // tokenizacija ga dijeli; spaja se dolje).
      for (const slovo of v) tokeni.push({ vrsta: "varijabla", vrijednost: slovo });
    } else tokeni.push({ vrsta: "operator", vrijednost: v });
  }
  // Spoji varijablu i broj koji je slijedi bez operatora u indeks,
  // ali samo kad broj ima jednu znamenku ili je iza slova u izvoru
  // bio indeks; ovdje se spaja uvijek, jer 2x ionako znači množenje
  // i obrađuje se kao implicitno množenje na razini parsera, a x2
  // je u seminarima gotovo uvijek x s indeksom 2.
  const spojeni: Token[] = [];
  for (const t of tokeni) {
    const zadnji = spojeni[spojeni.length - 1];
    if (t.vrsta === "broj" && zadnji?.vrsta === "varijabla" &&
        !/[eπ∞]/.test(zadnji.vrijednost)) {
      zadnji.vrijednost += t.vrijednost;
    } else spojeni.push({ ...t });
  }
  return spojeni;
}

// Parser s prednošću: relacija < zbrajanje < množenje (i implicitno)
// < potencija (desno asocijativna) < unarni minus < atom.
export function parsirajFormulu(f: string): Cvor | null {
  const tokeni = tokeniziraj(pripremiFormulu(f));
  if (!tokeni.length) return null;
  let pos = 0;
  const gledaj = () => tokeni[pos];
  const uzmi = () => tokeni[pos++];

  function relacija(): Cvor {
    let lijevo = zbrajanje();
    while (gledaj() && ["=", "<", ">", "<=", ">=", "!=", "~="].includes(gledaj().vrijednost)) {
      const op = uzmi().vrijednost;
      lijevo = { vrsta: "operator", op, djeca: [lijevo, zbrajanje()] };
    }
    return lijevo;
  }
  function zbrajanje(): Cvor {
    let lijevo = mnozenje();
    while (gledaj() && (gledaj().vrijednost === "+" || gledaj().vrijednost === "-")) {
      const op = uzmi().vrijednost;
      const desno = mnozenje();
      lijevo = op === "+"
        ? { vrsta: "operator", op: "+", djeca: [lijevo, desno] }
        : { vrsta: "operator", op: "+", djeca: [lijevo,
            { vrsta: "operator", op: "*", djeca: [{ vrsta: "broj", vrijednost: -1 }, desno] }] };
    }
    return lijevo;
  }
  function mnozenje(): Cvor {
    let lijevo = potencija();
    for (;;) {
      const t = gledaj();
      if (!t) break;
      if (t.vrijednost === "*" || t.vrijednost === "/") {
        const op = uzmi().vrijednost;
        const desno = potencija();
        lijevo = op === "*"
          ? { vrsta: "operator", op: "*", djeca: [lijevo, desno] }
          : { vrsta: "operator", op: "*", djeca: [lijevo,
              { vrsta: "operator", op: "^", djeca: [desno, { vrsta: "broj", vrijednost: -1 }] }] };
      } else if (t.vrsta === "varijabla" || t.vrsta === "funkcija" ||
                 t.vrijednost === "(") {
        // Implicitno množenje: 2x, xy, 3(x+1), x sin y.
        lijevo = { vrsta: "operator", op: "*", djeca: [lijevo, potencija()] };
      } else break;
    }
    return lijevo;
  }
  function potencija(): Cvor {
    const baza = unarni();
    if (gledaj()?.vrijednost === "^") {
      uzmi();
      return { vrsta: "operator", op: "^", djeca: [baza, potencija()] };
    }
    return baza;
  }
  function unarni(): Cvor {
    if (gledaj()?.vrijednost === "-") {
      uzmi();
      return { vrsta: "operator", op: "*",
        djeca: [{ vrsta: "broj", vrijednost: -1 }, unarni()] };
    }
    if (gledaj()?.vrijednost === "+") { uzmi(); return unarni(); }
    return atom();
  }
  function atom(): Cvor {
    const t = uzmi();
    if (!t) return { vrsta: "broj", vrijednost: 0 };
    if (t.vrsta === "broj") return { vrsta: "broj", vrijednost: parseFloat(t.vrijednost) };
    if (t.vrsta === "funkcija") {
      const argumenti: Cvor[] = [];
      if (gledaj()?.vrijednost === "(") {
        uzmi();
        argumenti.push(relacija());
        while (gledaj()?.vrijednost === ",") { uzmi(); argumenti.push(relacija()); }
        if (gledaj()?.vrijednost === ")") uzmi();
      } else if (gledaj()) {
        argumenti.push(potencija());
      }
      return { vrsta: "funkcija", naziv: t.vrijednost, argumenti };
    }
    if (t.vrijednost === "(") {
      const unutra = relacija();
      if (gledaj()?.vrijednost === ")") uzmi();
      return unutra;
    }
    if (t.vrijednost === "|") {
      const unutra = relacija();
      if (gledaj()?.vrijednost === "|") uzmi();
      return { vrsta: "funkcija", naziv: "abs", argumenti: [unutra] };
    }
    return { vrsta: "varijabla", naziv: t.vrijednost };
  }

  const stablo = relacija();
  return stablo;
}

// Kanonizacija: spljošti + i *, sortiraj djecu komutativnih operatora,
// skupi numeričke konstante, makni neutralne elemente. Relacija se
// kanonizira tako da manja strana ide prva kod = i !=, a < se okreće
// u > po potrebi, pa a = b i b = a daju isti zapis.
export function kanoniziraj(c: Cvor): Cvor {
  if (c.vrsta === "broj" || c.vrsta === "varijabla") return c;
  if (c.vrsta === "funkcija") {
    return { ...c, argumenti: c.argumenti.map(kanoniziraj) };
  }
  const djeca = c.djeca.map(kanoniziraj);
  if (c.op === "+" || c.op === "*") {
    const spljostena: Cvor[] = [];
    for (const d of djeca) {
      if (d.vrsta === "operator" && d.op === c.op) spljostena.push(...d.djeca);
      else spljostena.push(d);
    }
    const brojevi = spljostena.filter((d) => d.vrsta === "broj") as
      Extract<Cvor, { vrsta: "broj" }>[];
    const ostali = spljostena.filter((d) => d.vrsta !== "broj");
    let konstanta = c.op === "+" ? 0 : 1;
    for (const b of brojevi) {
      konstanta = c.op === "+" ? konstanta + b.vrijednost
        : konstanta * b.vrijednost;
    }
    if (c.op === "*" && konstanta === 0) return { vrsta: "broj", vrijednost: 0 };
    const rezultat = [...ostali];
    const neutralan = c.op === "+" ? konstanta === 0 : konstanta === 1;
    if (!neutralan || !rezultat.length) {
      rezultat.push({ vrsta: "broj", vrijednost: konstanta });
    }
    rezultat.sort((a, b) => zapisCvora(a).localeCompare(zapisCvora(b)));
    if (rezultat.length === 1) return rezultat[0];
    return { vrsta: "operator", op: c.op, djeca: rezultat };
  }
  if (c.op === "=" || c.op === "!=") {
    const [a, b] = djeca;
    return zapisCvora(a) <= zapisCvora(b)
      ? { vrsta: "operator", op: c.op, djeca: [a, b] }
      : { vrsta: "operator", op: c.op, djeca: [b, a] };
  }
  if (c.op === "<" || c.op === "<=") {
    return { vrsta: "operator", op: c.op === "<" ? ">" : ">=",
      djeca: [djeca[1], djeca[0]] };
  }
  return { vrsta: "operator", op: c.op, djeca };
}

export function zapisCvora(c: Cvor): string {
  switch (c.vrsta) {
    case "broj": return "#" + (Math.round(c.vrijednost * 1e9) / 1e9);
    case "varijabla": return c.naziv;
    case "funkcija": return c.naziv + "(" + c.argumenti.map(zapisCvora).join(",") + ")";
    case "operator":
      return "(" + c.op + " " + c.djeca.map(zapisCvora).join(" ") + ")";
  }
}

export function kanonskiZapis(f: string): string {
  const stablo = parsirajFormulu(f);
  return stablo ? zapisCvora(kanoniziraj(stablo)) : "";
}

// Preimenovanje varijabli po redoslijedu pojavljivanja u kanonskom
// zapisu: E = m c^2 i Q = a b^2 postaju isti zapis. Konstante pi, e
// i ∞ se ne preimenuju.
const KONSTANTE = new Set(["π", "e", "∞"]);
export function zapisPreimenovano(f: string): string {
  const stablo = parsirajFormulu(f);
  if (!stablo) return "";
  const kanon = kanoniziraj(stablo);
  const mapa = new Map<string, string>();
  const preimenuj = (c: Cvor): Cvor => {
    if (c.vrsta === "varijabla") {
      if (KONSTANTE.has(c.naziv)) return c;
      if (!mapa.has(c.naziv)) mapa.set(c.naziv, "V" + (mapa.size + 1));
      return { vrsta: "varijabla", naziv: mapa.get(c.naziv)! };
    }
    if (c.vrsta === "funkcija") return { ...c, argumenti: c.argumenti.map(preimenuj) };
    if (c.vrsta === "operator") return { ...c, djeca: c.djeca.map(preimenuj) };
    return c;
  };
  return zapisCvora(preimenuj(kanon));
}

// Podstabla kao shingle: svaki čvor s djecom daje zapis, listovi se
// broje samo unutar roditelja. Jaccard podstabala mjeri djelomično
// podudaranje izvođenja, ne samo cijele formule.
export function podstabla(f: string, preimenovano = true): Set<string> {
  const zapis = preimenovano ? zapisPreimenovano(f) : kanonskiZapis(f);
  const out = new Set<string>();
  // Sva uravnotežena podstabla iz zapisa: svaki '(' s pripadajućim ')'.
  for (let i = 0; i < zapis.length; i++) {
    if (zapis[i] !== "(") continue;
    let dubina = 0;
    for (let j = i; j < zapis.length; j++) {
      if (zapis[j] === "(") dubina++;
      else if (zapis[j] === ")") {
        dubina--;
        if (dubina === 0) {
          const dio = zapis.slice(i, j + 1);
          if (dio.length >= 7) out.add(dio);
          break;
        }
      }
    }
  }
  if (zapis) out.add(zapis);
  return out;
}

export interface UsporedbaFormule2 {
  tocna: boolean;
  preimenovana: boolean;
  jaccardPodstabala: number;
  pokrivenostPodstabala: number;
  zapisA: string;
  zapisB: string;
}

export function usporediFormulu(a: string, b: string): UsporedbaFormule2 {
  const za = kanonskiZapis(a), zb = kanonskiZapis(b);
  const pa = podstabla(a), pb = podstabla(b);
  let presjek = 0;
  for (const s of pa) if (pb.has(s)) presjek++;
  const unija = pa.size + pb.size - presjek;
  return {
    tocna: za !== "" && za === zb,
    preimenovana: zapisPreimenovano(a) !== "" &&
      zapisPreimenovano(a) === zapisPreimenovano(b),
    jaccardPodstabala: unija ? Math.round(presjek / unija * 1000) / 1000 : 0,
    pokrivenostPodstabala: pa.size
      ? Math.round(presjek / pa.size * 1000) / 1000 : 0,
    zapisA: za, zapisB: zb,
  };
}

// Skup formula iz teksta: LaTeX blokovi i retci koji izgledaju kao
// formule. Usporedba skupova broji točne, preimenovane i djelomične,
// a rijetke konstante (brojevi koji nisu 0, 1, 2) dižu težinu.
export function formuleIzTeksta2(tekst: string): string[] {
  const out: string[] = [];
  for (const m of tekst.matchAll(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([^)]+?)\\\)/g)) {
    out.push((m[1] ?? m[2] ?? m[3] ?? m[4]).trim());
  }
  for (const redak of tekst.split(/\r?\n/)) {
    const r = redak.trim();
    if (r.includes("$") || r.length < 3) continue;
    const simboli = (r.match(/[=+\-*/^_<>≤≥∑∫√π∞±·×÷()[\]{}]/g) ?? []).length;
    const rijeci = r.split(/\s+/).filter((w) => /[a-zčćžšđ]{4,}/i.test(w));
    if (r.includes("=") && simboli >= 2 && rijeci.length <= 2) out.push(r);
  }
  return out;
}

export interface UsporedbaSkupaFormula {
  ukupnoA: number;
  ukupnoB: number;
  tocnih: number;
  preimenovanih: number;
  djelomicnih: number; // jaccard podstabala barem 0,5, nije točna
  // Ponderirani udio: točna 1, preimenovana 0,8, djelomična jaccard.
  udio: number;
}

export function usporediSkupFormula(a: string, b: string): UsporedbaSkupaFormula {
  const fa = formuleIzTeksta2(a), fb = formuleIzTeksta2(b);
  let tocnih = 0, preimenovanih = 0, djelomicnih = 0, zbroj = 0;
  for (const f of fa) {
    let najbolje = 0, vrsta = "";
    for (const g of fb) {
      const u = usporediFormulu(f, g);
      const bod = u.tocna ? 1 : u.preimenovana ? 0.8 : u.jaccardPodstabala;
      if (bod > najbolje) {
        najbolje = bod;
        vrsta = u.tocna ? "tocna" : u.preimenovana ? "preimenovana"
          : bod >= 0.5 ? "djelomicna" : "";
      }
    }
    zbroj += najbolje;
    if (vrsta === "tocna") tocnih++;
    else if (vrsta === "preimenovana") preimenovanih++;
    else if (vrsta === "djelomicna") djelomicnih++;
  }
  return {
    ukupnoA: fa.length, ukupnoB: fb.length,
    tocnih, preimenovanih, djelomicnih,
    udio: fa.length ? Math.round(zbroj / fa.length * 1000) / 1000 : 0,
  };
}
