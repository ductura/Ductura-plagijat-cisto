// Četvrti krug poboljšanja, izvan produkcije: popravljena kazna za
// suprotnost (opseg negacije, konkordancija, negacija na obje strane,
// antonimi uz kontekst), veći skup (350 parova, od toga 120 usmjerenih
// na negaciju), jakost kazne ponderiran prosjek po parovima rečenica,
// kalibracija ponovno. Modeli lokalno, cache u ~/.cache/embed-proto
// (EMBED_CACHE), tekst ne izlazi van.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { usporediParafrazu } from "../src/parafraza.ts";
import { podijeliRecenice, usporediVektore, kosinus } from "../src/semantika.ts";
import { usporediPolaritet, usporediPolaritetParova } from "../src/negacija.ts";
import { sviParovi } from "./skup-veliki.mjs";
import { paroviNegacija } from "./skup-negacija.mjs";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

const parovi = [...sviParovi(), ...paroviNegacija()];
const r3 = (x) => Math.round(x * 1000) / 1000;
const prosjek = (xs) => xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length * 10) / 10 : 0;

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
  return { tp, fp, fn, tn, tocnost: (tp + tn) / rs.length, preciznost, odaziv, f1 };
}
function najboljiPrag(rs, kljuc) {
  let best = null;
  for (let prag = 5; prag <= 95; prag += 1) {
    const m = metrike(rs, kljuc, prag);
    if (!best || m.f1 > best.m.f1) best = { prag, m };
  }
  return best;
}

async function mjeriModel(nazivModela) {
  const t0 = Date.now();
  const extractor = await pipeline("feature-extraction", nazivModela, { quantized: true });
  const ucitavanjeMs = Date.now() - t0;
  const cache = new Map();
  let recenica = 0;
  async function vektori(tekst) {
    if (!cache.has(tekst)) {
      const rs = podijeliRecenice(tekst);
      recenica += rs.length;
      const out = await extractor(rs, { pooling: "mean", normalize: true });
      cache.set(tekst, out.tolist());
    }
    return cache.get(tekst);
  }
  const t1 = Date.now();
  const rezultati = [];
  for (const par of parovi) {
    const [va, vb] = [await vektori(par.a), await vektori(par.b)];
    const sem = usporediVektore(va, vb);
    const otisci = usporediParafrazu(par.a, par.b);
    const najboljiZaB = vb.map((v) => {
      let bi = 0, bs = -Infinity;
      va.forEach((u, i) => { const sc = kosinus(u, v); if (sc > bs) { bs = sc; bi = i; } });
      return bi;
    });
    const obostrani = sem.parovi.filter((p) => najboljiZaB[p.indeksB] === p.indeksA);
    const paroviPol = usporediPolaritetParova(
      podijeliRecenice(par.a), podijeliRecenice(par.b), obostrani);
    const polaritet = usporediPolaritet(par.a, par.b);
    // Jakost za kaznu: ponderiran prosjek po obostranim parovima.
    // Najjača ostaje za zastavicu u izvještaju, ne za postotak.
    const jakost = obostrani.length ? paroviPol.jakost : polaritet.jakost;
    rezultati.push({ ...par, kosinus: sem.prosjekNajboljih, otisci, jakost });
  }
  const mjerenjeMs = Date.now() - t1;
  const dim = (await vektori(parovi[0].a))[0].length;

  // Hibrid s parametrima: skaliranje kosinusa [low, high] na 0..100,
  // težina semantike w, kazna za suprotnost do k bodova.
  const hibrid = (r, low, high, w, k) => Math.max(0,
    w * Math.min(1, Math.max(0, (r.kosinus - low) / (high - low))) * 100 +
    (1 - w) * r.otisci - r.jakost * k);
  const sHibridom = (rs, low, high, w, k) =>
    rs.map((r) => ({ ...r, h: hibrid(r, low, high, w, k) }));

  // Podjela po temama: parne teme kalibracija, neparne provjera.
  // Testni parovi (tema 50) idu u provjeru.
  const kal = rezultati.filter((r) => r.tema !== 50 && r.tema % 2 === 0);
  const prov = rezultati.filter((r) => r.tema === 50 || r.tema % 2 === 1);

  // Fiksni parametri drugog kruga.
  const fiksKal = sHibridom(kal, 0.45, 0.90, 0.6, 55);
  const fiksPrag = najboljiPrag(fiksKal, "h");
  const fiksProv = metrike(sHibridom(prov, 0.45, 0.90, 0.6, 55), "h", fiksPrag.prag);

  // Kalibracija skaliranja, težine i kazne na kalibracijskoj polovici.
  let best = null;
  for (const low of [0.30, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65]) {
    for (const high of [0.80, 0.85, 0.90, 0.93, 0.96]) {
      if (high - low < 0.2) continue;
      for (const w of [0.5, 0.6, 0.7, 0.8]) {
        for (const k of [35, 45, 55, 65]) {
          const b = najboljiPrag(sHibridom(kal, low, high, w, k), "h");
          if (!best || b.m.f1 > best.f1) best = { low, high, w, k, prag: b.prag, f1: b.m.f1 };
        }
      }
    }
  }
  const provH = sHibridom(prov, best.low, best.high, best.w, best.k);
  const kalProv = metrike(provH, "h", best.prag);

  // Po vrsti na provjernoj polovici, globalni prag i prag po vrsti
  // biran na kalibraciji (pozitivi te vrste prema svim negativima).
  const kalH = sHibridom(kal, best.low, best.high, best.w, best.k);
  const poVrsti = {};
  for (const vrsta of [...new Set(rezultati.map((r) => r.vrsta))]) {
    const rsProv = provH.filter((r) => r.vrsta === vrsta);
    const pozitivna = rsProv[0]?.parafraza;
    const pogodaka = rsProv.filter((r) => (r.h >= best.prag) === r.parafraza).length;
    let pragVrsti = null, tocnostVrsti = null;
    if (pozitivna) {
      const kalVrsta = kalH.filter((r) => r.vrsta === vrsta || !r.parafraza);
      pragVrsti = najboljiPrag(kalVrsta, "h").prag;
      const rs = provH.filter((r) => r.vrsta === vrsta || !r.parafraza);
      tocnostVrsti = r3(metrike(rs, "h", pragVrsti).tocnost);
    }
    poVrsti[vrsta] = {
      nProvjera: rsProv.length,
      kosinus: r3(prosjek(rsProv.map((r) => r.kosinus * 100)) / 100),
      hibrid: prosjek(rsProv.map((r) => r.h)),
      tocnoGlobalniPrag: pogodaka + "/" + rsProv.length,
      pragPoVrsti: pragVrsti, tocnostSPragomVrsti: tocnostVrsti,
    };
  }
  const pogreske = provH.filter((r) => (r.h >= best.prag) !== r.parafraza)
    .map((r) => (r.parafraza ? "FN " : "FP ") + r.vrsta + " " + r.naziv +
      " h=" + Math.round(r.h * 10) / 10 + " kos=" + r3(r.kosinus));

  return {
    model: nazivModela, dim, ucitavanjeMs, mjerenjeMs, recenica,
    msPoRecenici: Math.round(mjerenjeMs / recenica * 10) / 10,
    kalibracijaN: kal.length, provjeraN: prov.length,
    fiksniParametri: { prag: fiksPrag.prag, provjera: {
      tocnost: r3(fiksProv.tocnost), f1: r3(fiksProv.f1), fp: fiksProv.fp, fn: fiksProv.fn } },
    kalibrirano: { ...best, f1Kalibracija: r3(best.f1), provjera: {
      tocnost: r3(kalProv.tocnost), preciznost: r3(kalProv.preciznost),
      odaziv: r3(kalProv.odaziv), f1: r3(kalProv.f1), fp: kalProv.fp, fn: kalProv.fn } },
    poVrsti, pogreske, _rezultati: rezultati,
  };
}

const izlaz = { parova: parovi.length, modeli: [] };
const poModelu = [];
for (const m of ["Xenova/paraphrase-multilingual-MiniLM-L12-v2",
                 "Xenova/paraphrase-multilingual-mpnet-base-v2"]) {
  const rez = await mjeriModel(m);
  poModelu.push(rez._rezultati); delete rez._rezultati;
  izlaz.modeli.push(rez);
}

// Ansambl: prosjek kosinusa oba modela, ista kalibracija. I varijanta
// kazne samo kad je jakost suprotnosti barem 0,5, na MiniLM.
{
  const ans = poModelu[0].map((r, i) => ({ ...r,
    kosinus: (r.kosinus + poModelu[1][i].kosinus) / 2,
    jakost: Math.max(r.jakost, poModelu[1][i].jakost) }));
  const hibrid = (r, low, high, w, k, pragJakosti = 0) => Math.max(0,
    w * Math.min(1, Math.max(0, (r.kosinus - low) / (high - low))) * 100 +
    (1 - w) * r.otisci - (r.jakost >= pragJakosti ? r.jakost * k : 0));
  const kalibriraj = (rs, pragJakosti = 0) => {
    const kal = rs.filter((r) => r.tema !== 50 && r.tema % 2 === 0);
    const prov = rs.filter((r) => r.tema === 50 || r.tema % 2 === 1);
    let best = null;
    for (const low of [0.30, 0.40, 0.45, 0.50, 0.55, 0.60]) {
      for (const high of [0.80, 0.85, 0.90, 0.93]) {
        if (high - low < 0.2) continue;
        for (const w of [0.5, 0.6, 0.7, 0.8]) {
          for (const k of [35, 45, 55, 65]) {
            const b = najboljiPrag(kal.map((r) => ({ ...r, h: hibrid(r, low, high, w, k, pragJakosti) })), "h");
            if (!best || b.m.f1 > best.f1) best = { low, high, w, k, prag: b.prag, f1: b.m.f1 };
          }
        }
      }
    }
    const m = metrike(prov.map((r) => ({ ...r, h: hibrid(r, best.low, best.high, best.w, best.k, pragJakosti) })), "h", best.prag);
    return { ...best, f1Kalibracija: r3(best.f1), provjera: {
      tocnost: r3(m.tocnost), preciznost: r3(m.preciznost), odaziv: r3(m.odaziv),
      f1: r3(m.f1), fp: m.fp, fn: m.fn } };
  };
  izlaz.ansambl = kalibriraj(ans);
  // Lažne kazne: pozitivni parovi s jakosti suprotnosti, i odaziv kazne
  // na suprotnim tvrdnjama. Cilj četvrtog kruga je nula lažnih.
  for (const [ime, rs] of [["minilm", poModelu[0]], ["mpnet", poModelu[1]], ["ansambl", ans]]) {
    const poz = rs.filter((r) => r.parafraza);
    const sup = rs.filter((r) => r.vrsta === "suprotna tvrdnja");
    izlaz["kazna_" + ime] = {
      lazneJake: poz.filter((r) => r.jakost >= 0.5).length + "/" + poz.length,
      lazneBiloKakve: poz.filter((r) => r.jakost > 0.3).length + "/" + poz.length,
      suprotneUhvacene: sup.filter((r) => r.jakost >= 0.5).length + "/" + sup.length,
      prosjecnaJakostPozitivni: r3(poz.reduce((x, r) => x + r.jakost, 0) / poz.length),
      prosjecnaJakostSuprotne: r3(sup.reduce((x, r) => x + r.jakost, 0) / sup.length),
      primjeriLaznih: poz.filter((r) => r.jakost > 0.3)
        .map((r) => r.naziv + " jakost=" + r3(r.jakost)),
    };
  }
}

console.log(JSON.stringify(izlaz, null, 1));
