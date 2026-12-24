// Programski kod i isječci, izvan produkcije. Šesti krug.
//
// Prepisivanje koda rijetko je doslovno: imena varijabli i funkcija
// mijenjaju se, komentari i uvlačenje nestaju, funkcije mijenjaju
// redoslijed, konstante se podešavaju. Tekstualni otisci to ne vide.
// Ovaj modul tokenizira kod, briše komentare, svodi identifikatore
// na ulogu (ID) i literale na vrstu (NUM, STR), pa uspoređuje
// tokenske shingle i funkcije po funkcije bez obzira na redoslijed.
// Isti zadatak riješen drugim algoritmom dijeli ključne riječi, ali
// ne i slijed tokena, pa pokrivenost ostaje niska. Uobičajeni okvir
// (importi, main kostur) izbacuje se iz shinglea. Sličnost koda nije
// plagijat: nastavnik odlučuje, student vidi isti izvještaj.

const KLJUCNE = new Set([
  // C obitelj, Java, C#, JS/TS, Go, Rust, PHP
  "if", "else", "for", "while", "do", "switch", "case", "default",
  "break", "continue", "return", "function", "func", "fn", "class",
  "struct", "interface", "enum", "public", "private", "protected",
  "static", "void", "int", "long", "short", "float", "double", "char",
  "bool", "boolean", "string", "var", "let", "const", "new", "delete",
  "this", "self", "super", "try", "catch", "finally", "throw", "throws",
  "import", "from", "package", "namespace", "using", "include",
  "extends", "implements", "abstract", "virtual", "override", "final",
  "async", "await", "yield", "typeof", "instanceof", "in", "of",
  "true", "false", "null", "nullptr", "none", "nil", "undefined",
  "and", "or", "not", "xor", "sizeof", "typedef", "template",
  "typename", "auto", "unsigned", "signed", "extern", "inline",
  "mut", "impl", "trait", "match", "when", "is", "as", "with",
  // Python i ostali
  "def", "lambda", "pass", "elif", "global", "nonlocal", "assert",
  "del", "raise", "print", "len", "range",
  // SQL i ostalo što se pojavljuje u seminarima
  "select", "where", "group", "order", "join", "insert", "update",
]);

export interface TokenKoda {
  vrsta: "kljucna" | "identifikator" | "broj" | "string" | "operator";
  vrijednost: string;
}

// Uklanja komentare izvan stringova: //, /* */, # (Python, shell),
// -- (SQL, Lua) i <!-- -->. Stringovi se čuvaju kao tokeni, jer
// njihov sadržaj zna biti prepisan, ali se kasnije svode na STR.
export function ukloniKomentareKoda(kod: string): string {
  let out = "";
  let i = 0;
  let uStringu: string | null = null;
  while (i < kod.length) {
    const c = kod[i], d = kod[i + 1] ?? "";
    if (uStringu) {
      out += c;
      if (c === "\\") { out += d; i += 2; continue; }
      if (c === uStringu) uStringu = null;
      i++; continue;
    }
    if (c === '"' || c === "'" || c === "`") { uStringu = c; out += c; i++; continue; }
    if (c === "/" && d === "/") {
      while (i < kod.length && kod[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && d === "*") {
      i += 2;
      while (i < kod.length && !(kod[i] === "*" && kod[i + 1] === "/")) i++;
      i += 2; out += " "; continue;
    }
    if (c === "#" && !/^\s*#\s*(include|define|pragma)/m.test(kod.slice(Math.max(0, i - 4), i + 12))) {
      while (i < kod.length && kod[i] !== "\n") i++;
      continue;
    }
    if (c === "-" && d === "-" && (kod[i + 2] === " " || kod[i + 2] === undefined)) {
      while (i < kod.length && kod[i] !== "\n") i++;
      continue;
    }
    if (kod.startsWith("<!--", i)) {
      const kraj = kod.indexOf("-->", i);
      i = kraj === -1 ? kod.length : kraj + 3;
      out += " "; continue;
    }
    out += c; i++;
  }
  return out;
}

export function tokenizirajKod(kod: string): TokenKoda[] {
  const cist = ukloniKomentareKoda(kod);
  const tokeni: TokenKoda[] = [];
  const re = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|[A-Za-z_À-ž$][\wÀ-ž$]*|===|!==|==|!=|<=|>=|&&|\|\||\+\+|--|\+=|-=|\*=|\/=|%=|->|=>|::|<<|>>|\*\*|\/\/|[{}()[\];,.:?+\-*/%=<>!&|^~]/g;
  for (const m of cist.matchAll(re)) {
    const v = m[0];
    if (/^["'`]/.test(v)) tokeni.push({ vrsta: "string", vrijednost: v });
    else if (/^\d/.test(v)) tokeni.push({ vrsta: "broj", vrijednost: v });
    else if (/^[A-Za-z_À-ž$]/.test(v)) {
      const nisko = v.toLowerCase();
      tokeni.push(KLJUCNE.has(nisko)
        ? { vrsta: "kljucna", vrijednost: nisko }
        : { vrsta: "identifikator", vrijednost: v });
    } else tokeni.push({ vrsta: "operator", vrijednost: v });
  }
  return tokeni;
}

// Strukturni slijed: identifikatori postaju ID, brojevi NUM, stringovi
// STR. Preimenovanje i promjena konstanti ne mijenjaju slijed.
// S opcijom imenovano identifikatori se mapiraju po prvom pojavljivanju
// (ID1, ID2...), pa se razlikuje uporaba dviju varijabli, ali redoslijed
// funkcija tada utječe na mapiranje; zato je zadano strukturno.
export function strukturniTokeni(
  kod: string,
  opcije: { imenovano?: boolean; zadrziBrojeve?: boolean } = {},
): string[] {
  const mapa = new Map<string, string>();
  return tokenizirajKod(kod).map((t) => {
    switch (t.vrsta) {
      case "identifikator": {
        if (!opcije.imenovano) return "ID";
        if (!mapa.has(t.vrijednost)) mapa.set(t.vrijednost, "ID" + (mapa.size + 1));
        return mapa.get(t.vrijednost)!;
      }
      case "broj": return opcije.zadrziBrojeve ? "NUM:" + t.vrijednost : "NUM";
      case "string": return "STR";
      default: return t.vrijednost;
    }
  });
}

// Shingle od k tokena. Shingle koji je samo uobičajeni okvir (importi,
// deklaracije bez tijela) izbacuje se, inače svaki program istog
// jezika dijeli kostur.
const OKVIR = new Set([
  "import", "from", "package", "using", "include", "namespace",
  "public", "class", "static", "void", "main", "ID", "(", ")", "{", "}",
  ";", ",", ".", "string", "[", "]",
]);

export function shingleKoda(tokeni: string[], k = 5): Set<string> {
  const out = new Set<string>();
  if (tokeni.length < k) {
    if (tokeni.length) out.add(tokeni.join(" "));
    return out;
  }
  for (let i = 0; i + k <= tokeni.length; i++) {
    const dio = tokeni.slice(i, i + k);
    if (dio.every((t) => OKVIR.has(t))) continue;
    out.add(dio.join(" "));
  }
  return out;
}

// Dijeli kod na funkcije po zagradama i po def u Pythonu. Grubo, ali
// dovoljno da premještena funkcija ostane jedna cjelina. Ako dijeljenje
// ne uspije, cijeli kod je jedna funkcija.
export function funkcijeKoda(kod: string): { naziv: string; tijelo: string }[] {
  const cist = ukloniKomentareKoda(kod);
  const funkcije: { naziv: string; tijelo: string }[] = [];
  // Python: def naziv(...): i uvučeno tijelo.
  const pyRe = /^([ \t]*)def\s+(\w+)\s*\([^)]*\)\s*(?:->[^:]*)?:\s*$/gm;
  let m: RegExpExecArray | null;
  const pyPocetci: { naziv: string; od: number; uvucenje: number }[] = [];
  while ((m = pyRe.exec(cist))) {
    pyPocetci.push({ naziv: m[2], od: m.index, uvucenje: m[1].length });
  }
  if (pyPocetci.length) {
    const retci = cist.split("\n");
    let pozicija = 0;
    const pozicijeRedaka = retci.map((r) => { const p = pozicija; pozicija += r.length + 1; return p; });
    for (const f of pyPocetci) {
      const startRedak = pozicijeRedaka.findIndex((p) => p >= f.od);
      let kraj = retci.length;
      for (let i = startRedak + 1; i < retci.length; i++) {
        if (!retci[i].trim()) continue;
        const uv = retci[i].match(/^[ \t]*/)![0].length;
        if (uv <= f.uvucenje) { kraj = i; break; }
      }
      funkcije.push({ naziv: f.naziv, tijelo: retci.slice(startRedak, kraj).join("\n") });
    }
    return funkcije;
  }
  // Vitičaste zagrade: naziv(...) { ... } na dubini 0 ili 1.
  const re = /(?:function\s+|func\s+|fn\s+)?([A-Za-z_]\w*)\s*\([^;{}]*\)\s*(?:throws[^{]+)?\{/g;
  while ((m = re.exec(cist))) {
    const naziv = m[1];
    if (["if", "for", "while", "switch", "catch", "return"].includes(naziv)) continue;
    let dubina = 1;
    let i = re.lastIndex;
    while (i < cist.length && dubina > 0) {
      if (cist[i] === "{") dubina++;
      else if (cist[i] === "}") dubina--;
      i++;
    }
    funkcije.push({ naziv, tijelo: cist.slice(m.index, i) });
    re.lastIndex = i;
  }
  if (!funkcije.length && cist.trim()) {
    funkcije.push({ naziv: "(cijeli kod)", tijelo: cist });
  }
  return funkcije;
}

export interface UsporedbaKoda {
  // Udio shinglea rada pronađenih u izvoru, strukturno.
  pokrivenost: number;
  jaccard: number;
  // Isto uz zadržane brojeve: promjena konstanti spušta ovaj broj.
  pokrivenostSBrojevima: number;
  funkcije: {
    nazivA: string; nazivB: string; pokrivenost: number; tokena: number;
  }[];
  // Udio tokena rada u funkcijama s pokrivenosti barem 0,6.
  udioPreuzetihFunkcija: number;
  tokenaA: number;
  tokenaB: number;
  zastavica: boolean;
  napomena: string;
}

function pokrivenostShinglea(a: Set<string>, b: Set<string>) {
  let presjek = 0;
  for (const s of a) if (b.has(s)) presjek++;
  const unija = a.size + b.size - presjek;
  return {
    pokrivenost: a.size ? presjek / a.size : 0,
    jaccard: unija ? presjek / unija : 0,
  };
}

export function usporediKod(rad: string, izvor: string): UsporedbaKoda {
  const tokA = strukturniTokeni(rad);
  const tokB = strukturniTokeni(izvor);
  const glavna = pokrivenostShinglea(shingleKoda(tokA), shingleKoda(tokB));
  const sBrojevima = pokrivenostShinglea(
    shingleKoda(strukturniTokeni(rad, { zadrziBrojeve: true })),
    shingleKoda(strukturniTokeni(izvor, { zadrziBrojeve: true })));

  const funkA = funkcijeKoda(rad);
  const funkB = funkcijeKoda(izvor);
  const shingleB = funkB.map((f) => shingleKoda(strukturniTokeni(f.tijelo)));
  let preuzetihTokena = 0;
  const funkcije = funkA.map((f) => {
    const tok = strukturniTokeni(f.tijelo);
    const sh = shingleKoda(tok);
    let najbolja = 0, najboljiIndeks = -1;
    shingleB.forEach((sb, j) => {
      const p = pokrivenostShinglea(sh, sb).pokrivenost;
      if (p > najbolja) { najbolja = p; najboljiIndeks = j; }
    });
    if (najbolja >= 0.6) preuzetihTokena += tok.length;
    return {
      nazivA: f.naziv,
      nazivB: najboljiIndeks >= 0 ? funkB[najboljiIndeks].naziv : "",
      pokrivenost: Math.round(najbolja * 1000) / 1000,
      tokena: tok.length,
    };
  });

  return {
    pokrivenost: Math.round(glavna.pokrivenost * 1000) / 1000,
    jaccard: Math.round(glavna.jaccard * 1000) / 1000,
    pokrivenostSBrojevima: Math.round(sBrojevima.pokrivenost * 1000) / 1000,
    funkcije,
    udioPreuzetihFunkcija: tokA.length
      ? Math.round(preuzetihTokena / tokA.length * 1000) / 1000 : 0,
    tokenaA: tokA.length,
    tokenaB: tokB.length,
    zastavica: glavna.pokrivenost >= 0.5 || preuzetihTokena / Math.max(1, tokA.length) >= 0.4,
    napomena: "Sličnost koda nije plagijat. Isti zadatak i isti algoritam daju sličan kod. Nastavnik odlučuje.",
  };
}

// Izvlači blokove koda iz teksta rada: ograde ``` i uvučeni blokovi.
export function blokoviKoda(tekst: string): string[] {
  const blokovi: string[] = [];
  const bezOgrada = tekst.replace(/```[\w+-]*\n([\s\S]*?)```/g,
    (_m, tijelo: string) => { blokovi.push(tijelo); return "\n"; });
  let trenutni: string[] = [];
  for (const redak of bezOgrada.split("\n")) {
    if (/^( {4}|\t)\S/.test(redak)) trenutni.push(redak.replace(/^( {4}|\t)/, ""));
    else {
      if (trenutni.length >= 3) blokovi.push(trenutni.join("\n"));
      trenutni = [];
    }
  }
  if (trenutni.length >= 3) blokovi.push(trenutni.join("\n"));
  return blokovi;
}
