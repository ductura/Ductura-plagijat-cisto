// Skup za šesti krug, izvan produkcije.
//
// Javni tekst: ulomak članka "Umjetna inteligencija", hrvatska
// Wikipedija, licenca CC BY-SA 4.0, izvor
// https://hr.wikipedia.org/wiki/Umjetna_inteligencija (pristupljeno
// 16.12.2026.). Ulomak se koristi kao seminarski izvor s navođenjem
// licence; ostatak skupa je sintetički i ne smije se prikazivati kao
// pravi studentski radovi.

export const JAVNI_IZVOR = {
  naziv: "Umjetna inteligencija, hrvatska Wikipedija",
  url: "https://hr.wikipedia.org/wiki/Umjetna_inteligencija",
  licenca: "CC BY-SA 4.0",
  recenice: [
    "Umjetna inteligencija podvrsta je računalne znanosti, koja se bavi sustavima i algoritmima koji omogućuju strojevima da izvršavaju zadatke koji se tradicionalno povezuje s ljudskom inteligencijom.",
    "Ona označava sposobnost stroja da se prilagodi zadatku, uči i rješava složene probleme.",
    "Umjetna inteligencija je svaki neživi sustav kojemu je u izradi razvijena sposobnost snalaženja u novim situacijama.",
    "Umjetna inteligencija kao akademska disciplina utemeljena je 1956. godine, a područje je tijekom svoje povijesti prolazilo kroz više ciklusa optimizma, nakon čega su slijedila razdoblja razočaranja i smanjenog financiranja, prozvane zime umjetne inteligencije.",
    "Financiranje i zanimanje znatno su porasli nakon 2012. godine kada su grafički procesori počeli biti korišteni za ubrzavanje neuronskih mreža, a duboko učenje nadmašilo prijašnje metode umjetne inteligencije.",
    "Strojno učenje područje je istraživanja koje se bavi razvojem i proučavanjem statističkih algoritama koji mogu učiti iz podataka i generalizirati ih na nevidljive podatke te tako izvršavati zadatke bez strogo zadanih uputa.",
    "Duboko učenje podskupina je strojnog učenja usmjerena na uporabu višeslojnih neuronskih mreža za zadatke kao što su razvrstavanje podataka u kategorije, predviđanje brojčanih vrijednosti i učenje pronalaženja korisnih značajki u podatcima.",
    "Računalni vid područje je umjetne inteligencije koje se bavi prepoznavanjem dvo i trodimenzionalnih predmeta, na primjer ljudskog lica.",
  ],
};

// Kod: izvor, prepisana inačica (preimenovanje, komentari, redoslijed,
// konstante) i drugo rješenje istog zadatka (negativ).
export const KOD_SLUCAJEVI = [
  {
    naziv: "zbroj i maksimum, JS",
    izvor: `
function zbrojParnih(brojevi) {
  let zbroj = 0;
  for (let i = 0; i < brojevi.length; i++) {
    if (brojevi[i] % 2 === 0) { zbroj += brojevi[i]; }
  }
  return zbroj;
}
function najveci(brojevi) {
  let m = brojevi[0];
  for (const b of brojevi) { if (b > m) m = b; }
  return m;
}`,
    prepisan: `
function maksimum(vrijednosti) { let vrh = vrijednosti[0];
  for (const v of vrijednosti) { if (v > vrh) vrh = v; } return vrh; }
// moj kod
function parniZbroj(podaci) { let s = 0;
  for (let k = 0; k < podaci.length; k++) {
    if (podaci[k] % 2 === 0) { s += podaci[k]; } } return s; }`,
    drugi: `
function zbrojParnih(brojevi) {
  return brojevi.filter((b) => b % 2 === 0).reduce((s, b) => s + b, 0);
}
function najveci(brojevi) { return Math.max(...brojevi); }`,
  },
  {
    naziv: "sortiranje mjehurićem, Python",
    izvor: `
def sortiraj(lista):
    n = len(lista)
    for i in range(n):
        for j in range(0, n - i - 1):
            if lista[j] > lista[j + 1]:
                lista[j], lista[j + 1] = lista[j + 1], lista[j]
    return lista

def prosjek(lista):
    ukupno = 0
    for x in lista:
        ukupno += x
    return ukupno / len(lista)`,
    prepisan: `
def srednja(vrijednosti):
    suma = 0
    for v in vrijednosti:
        suma += v
    return suma / len(vrijednosti)

def poredaj(podaci):
    # sortiranje
    m = len(podaci)
    for a in range(m):
        for b in range(0, m - a - 1):
            if podaci[b] > podaci[b + 1]:
                podaci[b], podaci[b + 1] = podaci[b + 1], podaci[b]
    return podaci`,
    drugi: `
def sortiraj(lista):
    return sorted(lista)

def prosjek(lista):
    return sum(lista) / len(lista)`,
  },
  {
    naziv: "faktorijel i fibonacci, C stil",
    izvor: `
int faktorijel(int n) {
  int rezultat = 1;
  for (int i = 2; i <= n; i++) { rezultat = rezultat * i; }
  return rezultat;
}
int fibonacci(int n) {
  if (n < 2) { return n; }
  int a = 0; int b = 1;
  for (int i = 2; i <= n; i++) {
    int c = a + b; a = b; b = c;
  }
  return b;
}`,
    prepisan: `
int fib(int k) {
  if (k < 2) { return k; }
  int prvi = 0; int drugi = 1;
  for (int j = 2; j <= k; j++) {
    int sljedeci = prvi + drugi; prvi = drugi; drugi = sljedeci;
  }
  return drugi;
}
int fakt(int k) {
  int umnozak = 1;
  for (int j = 2; j <= k; j++) { umnozak = umnozak * j; }
  return umnozak;
}`,
    drugi: `
int faktorijel(int n) {
  if (n <= 1) { return 1; }
  return n * faktorijel(n - 1);
}
int fibonacci(int n) {
  if (n < 2) { return n; }
  return fibonacci(n - 1) + fibonacci(n - 2);
}`,
  },
  {
    naziv: "brojanje riječi, JS",
    izvor: `
function brojiRijeci(tekst) {
  const brojac = {};
  const rijeci = tekst.toLowerCase().split(/\\s+/);
  for (const rijec of rijeci) {
    if (rijec === "") { continue; }
    if (brojac[rijec]) { brojac[rijec]++; } else { brojac[rijec] = 1; }
  }
  return brojac;
}
function najcesca(tekst) {
  const brojac = brojiRijeci(tekst);
  let najbolja = ""; let najvise = 0;
  for (const rijec in brojac) {
    if (brojac[rijec] > najvise) { najvise = brojac[rijec]; najbolja = rijec; }
  }
  return najbolja;
}`,
    prepisan: `
function ucestalost(sadrzaj) {
  const mapa = {};
  const dijelovi = sadrzaj.toLowerCase().split(/\\s+/);
  for (const dio of dijelovi) {
    if (dio === "") { continue; }
    if (mapa[dio]) { mapa[dio]++; } else { mapa[dio] = 1; }
  }
  return mapa;
}
function dominantna(sadrzaj) {
  const mapa = ucestalost(sadrzaj);
  let pobjednik = ""; let vrh = 0;
  for (const dio in mapa) {
    if (mapa[dio] > vrh) { vrh = mapa[dio]; pobjednik = dio; }
  }
  return pobjednik;
}`,
    drugi: `
function brojiRijeci(tekst) {
  const mapa = new Map();
  tekst.toLowerCase().match(/\\S+/g)?.forEach((r) =>
    mapa.set(r, (mapa.get(r) ?? 0) + 1));
  return Object.fromEntries(mapa);
}
function najcesca(tekst) {
  return Object.entries(brojiRijeci(tekst))
    .sort((a, b) => b[1] - a[1])[0][0];
}`,
  },
  {
    naziv: "binarno pretraživanje, Python",
    izvor: `
def trazi(lista, cilj):
    lijevo = 0
    desno = len(lista) - 1
    while lijevo <= desno:
        sredina = (lijevo + desno) // 2
        if lista[sredina] == cilj:
            return sredina
        elif lista[sredina] < cilj:
            lijevo = sredina + 1
        else:
            desno = sredina - 1
    return -1`,
    prepisan: `
def pronadi(podaci, trazeno):
    pocetak = 0
    kraj = len(podaci) - 1
    while pocetak <= kraj:
        pola = (pocetak + kraj) // 2
        if podaci[pola] == trazeno:
            return pola
        elif podaci[pola] < trazeno:
            pocetak = pola + 1
        else:
            kraj = pola - 1
    return -1`,
    drugi: `
def trazi(lista, cilj):
    for i, x in enumerate(lista):
        if x == cilj:
            return i
    return -1`,
  },
  {
    naziv: "matrica zbroj, JS",
    izvor: `
function zbrojMatrice(matrica) {
  let ukupno = 0;
  for (let i = 0; i < matrica.length; i++) {
    for (let j = 0; j < matrica[i].length; j++) {
      ukupno += matrica[i][j];
    }
  }
  return ukupno;
}
function dijagonala(matrica) {
  let ukupno = 0;
  for (let i = 0; i < matrica.length; i++) {
    ukupno += matrica[i][i];
  }
  return ukupno;
}`,
    prepisan: `
function trag(tablica) {
  let s = 0;
  for (let r = 0; r < tablica.length; r++) { s += tablica[r][r]; }
  return s;
}
function ukupnaSuma(tablica) {
  let s = 0;
  for (let r = 0; r < tablica.length; r++) {
    for (let c = 0; c < tablica[r].length; c++) { s += tablica[r][c]; }
  }
  return s;
}`,
    drugi: `
function zbrojMatrice(matrica) {
  return matrica.flat().reduce((s, x) => s + x, 0);
}
function dijagonala(matrica) {
  return matrica.reduce((s, redak, i) => s + redak[i], 0);
}`,
  },
];

// Formule: vrsta je tocna, preimenovana ili razlicita.
export const FORMULA_PAROVI = [
  ["a + b", "b + a", "tocna"],
  ["E = m c^2", "E = m·c^2", "tocna"],
  ["\\frac{a+b}{2}", "(b + a) / 2", "tocna"],
  ["\\sqrt{x^2 + y^2}", "sqrt(y^2 + x^2)", "tocna"],
  ["y = k x + l", "y = l + k x", "tocna"],
  ["a^2 + 2 a b + b^2", "b^2 + 2 b a + a^2", "tocna"],
  ["F = m a", "a m = F", "tocna"],
  ["v = s / t", "v = s * t^(-1)", "tocna"],
  ["\\alpha + \\beta = \\gamma", "γ = β + α", "tocna"],
  ["x_1 + x_2", "x2 + x1", "tocna"],
  ["E = m c^2", "Q = a b^2", "preimenovana"],
  ["y = k x + l", "s = p t + q", "preimenovana"],
  ["F = m a", "P = q r", "preimenovana"],
  ["a^2 + b^2 = c^2", "x^2 + y^2 = z^2", "preimenovana"],
  ["v = s / t", "u = d / w", "preimenovana"],
  ["\\frac{-b + \\sqrt{b^2 - 4 a c}}{2 a}", "\\frac{-q + \\sqrt{q^2 - 4 p r}}{2 p}", "preimenovana"],
  ["a^2 + b^2 = c^2", "a^2 - b^2 = c^2", "razlicita"],
  ["E = m c^2", "E = m c^3", "razlicita"],
  ["y = k x + l", "y = k x^2 + l", "razlicita"],
  ["sin(x)^2 + cos(x)^2 = 1", "sin(x)^2 - cos(x)^2 = 1", "razlicita"],
  ["F = m a", "F = m / a", "razlicita"],
  ["a + b + c", "a + b - c", "razlicita"],
  ["\\frac{a}{b + c}", "\\frac{a}{b} + c", "razlicita"],
  ["log(a b) = log(a) + log(b)", "log(a + b) = log(a) + log(b)", "razlicita"],
];
