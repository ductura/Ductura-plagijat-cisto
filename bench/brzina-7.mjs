// Brzina, sedmi krug: rad od 8.000 riječi prema indeksu od
// 100.000 radova, simulirano. Indeks se ne gradi iz pravih tekstova
// (100.000 radova ne postoji u prototipu), nego izravno u tipizirana
// polja s realnom gustoćom otisaka: prosječan indeksirani rad
// 1.500 riječi daje oko 600 otisaka nakon winnowinga, ukupno oko
// 60 milijuna otisaka. U upit se ugrađuje prepisan dio iz jednog
// dokumenta. Mjeri se stari put (SHA-256, Map stringova) i novi
// (kotrljajući hash, sortirana polja, binarno pretraživanje), te
// semantički predfilter centroidima 100.000 x 384 i x 768.
import { fingerprints, MemoryIndex } from "../src/plagijat.ts";
import { brziOtisci, BrziIndeks, najslicnijiCentroidi } from "../src/brzi-indeks.ts";

const r1 = (x) => Math.round(x * 10) / 10;
function mjeri(naziv, fn, ponavljanja = 5) {
  const vremena = [];
  let rezultat;
  for (let i = 0; i < ponavljanja; i++) {
    const t = performance.now();
    rezultat = fn();
    vremena.push(performance.now() - t);
  }
  vremena.sort((a, b) => a - b);
  return { naziv, medijanMs: r1(vremena[Math.floor(vremena.length / 2)]),
    minMs: r1(vremena[0]), rezultat };
}

// Sintetički tekst s Zipf raspodjelom riječi, deterministički.
function tekst(rijeci, sjeme = 7, vokabular = 20000) {
  let s = sjeme >>> 0;
  const slucajno = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const out = new Array(rijeci);
  for (let i = 0; i < rijeci; i++) {
    const rang = Math.floor(Math.pow(slucajno(), 2.2) * vokabular);
    out[i] = "rijec" + rang;
  }
  return out.join(" ");
}

const izlaz = {};
const rad8000 = tekst(8000, 11);
const izvor3000 = tekst(3000, 23);
// Rad s prepisanih 2.000 riječi iz izvora usred vlastitog teksta.
const rijeciIzvora = izvor3000.split(" ");
const radPrepisan = tekst(3000, 31) + " " +
  rijeciIzvora.slice(500, 2500).join(" ") + " " + tekst(3000, 47);

// 1. Računanje otisaka rada od 8.000 riječi, stari i novi put.
{
  const stari = mjeri("stari otisci", () => fingerprints(rad8000).length);
  const novi = mjeri("brzi otisci", () => brziOtisci(rad8000).length);
  izlaz.otisak8000 = {
    stariMs: stari.medijanMs, stariBroj: stari.rezultat,
    brziMs: novi.medijanMs, brziBroj: novi.rezultat,
    ubrzanje: r1(stari.medijanMs / Math.max(novi.medijanMs, 0.01)),
  };
}

// 2. Simulirani indeks: 100.000 radova, 600 otisaka po radu.
{
  const DOKUMENATA = 100000, PO_DOKUMENTU = 600;
  const ukupno = DOKUMENATA * PO_DOKUMENTU;
  const hashovi = new Uint32Array(ukupno);
  const dokumenti = new Uint32Array(ukupno);
  let s = 123456789;
  const tGen = performance.now();
  for (let d = 0; d < DOKUMENATA; d++) {
    const baza = d * PO_DOKUMENTU;
    for (let i = 0; i < PO_DOKUMENTU; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      // Miješanje bitova, LCG sam daje slabe niske bitove.
      let h = s ^ (s >>> 16);
      h = Math.imul(h, 0x45d9f3b) >>> 0;
      hashovi[baza + i] = (h ^ (h >>> 16)) >>> 0;
      dokumenti[baza + i] = d;
    }
  }
  // Ugrađen izvor: otisci prepisanog dijela upita u dokument 4242.
  const otisciUpita = brziOtisci(radPrepisan);
  const baza4242 = 4242 * PO_DOKUMENTU;
  otisciUpita.slice(0, PO_DOKUMENTU).forEach((o, i) => {
    hashovi[baza4242 + i] = o.hash;
  });
  const generiranjeMs = performance.now() - tGen;

  const tSort = performance.now();
  const indeks = BrziIndeks.izPolja(hashovi, dokumenti, DOKUMENATA);
  const sortiranjeMs = performance.now() - tSort;

  const upit = mjeri("upit", () => indeks.kandidati(otisciUpita));
  const otisciCistog = brziOtisci(rad8000);
  const cistUpit = mjeri("cist upit", () => indeks.kandidati(otisciCistog));
  izlaz.indeks100k = {
    dokumenata: DOKUMENATA,
    otisakaPoDokumentu: PO_DOKUMENTU,
    otisakaUkupno: indeks.brojOtisaka,
    memorijaMB: r1(indeks.bajtova / 1048576),
    generiranjeMs: Math.round(generiranjeMs),
    sortiranjeMs: Math.round(sortiranjeMs),
    otisakaUpita: otisciUpita.length,
    upitMs: upit.medijanMs,
    najboljiKandidat: upit.rezultat[0],
    kandidataUkupno: upit.rezultat.length,
    cistUpitMs: cistUpit.medijanMs,
    cistKandidata: cistUpit.rezultat.length,
    heapMB: Math.round(process.memoryUsage().heapUsed / 1048576),
    rssMB: Math.round(process.memoryUsage().rss / 1048576),
  };
}

// 3. Stari indeks na manjem skupu, za usporedbu memorije po otisku.
{
  const indeks = new MemoryIndex();
  const t = performance.now();
  for (let i = 0; i < 200; i++) indeks.add("doc" + i, tekst(1500, 100 + i));
  const gradnjaMs = performance.now() - t;
  const provjera = mjeri("stara provjera", () => indeks.check(rad8000).similarityPercent, 3);
  izlaz.stariIndeks200 = {
    dokumenata: 200,
    gradnjaMs: Math.round(gradnjaMs),
    provjera8000Ms: provjera.medijanMs,
    napomena: "Map hex stringova; na 100.000 radova ne stane u memoriju, " +
      "zato se ne mjeri izravno nego se ekstrapolira iz 200 dokumenata",
  };
}

// 4. Semantički predfilter: centroidi 100.000 dokumenata.
for (const dim of [384, 768]) {
  const DOKUMENATA = 100000;
  const matrica = new Float32Array(DOKUMENATA * dim);
  let s = 987654321;
  for (let i = 0; i < matrica.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    matrica[i] = s / 4294967296 - 0.5;
  }
  // Normalizacija redaka, kao kod pravih centroida.
  for (let d = 0; d < DOKUMENATA; d++) {
    let norma = 0;
    const baza = d * dim;
    for (let i = 0; i < dim; i++) norma += matrica[baza + i] * matrica[baza + i];
    norma = Math.sqrt(norma);
    for (let i = 0; i < dim; i++) matrica[baza + i] /= norma;
  }
  const upitVektor = Array.from({ length: dim }, (_, i) => Math.sin(i));
  const mjerenje = mjeri("centroidi " + dim,
    () => najslicnijiCentroidi(matrica, dim, DOKUMENATA, upitVektor, 20), 5);
  izlaz["centroidi" + dim] = {
    dokumenata: DOKUMENATA, dimenzija: dim,
    memorijaMB: r1(matrica.byteLength / 1048576),
    upitMs: mjerenje.medijanMs,
  };
}

// 5. Potvrda kandidata rečenicu po rečenicu: 400 rečenica rada
// prema 20 kandidata po 75 rečenica, kosinus na tipiziranim poljima.
for (const dim of [384, 768]) {
  const recenicaRada = 400, kandidata = 20, recenicaKandidata = 75;
  const rad = new Float32Array(recenicaRada * dim);
  const izvori = new Float32Array(kandidata * recenicaKandidata * dim);
  let s = 555;
  const napuni = (polje) => {
    for (let i = 0; i < polje.length; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      polje[i] = s / 4294967296 - 0.5;
    }
  };
  napuni(rad); napuni(izvori);
  const potvrda = () => {
    let najbolji = 0;
    for (let a = 0; a < recenicaRada; a++) {
      const bazaA = a * dim;
      for (let b = 0; b < kandidata * recenicaKandidata; b++) {
        const bazaB = b * dim;
        let umnozak = 0;
        for (let i = 0; i < dim; i++) umnozak += rad[bazaA + i] * izvori[bazaB + i];
        if (umnozak > najbolji) najbolji = umnozak;
      }
    }
    return najbolji;
  };
  const mjerenje = mjeri("potvrda " + dim, potvrda, 3);
  izlaz["potvrdaKandidata" + dim] = {
    recenicaRada, kandidata, recenicaPoKandidatu: recenicaKandidata,
    parova: recenicaRada * kandidata * recenicaKandidata,
    dimenzija: dim, ms: mjerenje.medijanMs,
  };
}

console.log(JSON.stringify(izlaz, null, 1));
