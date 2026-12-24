// Peti krug poboljšanja, izvan produkcije: pravi seminarski stil,
// dugi radovi, prepisivanje s izmjenom redoslijeda, umetanje vlastitog
// teksta, AI parafraza u više koraka, hrvatski dijalekti i tipfeleri.
// Stari simetrični hibrid četvrtog kruga uspoređuje se s asimetričnom
// procjenom udjela prepisanog iz src/dugi-rad.ts. Mjeri se razvrstavanje
// (ima li prepisanog dijela) i pogreška procjene udjela. Modeli lokalno,
// cache u ~/.cache/embed-proto, tekst ne izlazi van.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { usporediParafrazu } from "../src/parafraza.ts";
import {
  podijeliRecenice, usporediVektore, kosinus, KALIBRACIJA_4,
} from "../src/semantika.ts";
import { usporediPolaritet, usporediPolaritetParova } from "../src/negacija.ts";
import { ocistiSeminarski, procjenaDugogRada } from "../src/dugi-rad.ts";
import { slucajevi, okvir, TEME } from "./skup-seminarski.mjs";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

const svi = slucajevi();
const r3 = (x) => Math.round(x * 1000) / 1000;
const prosjek = (xs) => xs.length
  ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length * 10) / 10 : 0;

function metrike(rs, kljuc, prag) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const r of rs) {
    const pred = typeof kljuc === "function" ? kljuc(r) : r[kljuc] >= prag;
    if (pred && r.pozitivan) tp++; else if (pred) fp++;
    else if (r.pozitivan) fn++; else tn++;
  }
  const preciznost = tp + fp ? tp / (tp + fp) : 0;
  const odaziv = tp + fn ? tp / (tp + fn) : 0;
  const f1 = preciznost + odaziv
    ? 2 * preciznost * odaziv / (preciznost + odaziv) : 0;
  return { tp, fp, fn, tn, tocnost: r3((tp + tn) / rs.length),
    preciznost: r3(preciznost), odaziv: r3(odaziv), f1: r3(f1) };
}
function najboljiPrag(rs, kljuc) {
  let best = null;
  for (let prag = 2; prag <= 95; prag += 1) {
    const m = metrike(rs, kljuc, prag);
    if (!best || m.f1 > best.m.f1) best = { prag, m };
  }
  return best;
}
const mae = (rs, kljuc) => r3(rs.reduce(
  (s, r) => s + Math.abs(r[kljuc] / 100 - r.udio), 0) / rs.length);

// Priprema: očišćena tijela i rečenice, kao u procjenaDugogRada.
for (const s of svi) {
  s.tijeloRad = ocistiSeminarski(s.rad).tijelo;
  s.tijeloIzvor = ocistiSeminarski(s.izvor).tijelo;
  s.recRad = podijeliRecenice(s.tijeloRad);
  s.recIzvor = podijeliRecenice(s.tijeloIzvor);
}

async function mjeriModel(nazivModela, kljucKalibracije) {
  const t0 = Date.now();
  const extractor = await pipeline("feature-extraction", nazivModela,
    { quantized: true });
  const ucitavanjeMs = Date.now() - t0;

  // Embedding svake jedinstvene rečenice jednom, u skupinama.
  const jedinstvene = [...new Set(svi.flatMap(
    (s) => [...s.recRad, ...s.recIzvor]))];
  const t1 = Date.now();
  const mapa = new Map();
  for (let i = 0; i < jedinstvene.length; i += 64) {
    const dio = jedinstvene.slice(i, i + 64);
    const out = await extractor(dio, { pooling: "mean", normalize: true });
    out.tolist().forEach((v, j) => mapa.set(dio[j], v));
  }
  const embeddingMs = Date.now() - t1;
  const vektori = (recenice) => recenice.map((r) => mapa.get(r));

  const kal = KALIBRACIJA_4[kljucKalibracije];
  const rezultati = [];
  const t2 = Date.now();
  for (const s of svi) {
    const va = vektori(s.recRad), vb = vektori(s.recIzvor);
    // Stari hibrid četvrtog kruga: simetričan prosjek, Dice korijena,
    // kazna za suprotnost do 65 bodova.
    const sem = usporediVektore(va, vb);
    const otisciKorijeni = usporediParafrazu(s.tijeloRad, s.tijeloIzvor);
    const najboljiZaB = vb.map((v) => {
      let bi = 0, bs = -Infinity;
      va.forEach((u, i) => { const sc = kosinus(u, v); if (sc > bs) { bs = sc; bi = i; } });
      return bi;
    });
    const obostrani = sem.parovi.filter(
      (p) => najboljiZaB[p.indeksB] === p.indeksA);
    const jakost = obostrani.length
      ? usporediPolaritetParova(s.recRad, s.recIzvor, obostrani).jakost
      : usporediPolaritet(s.tijeloRad, s.tijeloIzvor).jakost;
    const stari = Math.max(0,
      kal.tezinaSemantike *
        Math.min(1, Math.max(0,
          (sem.prosjekNajboljih - kal.low) / (kal.high - kal.low))) * 100 +
      (1 - kal.tezinaSemantike) * otisciKorijeni - jakost * 65);

    const nova = procjenaDugogRada(s.rad, s.izvor,
      { vektoriRad: va, vektoriIzvor: vb });
    const bezModela = procjenaDugogRada(s.rad, s.izvor);
    rezultati.push({
      tema: s.tema, naziv: s.naziv, vrsta: s.vrsta,
      udio: s.udio, pozitivan: s.pozitivan,
      stari: Math.round(stari * 10) / 10,
      nova: nova.procjenaPostotak,
      bezModela: bezModela.procjenaPostotak,
      zastavica: nova.zastavica,
      semPokrivenostRijeci: r3(nova.semantika.pokrivenostRijeci),
      semMekana: r3(nova.semantika.mekanaPokrivenost),
      korijeniMekana: r3(nova.korijeniMekana),
      korijeniIznadPraga: r3(nova.korijeniIznadPraga),
      sidraProcjena: nova.sidraProcjenaUdjela === null ? null : r3(nova.sidraProcjenaUdjela),
      sidraUdio: nova.sidra.udioA === null ? null : r3(nova.sidra.udioA),
      otisci: nova.otisciPostotak,
      premjestenost: r3(nova.semantika.premjestenost),
      najduljiSegment: nova.semantika.najduljiSegmentRecenica,
      udioIzvora: r3(nova.semantika.udioIzvora),
      rijeciRad: nova.rijeciRad,
    });
  }
  const mjerenjeMs = Date.now() - t2;

  // Podjela po temama: parne kalibracija, neparne provjera.
  const kalSet = rezultati.filter((r) => r.tema % 2 === 0);
  const prov = rezultati.filter((r) => r.tema % 2 === 1);
  const pragStari = najboljiPrag(kalSet, "stari");
  const pragNova = najboljiPrag(kalSet, "nova");
  const pragBez = najboljiPrag(kalSet, "bezModela");

  const poVrsti = {};
  for (const vrsta of [...new Set(rezultati.map((r) => r.vrsta))]) {
    const rs = rezultati.filter((r) => r.vrsta === vrsta);
    poVrsti[vrsta] = {
      n: rs.length, udio: prosjek(rs.map((r) => r.udio * 100)),
      stari: prosjek(rs.map((r) => r.stari)),
      nova: prosjek(rs.map((r) => r.nova)),
      bezModela: prosjek(rs.map((r) => r.bezModela)),
      semPokrivenostRijeci: prosjek(rs.map((r) => r.semPokrivenostRijeci * 100)),
      korijeniMekana: prosjek(rs.map((r) => r.korijeniMekana * 100)),
      korijeniIznadPraga: prosjek(rs.map((r) => r.korijeniIznadPraga * 100)),
      sidraProcjena: prosjek(rs.filter((r) => r.sidraProcjena !== null).map((r) => r.sidraProcjena * 100)),
      otisci: prosjek(rs.map((r) => r.otisci)),
      premjestenost: prosjek(rs.map((r) => r.premjestenost * 100)) / 100,
      najduljiSegment: prosjek(rs.map((r) => r.najduljiSegment)),
      zastavica: rs.filter((r) => r.zastavica).length + "/" + rs.length,
    };
  }
  const pogreske = prov.filter((r) =>
    (r.nova >= pragNova.prag) !== r.pozitivan)
    .map((r) => (r.pozitivan ? "FN " : "FP ") + r.vrsta + " " + r.naziv +
      " nova=" + r.nova + " stari=" + r.stari + " udio=" + r.udio);

  return {
    model: nazivModela, ucitavanjeMs,
    jedinstvenihRecenica: jedinstvene.length,
    embeddingMs, msPoRecenici: Math.round(
      embeddingMs / jedinstvene.length * 10) / 10,
    mjerenjeMs, msPoSlucaju: Math.round(mjerenjeMs / rezultati.length),
    kalibracijaN: kalSet.length, provjeraN: prov.length,
    stariHibrid: { prag: pragStari.prag,
      provjera: metrike(prov, "stari", pragStari.prag),
      maeUdjelaProvjera: mae(prov, "stari") },
    novaProcjena: { prag: pragNova.prag,
      provjera: metrike(prov, "nova", pragNova.prag),
      maeUdjelaProvjera: mae(prov, "nova") },
    bezModela: { prag: pragBez.prag,
      provjera: metrike(prov, "bezModela", pragBez.prag),
      maeUdjelaProvjera: mae(prov, "bezModela") },
    zastavicaProvjera: metrike(prov, (r) => r.zastavica),
    poVrsti, pogreske,
  };
}

const izlaz = {
  slucajeva: svi.length,
  pozitivnih: svi.filter((s) => s.pozitivan).length,
  negativnih: svi.filter((s) => !s.pozitivan).length,
  modeli: [],
};
for (const [model, kljuc] of [
  ["Xenova/paraphrase-multilingual-mpnet-base-v2", "mpnet"],
  ["Xenova/paraphrase-multilingual-MiniLM-L12-v2", "minilm"],
]) {
  izlaz.modeli.push(await mjeriModel(model, kljuc));
}

// Performanse na dugom radu bez modela: izvor ponovljen do oko
// 3.000 riječi prema izvornom izvoru i prema drugoj temi.
{
  const s = svi[0];
  const dugRad = okvir(Array(6).fill(TEME[0].recenice).flat(), TEME[0].naslov);
  const t = Date.now();
  const r = procjenaDugogRada(dugRad, s.izvor);
  izlaz.dugiRadBezModela = {
    rijeciRad: r.rijeciRad, recenicaRad: r.recenicaRad,
    procjenaPostotak: r.procjenaPostotak, ms: Date.now() - t,
  };
}

console.log(JSON.stringify(izlaz, null, 1));
