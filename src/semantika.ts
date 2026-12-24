// Semantički sloj, izvan produkcije. Bez novih ovisnosti u ovom modulu:
// embeddinge daje vanjski lokalni model (vidi bench/semantika-mjerenje.mjs,
// paraphrase-multilingual-MiniLM-L12-v2, ONNX kvantiziran, Apache-2.0,
// hrvatski uključen, 384 dimenzije). Modul samo uspoređuje vektore i
// spaja semantički rezultat s otiscima i korijenima u hibrid.
// Sličnost nije plagijat. Nastavnik odlučuje.

export type Vektor = number[];

// Podjela na rečenice. Kratke rečenice ispod 4 riječi spajaju se sa
// sljedećom, jer embedding kratke rečenice nosi malo značenja.
export function podijeliRecenice(tekst: string): string[] {
  // Točke koje nisu kraj rečenice štite se prije dijeljenja: kratice
  // (prof. dr. sc., npr., tj.), redni brojevi ispred male riječi
  // ("2024. godine") i inicijali ("I. Horvat"). Bez toga seminarski
  // rad dobiva lažne rečenice i segmenti se lome.
  const zasticen = tekst
    .replace(/\b(prof|dr|sc|mr|doc|npr|tj|itd|sl|str|br|god|st)\./gi, "$1\u0001")
    .replace(/(\d)\.(?=\s+[a-zčćžšđ])/g, "$1\u0001")
    .replace(/\b([A-ZČĆŽŠĐ])\.(?=\s+[A-ZČĆŽŠĐ])/g, "$1\u0001");
  const sirove = zasticen
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?;:])\s+/)
    .map((s) => s.replace(/\u0001/g, ".").trim())
    .filter(Boolean);
  const out: string[] = [];
  for (const s of sirove) {
    const rijeci = s.split(/\s+/).length;
    if (out.length && (rijeci < 4 || out[out.length - 1].split(/\s+/).length < 4)) {
      out[out.length - 1] += " " + s;
    } else out.push(s);
  }
  return out;
}

export function kosinus(a: Vektor, b: Vektor): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let umnozak = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    umnozak += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return umnozak / (Math.sqrt(na) * Math.sqrt(nb));
}

export interface ParRecenica {
  indeksA: number;
  indeksB: number;
  slicnost: number; // 0 do 1
}

export interface SemantickiRezultat {
  // Prosjek najboljeg podudaranja svake rečenice iz A prema B i obrnuto.
  prosjekNajboljih: number;
  // Najjači pojedinačni par rečenica.
  najjaciPar: ParRecenica | null;
  // Udio rečenica iz A čije je najbolje podudaranje barem prag.
  udioIznadPraga: number;
  parovi: ParRecenica[];
}

// Usporedba dvaju skupova vektora rečenica. Za svaku rečenicu iz A
// traži se najsličnija u B. Prosjek je simetričan (A prema B i B prema A),
// pa kraći tekst ne napuhuje rezultat.
export function usporediVektore(
  a: Vektor[], b: Vektor[], prag = 0.75,
): SemantickiRezultat {
  if (!a.length || !b.length) {
    return { prosjekNajboljih: 0, najjaciPar: null, udioIznadPraga: 0, parovi: [] };
  }
  // Šesnaesti krug: jedan prolaz kroz matricu sličnosti i norme
  // izračunate jednom po vektoru. Prije se kosinus računao dvaput
  // (A prema B i B prema A), svaki put s obje norme, pa je usporedba
  // rada od 400 rečenica s kandidatom trajala oko 370 ms.
  const invNorma = (v: Vektor) => {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i] * v[i];
    return s ? 1 / Math.sqrt(s) : 0;
  };
  const normeA = a.map(invNorma);
  const normeB = b.map(invNorma);
  const najboljaZaB = new Array<number>(b.length).fill(-Infinity);
  const parovi: ParRecenica[] = a.map((va, i) => {
    let najbolji = -1, najbolja = -Infinity;
    for (let j = 0; j < b.length; j++) {
      const vb = b[j];
      if (va.length !== vb.length) continue;
      let umnozak = 0;
      for (let k = 0; k < va.length; k++) umnozak += va[k] * vb[k];
      const s = umnozak * normeA[i] * normeB[j];
      if (s > najbolja) { najbolja = s; najbolji = j; }
      if (s > najboljaZaB[j]) najboljaZaB[j] = s;
    }
    return { indeksA: i, indeksB: najbolji, slicnost: Math.max(0, najbolja) };
  });
  const prosjekA = parovi.reduce((s, p) => s + p.slicnost, 0) / parovi.length;
  const prosjekB = najboljaZaB.reduce((s, x) => s + Math.max(0, x), 0) / b.length;
  const najjaci = parovi.reduce((m, p) => (p.slicnost > m.slicnost ? p : m), parovi[0]);
  return {
    prosjekNajboljih: (prosjekA + prosjekB) / 2,
    najjaciPar: najjaci,
    udioIznadPraga: parovi.filter((p) => p.slicnost >= prag).length / parovi.length,
    parovi,
  };
}

export interface HibridniRezultat {
  postotak: number;
  semantika: number;
  otisciIKorijeni: number;
  napomena: string;
}

// Hibrid: semantika hvata parafrazu i prijevod, otisci i korijeni hvataju
// doslovno i blisko prepisivanje i daju dokazive odlomke za izvještaj.
// Težine iz mjerenja u docs/09-semanticki-hibrid.md: 60 posto semantika,
// 40 posto otisci i korijeni. Semantički postotak se skalira pragom:
// kosinus ispod 0,45 tretira se kao 0, iznad 0,90 kao 100, jer nepovezane
// rečenice istog područja znaju imati kosinus oko 0,4 do 0,6.
export interface ParametriHibrida {
  low: number;   // kosinus koji se tretira kao 0 posto
  high: number;  // kosinus koji se tretira kao 100 posto
  tezinaSemantike: number;
  prag: number;  // prag hibrida za zastavicu, ne ocjena krivnje
}

// Kalibracija trećeg kruga na 230 sintetičkih parova, provjerna
// polovica: MiniLM točnost 0,966, mpnet s fiksnim parametrima 0,975,
// ansambl oba modela 0,975 bez lažno pozitivnih. Vidi
// docs/11-poboljsanje-3.md. Prag vrijedi za sintetički skup.
export const KALIBRACIJA_3: Record<string, ParametriHibrida> = {
  minilm: { low: 0.45, high: 0.80, tezinaSemantike: 0.8, prag: 52 },
  mpnet: { low: 0.45, high: 0.90, tezinaSemantike: 0.6, prag: 43 },
  ansambl: { low: 0.45, high: 0.80, tezinaSemantike: 0.8, prag: 54 },
};

// Kalibracija četvrtog kruga na 350 sintetičkih parova (120 usmjerenih
// na negaciju), popravljena kazna za suprotnost, provjerna polovica
// 178 parova: MiniLM točnost 0,994, mpnet 1,000, ansambl 0,994, bez
// lažno pozitivnih. Kazna do 55 (MiniLM) odnosno 65 bodova. Vidi
// docs/12-poboljsanje-4.md. Prag vrijedi za sintetički skup.
export const KALIBRACIJA_4: Record<string, ParametriHibrida> = {
  minilm: { low: 0.30, high: 0.80, tezinaSemantike: 0.8, prag: 59 },
  mpnet: { low: 0.30, high: 0.80, tezinaSemantike: 0.8, prag: 61 },
  ansambl: { low: 0.30, high: 0.85, tezinaSemantike: 0.8, prag: 55 },
};

export function skalirajSemantiku(
  kosinusProsjek: number, low = 0.45, high = 0.9,
): number {
  const x = (kosinusProsjek - low) / (high - low);
  return Math.min(1, Math.max(0, x)) * 100;
}

export function hibridniRezultat(
  semantickiProsjek: number,
  postotakOtisakaIKorijena: number,
  parametri: ParametriHibrida = { low: 0.45, high: 0.9, tezinaSemantike: 0.6, prag: 37 },
): HibridniRezultat {
  const semantika = skalirajSemantiku(semantickiProsjek, parametri.low, parametri.high);
  const w = parametri.tezinaSemantike;
  const postotak = Math.round((w * semantika + (1 - w) * postotakOtisakaIKorijena) * 10) / 10;
  return {
    postotak,
    semantika: Math.round(semantika * 10) / 10,
    otisciIKorijeni: postotakOtisakaIKorijena,
    napomena: "Sličnost nije plagijat. Nastavnik odlučuje, student vidi isti izvještaj.",
  };
}
