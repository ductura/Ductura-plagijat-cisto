// Citati, navodnici, tablice i formule, izvan produkcije.
// Pravilo: citirano i navedeno ne broji se u sličnost, ali dug citat
// bez izvora diže zastavicu za nastavnika. Tablice i formule izlaze
// iz tekstualne sličnosti, a uspoređuju se zasebno otiscima ćelija i
// normaliziranim simbolima, jer prepisana tablica nije vidljiva u
// rečenicama, a ista formula u svakom udžbeniku nije plagijat.
// Sličnost nije plagijat. Nastavnik odlučuje.

export interface Zastavica {
  vrsta: "dug-citat-bez-izvora" | "blok-citat-bez-izvora";
  rijeci: number;
  pocetak: string;
}

export interface OciscenTekst {
  tijelo: string;
  iskljuceno: {
    citati: number;
    blokCitati: number;
    tablice: number;
    formule: number;
    rijeci: number;
  };
  zastavice: Zastavica[];
}

const brojRijeci = (s: string) => s.split(/\s+/).filter(Boolean).length;

// Izvor u blizini citata: (Autor, 2020), (Autor i Autor, 2020, str. 5),
// [3], [3, str. 5], Autor (2020).
const IZVOR_U_BLIZINI =
  /(\([^)]*\b(19|20)\d{2}[a-z]?\b[^)]*\)|\[\d+([,\s][^\]]*)?\]|[A-ZČĆŽŠĐ][\wčćžšđ-]+(?:\s+i\s+[A-ZČĆŽŠĐ][\wčćžšđ-]+)?\s*\((19|20)\d{2}[a-z]?\))/;

function imaIzvor(tekst: string, od: number, do_: number): boolean {
  const okolina = tekst.slice(Math.max(0, od - 120), Math.min(tekst.length, do_ + 120));
  return IZVOR_U_BLIZINI.test(okolina);
}

const NAVODNICI: [RegExp, string][] = [
  [/„([^“]{2,}?)“/g, "hrvatski"],
  [/“([^”]{2,}?)”/g, "engleski"],
  [/«([^»]{2,}?)»/g, "francuski"],
  [/"([^"\n]{2,}?)"/g, "ravni"],
];

// Uklanja citate u navodnicima, blok-citate, tablice i formule.
// Kratki navodnici (nazivi, pojmovi) uklanjaju se bez zastavice.
// Citat dulji od 15 riječi bez izvora u blizini ostaje isključen iz
// postotka, ali ide na zastavicu: nastavnik vidi da izvor nedostaje.
export function ukloniCitateTabliceFormule(tekst: string): OciscenTekst {
  const zastavice: Zastavica[] = [];
  let citati = 0, blokCitati = 0, tablice = 0, formule = 0, rijeci = 0;

  // 1. Formule u LaTeX oznakama, prije ostalog.
  let t = tekst.replace(/\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([^)]+?\\\)/g,
    (m) => { formule++; rijeci += brojRijeci(m); return " "; });

  // 2. Redak po redak: blok-citati, tablice, formule u retku.
  const retci = t.split(/\r?\n/);
  const zadrzani: string[] = [];
  for (const redak of retci) {
    const r = redak.trim();
    if (/^>\s?/.test(r)) {
      blokCitati++; rijeci += brojRijeci(r);
      if (brojRijeci(r) > 25 && !IZVOR_U_BLIZINI.test(r)) {
        zastavice.push({ vrsta: "blok-citat-bez-izvora", rijeci: brojRijeci(r), pocetak: r.slice(0, 80) });
      }
      continue;
    }
    if (jeRedakTablice(r)) { tablice++; rijeci += brojRijeci(r); continue; }
    if (jeRedakFormule(r)) { formule++; rijeci += brojRijeci(r); continue; }
    zadrzani.push(redak);
  }
  t = zadrzani.join("\n");

  // 3. Citati u navodnicima.
  for (const [re] of NAVODNICI) {
    t = t.replace(re, (m: string, sadrzaj: string, ...rest: unknown[]) => {
      const indeks = rest[rest.length - 2] as number;
      const cijeli = rest[rest.length - 1] as string;
      citati++; rijeci += brojRijeci(sadrzaj);
      if (brojRijeci(sadrzaj) > 15 && !imaIzvor(cijeli, indeks, indeks + m.length)) {
        zastavice.push({
          vrsta: "dug-citat-bez-izvora",
          rijeci: brojRijeci(sadrzaj),
          pocetak: sadrzaj.slice(0, 80),
        });
      }
      return " ";
    });
  }

  // 4. Same oznake izvora ne nose sličnost.
  t = t.replace(/\([^)]*\b(19|20)\d{2}[a-z]?\b[^)]*\)/g, " ")
       .replace(/\[\d+([,\s][^\]]*)?\]/g, " ");

  return {
    tijelo: t.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim(),
    iskljuceno: { citati, blokCitati, tablice, formule, rijeci },
    zastavice,
  };
}

// Redak tablice: markdown s crticama, TSV, ili redak s najmanje tri
// broja i malo riječi (tablica zalijepljena bez oznaka).
export function jeRedakTablice(redak: string): boolean {
  const r = redak.trim();
  if (!r) return false;
  if (/^\|?[\s:|-]+\|?$/.test(r) && r.includes("-")) return true;
  const crtice = (r.match(/\|/g) ?? []).length;
  if (crtice >= 2) return true;
  if ((r.match(/\t/g) ?? []).length >= 2) return true;
  const brojevi = r.match(/-?\d+([.,]\d+)?%?/g) ?? [];
  const rijeci = r.split(/\s+/).filter((w) => /[a-zčćžšđ]{3,}/i.test(w));
  return brojevi.length >= 3 && rijeci.length <= 2;
}

// Redak formule: znak jednakosti s matematičkim simbolima ili visok
// udio simbola i znamenki, malo običnih riječi.
export function jeRedakFormule(redak: string): boolean {
  const r = redak.trim();
  if (r.length < 3) return false;
  const simboli = (r.match(/[=+\-*/^_<>≤≥∑∫√π∞±·×÷()[\]{}]/g) ?? []).length;
  const rijeci = r.split(/\s+/).filter((w) => /[a-zčćžšđ]{4,}/i.test(w));
  if (r.includes("=") && simboli >= 3 && rijeci.length <= 2) return true;
  return simboli >= 5 && rijeci.length === 0;
}

// Otisci tablice: normalizirane ćelije u slijedu, shingle od 3 ćelije.
// Prepisana tablica s istim brojevima pogađa i kad se naslovi promijene
// malo, a tablica s drugim podacima ne.
export function celijeTablice(tekst: string): string[] {
  const celije: string[] = [];
  for (const redak of tekst.split(/\r?\n/)) {
    if (!jeRedakTablice(redak)) continue;
    if (/^\|?[\s:|-]+\|?$/.test(redak.trim())) continue;
    for (const c of redak.split(/[|\t;]/)) {
      const n = c.trim().toLowerCase()
        .replace(/\s+/g, " ")
        .replace(/(\d),(\d)/g, "$1.$2")
        .replace(/[^\p{L}\p{N}.%+-]/gu, "");
      if (n) celije.push(n);
    }
  }
  return celije;
}

function shingle(celije: string[], n = 3): Set<string> {
  const out = new Set<string>();
  if (celije.length < n) {
    if (celije.length) out.add(celije.join(" "));
    return out;
  }
  for (let i = 0; i + n <= celije.length; i++) out.add(celije.slice(i, i + n).join(" "));
  return out;
}

export interface UsporedbaTablica {
  jaccard: number;
  pokrivenost: number; // udio shinglea manje tablice u većoj
  celijaA: number;
  celijaB: number;
}

export function usporediTablice(a: string, b: string): UsporedbaTablica {
  const ca = celijeTablice(a), cb = celijeTablice(b);
  const sa = shingle(ca), sb = shingle(cb);
  let presjek = 0;
  for (const s of sa) if (sb.has(s)) presjek++;
  const unija = sa.size + sb.size - presjek;
  return {
    jaccard: unija ? Math.round(presjek / unija * 1000) / 1000 : 0,
    pokrivenost: Math.min(sa.size, sb.size)
      ? Math.round(presjek / Math.min(sa.size, sb.size) * 1000) / 1000 : 0,
    celijaA: ca.length, celijaB: cb.length,
  };
}

// Normalizacija formule: LaTeX naredbe u simbole, razmaci van.
// Strukturna varijanta mijenja jednoslovne varijable u V, pa
// E = m c^2 i Q = a b^2 imaju istu strukturu, ali to samo po sebi
// nije plagijat, samo signal uz tekst.
export function normalizirajFormulu(f: string, strukturno = false): string {
  let s = f
    .replace(/\$\$?/g, "")
    .replace(/\\(frac|dfrac)\{([^}]*)\}\{([^}]*)\}/g, "($2)/($3)")
    .replace(/\\sqrt\{([^}]*)\}/g, "√($1)")
    .replace(/\\(sum|prod|int|infty|pi|alpha|beta|gamma|delta|sigma|mu|lambda|theta|leq|geq|neq|approx|cdot|times|pm)/g,
      (_m, n: string) => ({ sum: "∑", prod: "∏", int: "∫", infty: "∞", pi: "π",
        alpha: "α", beta: "β", gamma: "γ", delta: "δ", sigma: "σ", mu: "μ",
        lambda: "λ", theta: "θ", leq: "≤", geq: "≥", neq: "≠", approx: "≈",
        cdot: "·", times: "×", pm: "±" } as Record<string, string>)[n] ?? n)
    .replace(/\\[a-zA-Z]+/g, "")
    .replace(/[{}\s]/g, "")
    .toLowerCase();
  if (strukturno) s = s.replace(/[a-zα-ω]/g, "V");
  return s;
}

export function formuleIzTeksta(tekst: string): string[] {
  const out: string[] = [];
  for (const m of tekst.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)) {
    out.push(m[1] ?? m[2]);
  }
  for (const redak of tekst.split(/\r?\n/)) {
    if (jeRedakFormule(redak) && !redak.includes("$")) out.push(redak.trim());
  }
  return out;
}

export interface UsporedbaFormula {
  tocne: number;       // formule s istom normalizacijom
  strukturne: number;  // ista struktura, druge varijable
  ukupnoA: number;
  ukupnoB: number;
}

export function usporediFormule(a: string, b: string): UsporedbaFormula {
  const fa = formuleIzTeksta(a), fb = formuleIzTeksta(b);
  const tocneB = new Set(fb.map((f) => normalizirajFormulu(f)));
  const struktB = new Set(fb.map((f) => normalizirajFormulu(f, true)));
  let tocne = 0, strukturne = 0;
  for (const f of fa) {
    if (tocneB.has(normalizirajFormulu(f))) tocne++;
    else if (struktB.has(normalizirajFormulu(f, true))) strukturne++;
  }
  return { tocne, strukturne, ukupnoA: fa.length, ukupnoB: fb.length };
}
