// Mjerenje modula kod i formule. Ogledni skup sastavio je isti
// autor kao modul, pa je hvatanje gornja procjena. Posteni parovi
// su razlicita rjesenja istog zadatka (drugi algoritam, ugradjene
// funkcije umjesto petlje, rekurzija umjesto iteracije), a prepisani
// su preobrazbe izvora: preimenovanje, premjestene funkcije,
// ekvivalentne konstrukcije, promijenjene konstante, Python oblik.
// Formule: izvodjenja s drugim oznakama i ekvivalentnim zapisom
// prema drugom izvodjenju iste teme.
//
// Pokretanje: node bench/mjerenje-kod-formule.mjs

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { usporediKodFormule } from "../src/kod-formule.ts";
import { funkcijeKoda } from "../src/kod.ts";

const ovdje = dirname(fileURLToPath(import.meta.url));

// --- zadaci: izvor i posteno drugo rjesenje istog zadatka ---

const ZADACI = [
  {
    naziv: "ocjena",
    izvor: `
function ocjena(bodovi, prag) {
  let zbroj = 0; let prolaz = 0;
  for (let i = 0; i < bodovi.length; i++) {
    zbroj += bodovi[i] * 0.37;
    if (bodovi[i] >= prag) { prolaz++; }
    else if (bodovi[i] > 17) { zbroj += 2.5; }
  }
  const prosjek = zbroj / bodovi.length;
  if (prosjek > 42.5) { return "izvrstan " + prolaz; }
  return "redovan " + prolaz;
}
function najslabiji(bodovi) {
  let m = bodovi[0]; let idx = 0;
  for (let i = 1; i < bodovi.length; i++) {
    if (bodovi[i] < m) { m = bodovi[i]; idx = i; }
  }
  return idx;
}`,
    posten: `
function ocjena(bodovi, prag) {
  const prolaz = bodovi.filter((b) => b >= prag).length;
  const ponder = bodovi.reduce((s, b) => s + b, 0) / bodovi.length;
  return (ponder > 60 ? "izvrstan " : "redovan ") + prolaz;
}
function najslabiji(bodovi) {
  return bodovi.indexOf(Math.min(...bodovi));
}`,
  },
  {
    naziv: "statistika",
    izvor: `
function sredina(vrijednosti) {
  let zbroj = 0;
  for (let i = 0; i < vrijednosti.length; i++) {
    zbroj += vrijednosti[i] * 1.0;
  }
  return zbroj / vrijednosti.length;
}
function varijanca(vrijednosti) {
  const m = sredina(vrijednosti);
  let zbroj = 0;
  for (let i = 0; i < vrijednosti.length; i++) {
    const odstupanje = vrijednosti[i] - m;
    zbroj += odstupanje * odstupanje;
  }
  if (vrijednosti.length > 30) { return zbroj / vrijednosti.length; }
  return zbroj / (vrijednosti.length - 1);
}
function izvjestaj(vrijednosti) {
  const v = varijanca(vrijednosti);
  if (v > 125.75) { return "veliko rasprsenje " + v.toFixed(2); }
  return "malo rasprsenje " + v.toFixed(2);
}`,
    posten: `
function sredina(vrijednosti) {
  return vrijednosti.reduce((s, x) => s + x, 0) / vrijednosti.length;
}
function varijanca(vrijednosti) {
  const m = sredina(vrijednosti);
  const kvadrati = vrijednosti.map((x) => (x - m) ** 2);
  const nazivnik = vrijednosti.length > 30
    ? vrijednosti.length : vrijednosti.length - 1;
  return kvadrati.reduce((s, x) => s + x, 0) / nazivnik;
}
function izvjestaj(vrijednosti) {
  const v = varijanca(vrijednosti);
  return (v > 100 ? "veliko rasprsenje " : "malo rasprsenje ") + v.toFixed(2);
}`,
  },
  {
    naziv: "tekst",
    izvor: `
function ucestalost(tekst) {
  const rijeci = tekst.toLowerCase().split(" ");
  const brojac = {};
  for (let i = 0; i < rijeci.length; i++) {
    const rijec = rijeci[i].replace(/[^a-z]/g, "");
    if (rijec.length < 3) { continue; }
    if (brojac[rijec] === undefined) { brojac[rijec] = 1; }
    else { brojac[rijec] += 1; }
  }
  return brojac;
}
function najcesca(tekst) {
  const brojac = ucestalost(tekst);
  let najbolja = ""; let najvise = 0;
  for (const rijec in brojac) {
    if (brojac[rijec] > najvise) {
      najvise = brojac[rijec]; najbolja = rijec;
    }
  }
  if (najvise > 12) { return "cesta rijec: " + najbolja; }
  return "rijec: " + najbolja;
}`,
    posten: `
function ucestalost(tekst) {
  return tekst.toLowerCase().split(/\\W+/)
    .filter((r) => r.length >= 3)
    .reduce((acc, r) => {
      acc[r] = (acc[r] ?? 0) + 1;
      return acc;
    }, {});
}
function najcesca(tekst) {
  const parovi = Object.entries(ucestalost(tekst));
  parovi.sort((a, b) => b[1] - a[1]);
  return "rijec: " + (parovi[0]?.[0] ?? "");
}`,
  },
  {
    naziv: "pretraga",
    izvor: `
function binarnaPretraga(niz, cilj) {
  let lijevo = 0; let desno = niz.length - 1; let koraka = 0;
  while (lijevo <= desno) {
    koraka++;
    const sredina = Math.floor((lijevo + desno) / 2);
    if (niz[sredina] === cilj) { return sredina; }
    else if (niz[sredina] < cilj) { lijevo = sredina + 1; }
    else { desno = sredina - 1; }
    if (koraka > 64) { break; }
  }
  return -1;
}
function umetni(niz, vrijednost) {
  const mjesto = binarnaPretraga(niz, vrijednost);
  if (mjesto >= 0) { return niz; }
  let i = 0;
  while (i < niz.length && niz[i] < vrijednost) { i++; }
  niz.splice(i, 0, vrijednost);
  return niz;
}`,
    posten: `
function binarnaPretraga(niz, cilj) {
  const mjesto = niz.indexOf(cilj);
  return mjesto;
}
function umetni(niz, vrijednost) {
  if (niz.includes(vrijednost)) { return niz; }
  return [...niz, vrijednost].sort((a, b) => a - b);
}`,
  },
  {
    naziv: "sortiranje",
    izvor: `
function sortiraj(niz) {
  const a = [...niz];
  for (let i = 0; i < a.length; i++) {
    let zamjena = false;
    for (let j = 0; j < a.length - i - 1; j++) {
      if (a[j] > a[j + 1]) {
        const privremena = a[j];
        a[j] = a[j + 1];
        a[j + 1] = privremena;
        zamjena = true;
      }
    }
    if (!zamjena) { break; }
  }
  return a;
}
function medijan(niz) {
  const a = sortiraj(niz);
  const sredina = Math.floor(a.length / 2);
  if (a.length % 2 === 1) { return a[sredina]; }
  return (a[sredina - 1] + a[sredina]) / 2;
}`,
    posten: `
function sortiraj(niz) {
  return [...niz].sort((x, y) => x - y);
}
function medijan(niz) {
  const a = sortiraj(niz);
  const sredina = Math.floor(a.length / 2);
  return a.length % 2 === 1
    ? a[sredina]
    : (a[sredina - 1] + a[sredina]) / 2;
}`,
  },
  {
    naziv: "racun",
    izvor: `
function ukupno(stavke) {
  let zbroj = 0;
  for (let i = 0; i < stavke.length; i++) {
    const stavka = stavke[i];
    let cijena = stavka.cijena * stavka.kolicina;
    if (stavka.kolicina >= 10) { cijena *= 0.92; }
    else if (stavka.kolicina >= 5) { cijena *= 0.97; }
    zbroj += cijena;
  }
  if (zbroj > 499.99) { zbroj -= 25.5; }
  return Math.round(zbroj * 100) / 100;
}
function opis(stavke) {
  const iznos = ukupno(stavke);
  if (iznos > 1000) { return "veliki racun: " + iznos + " EUR"; }
  return "racun: " + iznos + " EUR";
}`,
    posten: `
function ukupno(stavke) {
  const zbroj = stavke
    .map((s) => s.cijena * s.kolicina *
      (s.kolicina >= 10 ? 0.92 : s.kolicina >= 5 ? 0.97 : 1))
    .reduce((a, b) => a + b, 0);
  const sPopustom = zbroj > 499.99 ? zbroj - 25.5 : zbroj;
  return Math.round(sPopustom * 100) / 100;
}
function opis(stavke) {
  return "racun: " + ukupno(stavke) + " EUR";
}`,
  },
  {
    naziv: "matrica",
    izvor: `
function transponiraj(matrica) {
  const redaka = matrica.length;
  const stupaca = matrica[0].length;
  const rezultat = [];
  for (let j = 0; j < stupaca; j++) {
    const redak = [];
    for (let i = 0; i < redaka; i++) {
      redak.push(matrica[i][j] * 1.0);
    }
    rezultat.push(redak);
  }
  return rezultat;
}
function zbrojDijagonale(matrica) {
  let zbroj = 0;
  for (let i = 0; i < matrica.length; i++) {
    if (matrica[i][i] > 7.5) { zbroj += matrica[i][i] * 2.25; }
    else { zbroj += matrica[i][i]; }
  }
  return zbroj;
}`,
    posten: `
function transponiraj(matrica) {
  return matrica[0].map((_, j) => matrica.map((redak) => redak[j]));
}
function zbrojDijagonale(matrica) {
  return matrica.reduce(
    (s, redak, i) => s + (redak[i] > 7.5 ? redak[i] * 2.25 : redak[i]), 0);
}`,
  },
  {
    naziv: "fibonacci",
    izvor: `
function fibonacci(n, memo) {
  if (memo === undefined) { memo = {}; }
  if (n < 2) { return n; }
  if (memo[n] !== undefined) { return memo[n]; }
  const vrijednost = fibonacci(n - 1, memo) + fibonacci(n - 2, memo);
  memo[n] = vrijednost;
  return vrijednost;
}
function omjer(n) {
  const a = fibonacci(n);
  const b = fibonacci(n - 1);
  if (b === 0) { return 0; }
  const rezultat = a / b;
  if (rezultat > 1.618) { return "iznad zlatnog reza " + rezultat; }
  return "omjer " + rezultat;
}`,
    posten: `
function fibonacci(n) {
  let a = 0; let b = 1;
  for (let i = 0; i < n; i++) {
    const sljedeci = a + b;
    a = b; b = sljedeci;
  }
  return a;
}
function omjer(n) {
  const b = fibonacci(n - 1);
  return b === 0 ? 0 : fibonacci(n) / b;
}`,
  },
];

// --- preobrazbe prepisanog koda ---

const ZADRZI = new Set([
  "function", "return", "let", "const", "var", "for", "while", "if",
  "else", "break", "continue", "new", "typeof", "in", "of", "true",
  "false", "null", "undefined", "Math", "Object", "console",
]);

function preimenuj(kod) {
  const mapa = new Map();
  return kod.replace(/"(?:[^"\\]|\\.)*"|[A-Za-z_]\w*/g, (dio, ...rest) => {
    if (dio.startsWith('"')) return dio;
    const prije = kod[rest[rest.length - 2] - 1];
    if (prije === "." || ZADRZI.has(dio)) return dio;
    if (!mapa.has(dio)) mapa.set(dio, "varijabla" + (mapa.size + 1));
    return mapa.get(dio);
  });
}

function premjestiFunkcije(kod) {
  const funkcije = funkcijeKoda(kod);
  if (funkcije.length < 2) return kod;
  return [...funkcije].reverse().map((f) => f.tijelo).join("\n");
}

function ekvivalentneKonstrukcije(kod) {
  return kod
    .replace(/(\w+)\+\+/g, "$1 += 1")
    .replace(/===/g, "==")
    .replace(/!==/g, "!=");
}

function promijeniKonstante(kod) {
  return kod
    .replace(/\d+\.\d+/g, (m) => String(Math.round(Number(m) * 1.37 * 100) / 100))
    .replace(/"[^"]*"/g, '"izmijenjen tekst"');
}

const NACINI_KODA = {
  "preimenovanje i komentari": (kod) =>
    "// moje rjesenje zadatka\n" + preimenuj(kod).replace(/\n/g, "\n  "),
  "premjestene funkcije": (kod) => premjestiFunkcije(preimenuj(kod)),
  "ekvivalentne konstrukcije": (kod) =>
    ekvivalentneKonstrukcije(preimenuj(kod)),
  "promijenjene konstante i stringovi": (kod) =>
    promijeniKonstante(preimenuj(kod)),
  "sve zajedno": (kod) =>
    promijeniKonstante(ekvivalentneKonstrukcije(
      premjestiFunkcije(preimenuj(kod)))),
};

const broji = (izvjestaji) => ({
  visoka: izvjestaji.filter((i) => i.razina === "visoka").length,
  srednja: izvjestaji.filter((i) => i.razina === "srednja").length,
  niska: izvjestaji.filter((i) => i.razina === "niska").length,
  najvecaOcjena: Math.max(0, ...izvjestaji.map((i) => i.ukupnaOcjena)),
});

const kohortaKoda = ZADACI.flatMap((z) => [{ kod: z.izvor }, { kod: z.posten }]);

// 1. Posteni parovi istog zadatka, s kohortom i bez nje.
const posteniIstogZadatka = ZADACI.map((z) =>
  usporediKodFormule({ kod: z.izvor }, { kod: z.posten }, { kohorta: kohortaKoda }));
const posteniBezKohorte = ZADACI.map((z) =>
  usporediKodFormule({ kod: z.izvor }, { kod: z.posten }));

// 2. Svi parovi razlicitih zadataka.
const razlicitiZadaci = [];
for (let i = 0; i < ZADACI.length; i++) {
  for (let j = 0; j < ZADACI.length; j++) {
    if (i === j) continue;
    razlicitiZadaci.push(usporediKodFormule(
      { kod: ZADACI[i].izvor }, { kod: ZADACI[j].posten },
      { kohorta: kohortaKoda }));
  }
}

// 3. Prepisan kod po nacinu.
const prepisaniKod = {};
for (const [naziv, preobrazi] of Object.entries(NACINI_KODA)) {
  const izvjestaji = ZADACI.map((z) => usporediKodFormule(
    { kod: z.izvor }, { kod: preobrazi(z.izvor) }, { kohorta: kohortaKoda }));
  prepisaniKod[naziv] = {
    ...broji(izvjestaji),
    jakiSignali: izvjestaji.map((i) => i.jakiSignali),
  };
}

// 4. Djelomicno: jedna funkcija prepisana, ostatak posten.
const djelomicniKod = ZADACI.map((z) => {
  const funkcijeIzvora = funkcijeKoda(z.izvor);
  const funkcijePostenog = funkcijeKoda(z.posten);
  const rad = preimenuj(funkcijeIzvora[0].tijelo) + "\n" +
    (funkcijePostenog[1]?.tijelo ?? "");
  return usporediKodFormule({ kod: z.izvor }, { kod: rad }, { kohorta: kohortaKoda });
});

// 5. Isti predlozak, postena razlicita rjesenja.
const PREDLOZAK = `
function ucitajPodatke() {
  const podaci = [12.5, 7.25, 31.75, 9.5, 44.25, 18.75];
  const prag = 17.5;
  console.log("pocetak obrade podataka kolegija, prag " + prag);
  return { podaci, prag };
}
function ispisiRezultat(rezultat) {
  console.log("rezultat obrade je " + rezultat);
  if (rezultat > 42.5) { console.log("iznad praga kolegija"); }
  else { console.log("ispod praga kolegija"); }
  return rezultat;
}`;
const predlozakParovi = ZADACI.map((z) => ({
  sPredloskom: usporediKodFormule(
    { kod: PREDLOZAK + z.izvor }, { kod: PREDLOZAK + z.posten },
    { predlozakKod: PREDLOZAK, kohorta: kohortaKoda }),
  bezPredloska: usporediKodFormule(
    { kod: PREDLOZAK + z.izvor }, { kod: PREDLOZAK + z.posten },
    { kohorta: kohortaKoda }),
}));

// --- formule ---

const IZVODJENJA = [
  {
    naziv: "kinematika",
    izvor: [
      "v = v0 + 9.81 * t",
      "s = v0 * t + 0.5 * 9.81 * t^2",
      "E = 0.5 * m * v^2 + m * 9.81 * h",
      "T = 2 * pi * sqrt(l / 9.81)",
    ],
    prepisano: [
      "u = u0 + t * 9,81",
      "x = t*u0 + 9.81*t*t/2",
      "W = m*9.81*h + (m*u*u)/2",
      "P = 2*pi*sqrt(L/9.81)",
    ],
    posteno: [
      "a = F / m",
      "v = sqrt(v0^2 + 2 * a * s)",
      "p = m * v",
      "I = F * t",
      "W = F * s * cos(phi)",
    ],
  },
  {
    naziv: "strujni krug",
    izvor: [
      "U = I * R",
      "P = U * I",
      "R = 0.0175 * l / S",
      "Q = I * t",
      "E = P * t / 3600",
    ],
    prepisano: [
      "V = R * J",
      "W = J * V",
      "R = \\frac{0,0175 \\cdot l}{S}",
      "q = t * J",
      "E = \\frac{W \\cdot t}{3600}",
    ],
    posteno: [
      "R = R1 + R2",
      "1 / R = 1 / R1 + 1 / R2",
      "C = Q / U",
      "f = 1 / T",
      "X = 2 * pi * f * L",
    ],
  },
  {
    naziv: "statistika",
    izvor: [
      "m = (x1 + x2 + x3) / 3",
      "s2 = ((x1 - m)^2 + (x2 - m)^2 + (x3 - m)^2) / 2",
      "s = sqrt(s2)",
      "z = (x1 - m) / s",
      "k = s / m * 100",
    ],
    prepisano: [
      "a = (y1 + y2 + y3) / 3",
      "v = ((y1-a)*(y1-a) + (y2-a)^2 + (y3-a)^2) / 2",
      "d = v^(1/2)",
      "t = (y1 - a) / d",
      "k = 100 * d / a",
    ],
    posteno: [
      "p = k / n",
      "q = 1 - p",
      "e = sqrt(p * q / n)",
      "g = p - 1.96 * e",
      "h = p + 1.96 * e",
    ],
  },
  {
    naziv: "kamate",
    izvor: [
      "K1 = K * (1 + 0.0375)",
      "K2 = K1 * (1 + 0.0375)",
      "K5 = K * (1 + 0.0375)^5",
      "D = K5 - K",
      "r = D / K * 100",
    ],
    prepisano: [
      "A1 = A * 1,0375",
      "A2 = A1 * 1.0375",
      "A5 = A * 1.0375^5",
      "G = A5 - A",
      "r = 100 * G / A",
    ],
    posteno: [
      "I = K * p * t / 100",
      "K1 = K + I",
      "a = K * p / (100 * 12)",
      "n = 12 * t",
      "U = a * n",
    ],
  },
  {
    naziv: "termodinamika",
    izvor: [
      "Q = m * 4186 * dT",
      "p = n * 8.314 * T / V",
      "W = p * dV",
      "U = Q - W",
      "e = W / Q",
    ],
    prepisano: [
      "H = dT * 4186 * m",
      "p = \\frac{8,314 \\cdot n \\cdot T}{V}",
      "A = dV * p",
      "U = H - A",
      "e = A / H",
    ],
    posteno: [
      "T2 = T1 + dT",
      "V2 = V1 * T2 / T1",
      "p2 = p1 * V1 / V2",
      "rho = m / V2",
      "c = Q / (m * dT)",
    ],
  },
  {
    naziv: "geometrija",
    izvor: [
      "O = 2 * pi * r",
      "P = pi * r^2",
      "V = 4 / 3 * pi * r^3",
      "A = 4 * pi * r^2",
      "d = 2 * r",
    ],
    prepisano: [
      "O = 2*pi*R",
      "P = pi*R*R",
      "V = \\frac{4}{3} pi R^3",
      "A = 4*pi*R^2",
      "d = R + R",
    ],
    posteno: [
      "P = a * b",
      "O = 2 * a + 2 * b",
      "d = sqrt(a^2 + b^2)",
      "V = a * b * c",
      "A = 2 * (a*b + b*c + a*c)",
    ],
  },
];

const kohortaFormula = IZVODJENJA.flatMap((i) => [
  { formule: i.izvor }, { formule: i.posteno },
]);

const posteneFormule = IZVODJENJA.map((i) => usporediKodFormule(
  { formule: i.izvor }, { formule: i.posteno }, { kohorta: kohortaFormula }));
const prepisaneFormule = IZVODJENJA.map((i) => usporediKodFormule(
  { formule: i.izvor }, { formule: i.prepisano }, { kohorta: kohortaFormula }));
// Djelomicno izvodjenje: dva koraka od pet.
const djelomicneFormule = IZVODJENJA.map((i) => usporediKodFormule(
  { formule: i.izvor },
  { formule: [i.prepisano[0], i.prepisano[1], ...i.posteno.slice(0, 3)] },
  { kohorta: kohortaFormula }));
// Jedna poznata formula na obje strane.
const jednaFormula = usporediKodFormule(
  { formule: ["E = m * c^2"] }, { formule: ["E = m c²"] });

// Brzina: jedan rad prema kohorti.
const pocetak = performance.now();
for (const z of ZADACI) {
  usporediKodFormule(
    { kod: z.izvor, formule: IZVODJENJA[0].izvor },
    { kod: z.posten, formule: IZVODJENJA[0].posteno },
    { kohorta: kohortaKoda });
}
const brzinaMs = (performance.now() - pocetak) / ZADACI.length;

const rezultati = {
  datum: "2026-12-17",
  posteniIstogZadatka: {
    parova: posteniIstogZadatka.length, ...broji(posteniIstogZadatka),
    bezKohorte: broji(posteniBezKohorte),
    poZadatku: ZADACI.map((z, i) => ({
      zadatak: z.naziv, razina: posteniIstogZadatka[i].razina,
      ocjena: posteniIstogZadatka[i].ukupnaOcjena,
      jakiSignali: posteniIstogZadatka[i].jakiSignali,
    })),
  },
  razlicitiZadaci: { parova: razlicitiZadaci.length, ...broji(razlicitiZadaci) },
  prepisaniKod,
  djelomicniKod: { parova: djelomicniKod.length, ...broji(djelomicniKod) },
  predlozak: {
    sPredloskom: broji(predlozakParovi.map((p) => p.sPredloskom)),
    bezPredloska: broji(predlozakParovi.map((p) => p.bezPredloska)),
  },
  formule: {
    postene: { parova: posteneFormule.length, ...broji(posteneFormule) },
    prepisane: {
      parova: prepisaneFormule.length, ...broji(prepisaneFormule),
      jakiSignali: prepisaneFormule.map((i) => i.jakiSignali),
    },
    djelomicne: { parova: djelomicneFormule.length, ...broji(djelomicneFormule) },
    jednaPoznata: jednaFormula.razina,
  },
  brzinaMsPoUsporedbi: Math.round(brzinaMs * 100) / 100,
};

writeFileSync(join(ovdje, "rezultati-kod-formule.json"),
  JSON.stringify(rezultati, null, 2) + "\n");
console.log(JSON.stringify(rezultati, null, 2));
