// Kalibracija praga semantičkog hibrida na skupu od 100 parova plus
// postojećih 17, izvan produkcije. Model lokalno, kao u
// bench/semantika-mjerenje.mjs. Mjeri: stari hibrid, hibrid s kaznom
// za suprotnu tvrdnju, težine semantike, prag po F1 na kalibracijskoj
// polovici i provjera na drugoj polovici, spajanje odlomaka na
// primjeru dokumenta s ubačenim prepisanih odlomkom.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { TESTNI_PAROVI, usporediParafrazu } from "../src/parafraza.ts";
import { podijeliRecenice, usporediVektore, hibridniRezultat, skalirajSemantiku, kosinus } from "../src/semantika.ts";
import { usporediPolaritet, kaznaZaSuprotnost, usporediPolaritetParova } from "../src/negacija.ts";
import { spojiOdlomke, pokrivenostOdlomcima } from "../src/odlomci.ts";
import { parovi100, TEME } from "./skup-100.mjs";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

const stari = TESTNI_PAROVI.map((p) => ({ ...p, vrsta: p.parafraza ? "parafraza" : "nepovezano" }));
const parovi = [...parovi100(), ...stari];

const t0 = Date.now();
const extractor = await pipeline("feature-extraction",
  "Xenova/paraphrase-multilingual-MiniLM-L12-v2", { quantized: true });
const ucitavanjeMs = Date.now() - t0;

const cache = new Map();
async function vektori(tekst) {
  if (!cache.has(tekst)) {
    const recenice = podijeliRecenice(tekst);
    const out = await extractor(recenice, { pooling: "mean", normalize: true });
    cache.set(tekst, out.tolist());
  }
  return cache.get(tekst);
}

const rezultati = [];
const t1 = Date.now();
for (const par of parovi) {
  const [va, vb] = [await vektori(par.a), await vektori(par.b)];
  const sem = usporediVektore(va, vb);
  const otisci = usporediParafrazu(par.a, par.b);
  const hibrid = hibridniRezultat(sem.prosjekNajboljih, otisci).postotak;
  const polaritet = usporediPolaritet(par.a, par.b);
  // Samo obostrano najbolji parovi: rečenica iz A čiji je najbolji
  // par u B, a toj rečenici iz B je ona najbolji par u A. Inače se
  // polaritet uspoređuje među različitim rečenicama.
  const najboljiZaB = vb.map((v) => {
    let bi = 0, bs = -Infinity;
    va.forEach((u, i) => { const sc = kosinus(u, v); if (sc > bs) { bs = sc; bi = i; } });
    return bi;
  });
  const obostrani = sem.parovi.filter((p) => najboljiZaB[p.indeksB] === p.indeksA);
  const paroviPol = usporediPolaritetParova(
    podijeliRecenice(par.a), podijeliRecenice(par.b), obostrani);
  // Jakost za kaznu: najjači par rečenica, ali barem prosjek, i ne
  // slabije od usporedbe cijelog teksta kad parova nema.
  const jakost = Math.max(paroviPol.najjaca, paroviPol.prosjecna,
    sem.parovi.length ? 0 : polaritet.jakost);
  const kazna = kaznaZaSuprotnost({ jakost });
  rezultati.push({
    naziv: par.naziv, vrsta: par.vrsta, parafraza: par.parafraza,
    kosinus: Math.round(sem.prosjekNajboljih * 1000) / 1000,
    otisci, hibrid,
    hibrid2: Math.max(0, Math.round((hibrid - kazna) * 10) / 10),
    kazna, jakost, suprotno: jakost >= 0.5,
    razlozi: paroviPol.razlozi.length ? paroviPol.razlozi : polaritet.razlozi,
    semantikaPostotak: skalirajSemantiku(sem.prosjekNajboljih),
  });
}
const mjerenjeMs = Date.now() - t1;

const prosjek = (xs) => Math.round(xs.reduce((s, x) => s + x, 0) / xs.length * 10) / 10;
for (const vrsta of [...new Set(rezultati.map((r) => r.vrsta))]) {
  const rs = rezultati.filter((r) => r.vrsta === vrsta);
  console.log(vrsta, "n=" + rs.length,
    "kosinus", prosjek(rs.map((r) => r.kosinus * 100)) / 100,
    "otisci", prosjek(rs.map((r) => r.otisci)),
    "hibrid", prosjek(rs.map((r) => r.hibrid)),
    "hibrid2", prosjek(rs.map((r) => r.hibrid2)),
    "kazna>0", rs.filter((r) => r.kazna > 0).length);
}

function metrike(rs, kljuc, prag) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const r of rs) {
    const pred = r[kljuc] >= prag;
    if (pred && r.parafraza) tp++; else if (pred) fp++;
    else if (r.parafraza) fn++; else tn++;
  }
  const preciznost = tp + fp ? tp / (tp + fp) : 0;
  const odaziv = tp + fn ? tp / (tp + fn) : 0;
  const f1 = preciznost + odaziv ? 2 * preciznost * odaziv / (preciznost + odaziv) : 0;
  return { tp, fp, fn, tn, tocnost: (tp + tn) / rs.length, preciznost, odaziv, f1,
    fpr: fp + tn ? fp / (fp + tn) : 0 };
}
const r3 = (x) => Math.round(x * 1000) / 1000;
function najboljiPrag(rs, kljuc) {
  let best = null;
  for (let prag = 5; prag <= 95; prag += 1) {
    const m = metrike(rs, kljuc, prag);
    if (!best || m.f1 > best.m.f1) best = { prag, m };
  }
  return best;
}

// Podjela po temama: parni indeksi kalibracija, neparni provjera, da se
// prag ne bira i ne ocjenjuje na istim parovima. Postojećih 17 ide u
// provjeru, jer su na njima birane izvorne težine.
const kalibracija = rezultati.slice(0, 100).filter((_, i) => Math.floor(i / 4) % 2 === 0);
const provjera = [...rezultati.slice(0, 100).filter((_, i) => Math.floor(i / 4) % 2 === 1),
  ...rezultati.slice(100)];
console.log("kalibracija n=" + kalibracija.length, "provjera n=" + provjera.length);
for (const kljuc of ["otisci", "hibrid", "hibrid2"]) {
  const b = najboljiPrag(kalibracija, kljuc);
  const m = metrike(provjera, kljuc, b.prag);
  const sve = najboljiPrag(rezultati, kljuc);
  console.log(kljuc, "prag s kalibracije", b.prag,
    "F1 kalibracija", r3(b.m.f1),
    "| provjera tocnost", r3(m.tocnost), "preciznost", r3(m.preciznost),
    "odaziv", r3(m.odaziv), "F1", r3(m.f1), "FP", m.fp, "FN", m.fn,
    "| prag na svemu", sve.prag, "F1", r3(sve.m.f1), "tocnost", r3(sve.m.tocnost));
}
// Težine semantike i najveća kazna na kalibraciji; najbolja kombinacija
// ocjenjuje se na provjernoj polovici.
let najboljaKomb = null;
for (const w of [0.4, 0.5, 0.6, 0.7, 0.8]) {
  for (const k of [0, 25, 35, 45, 55]) {
    const rs = kalibracija.map((r) => ({ ...r,
      h: Math.max(0, w * r.semantikaPostotak + (1 - w) * r.otisci - r.jakost * k) }));
    const b = najboljiPrag(rs, "h");
    console.log("tezina", w, "kazna do", k, "prag", b.prag, "F1 kalibracija", r3(b.m.f1));
    if (!najboljaKomb || b.m.f1 > najboljaKomb.f1) {
      najboljaKomb = { w, k, prag: b.prag, f1: b.m.f1 };
    }
  }
}
const provKomb = provjera.map((r) => ({ ...r,
  h: Math.max(0, najboljaKomb.w * r.semantikaPostotak +
    (1 - najboljaKomb.w) * r.otisci - r.jakost * najboljaKomb.k) }));
const mKomb = metrike(provKomb, "h", najboljaKomb.prag);
console.log("najbolja kombinacija s kalibracije", JSON.stringify(najboljaKomb),
  "| provjera tocnost", r3(mKomb.tocnost), "preciznost", r3(mKomb.preciznost),
  "odaziv", r3(mKomb.odaziv), "F1", r3(mKomb.f1), "FP", mKomb.fp, "FN", mKomb.fn);
// Pogreške hibrida2 na pragu s kalibracije.
const prag2 = najboljiPrag(kalibracija, "hibrid2").prag;
console.log("pogreske hibrid2 prag", prag2);
for (const r of rezultati) {
  if ((r.hibrid2 >= prag2) !== r.parafraza) {
    console.log(r.parafraza ? "FN" : "FP", r.vrsta, r.naziv,
      "kosinus", r.kosinus, "otisci", r.otisci, "hibrid", r.hibrid,
      "kazna", r.kazna, "hibrid2", r.hibrid2, r.razlozi.join("; "));
  }
}

// Spajanje odlomaka: dokument A ima 5 tema, dokument B parafraze tema
// 1, 2 i 3 zaredom među nepovezanim rečenicama.
const dokA = TEME.slice(0, 5).map((t) => t.a).join(" ");
const dokB = [TEME[10].a, TEME[1].p, TEME[2].p, TEME[3].p, TEME[12].a].join(" ");
const [va, vb] = [await vektori(dokA), await vektori(dokB)];
const semDok = usporediVektore(vb, va);
const odlomci = spojiOdlomke(semDok.parovi, { prag: 0.75 });
console.log("odlomci: recenica B", vb.length, "A", va.length,
  "parova iznad 0,75", semDok.parovi.filter((p) => p.slicnost >= 0.75).length,
  "odlomaka", odlomci.length, JSON.stringify(odlomci),
  "pokrivenost", pokrivenostOdlomcima(odlomci, vb.length));
console.log("ucitavanje ms", ucitavanjeMs, "mjerenje ms", mjerenjeMs,
  "jedinstvenih tekstova", cache.size);
