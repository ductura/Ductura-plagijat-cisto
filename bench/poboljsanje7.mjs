// Sedmi krug poboljšanja, izvan produkcije:
// 1. veći skup AI parafraza lokalnim modelom (80 rečenica, 8 tema,
//    4 stila povratnog prijevoda, bench/parafraze-7.json) i lažno
//    pozitivni na drugom radu iste teme drugog autora,
// 2. rad sastavljen od više izvora i procjena udjela po izvoru
//    ponderirana riječima, uz distraktore svih 8 tema,
// 3. brzina embeddinga za rad od 8.000 riječi (oko 400 rečenica),
//    mpnet i MiniLM; indeks od 100.000 radova mjeri brzina-7.mjs,
// 4. primjer izvješća za nastavnika kao HTML.
// Modeli lokalno, cache u ~/.cache/embed-proto, tekst ne izlazi van.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { kosinus, podijeliRecenice } from "../src/semantika.ts";
import { procjenaDugogRada } from "../src/dugi-rad.ts";
import { dodijeliIzvore, ponderiraniUdjeli } from "../src/vise-izvora.ts";
import { generirajIzvjestajNastavnik } from "../src/izvjestaj-nastavnik.ts";
import { normalizeWords } from "../src/plagijat.ts";
import { TEME } from "./skup-seminarski.mjs";
import { TEME_7 } from "./skup-7.mjs";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

const r3 = (x) => Math.round(x * 1000) / 1000;
const r1 = (x) => Math.round(x * 10) / 10;
const prosjek = (xs) => xs.length ? r3(xs.reduce((s, x) => s + x, 0) / xs.length) : 0;
const medijan = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? r3(s[Math.floor(s.length / 2)]) : 0;
};
const izlaz = {};
const SVE_TEME = [...TEME, ...TEME_7];
const parafraze = JSON.parse(
  readFileSync(new URL("./parafraze-7.json", import.meta.url), "utf8"));

const extractor = await pipeline(
  "feature-extraction",
  "Xenova/paraphrase-multilingual-mpnet-base-v2", { quantized: true });
async function embed(recenice, model = extractor) {
  const out = [];
  for (let i = 0; i < recenice.length; i += 32) {
    const dio = recenice.slice(i, i + 32);
    const r = await model(dio, { pooling: "mean", normalize: true });
    out.push(...r.tolist());
  }
  return out;
}

// ------------------------------------------------------------------
// 1. AI parafraza: detekcija po stilu i temi, lažno pozitivni.
// ------------------------------------------------------------------
{
  const vIzvor = await embed(parafraze.map((p) => p.izvor));
  const vPara = await embed(parafraze.map((p) => p.parafraza));
  const kosinusi = parafraze.map((p, i) => kosinus(vIzvor[i], vPara[i]));

  const poStilu = {};
  const poTemi = {};
  parafraze.forEach((p, i) => {
    (poStilu[p.stil] ??= []).push(kosinusi[i]);
    (poTemi[p.tema] ??= []).push(kosinusi[i]);
  });
  const sazetak = (obj) => Object.fromEntries(Object.entries(obj).map(
    ([k, xs]) => [k, {
      n: xs.length, prosjek: prosjek(xs), medijan: medijan(xs),
      najmanji: r3(Math.min(...xs)),
      otkrivenih075: xs.filter((x) => x >= 0.75).length + "/" + xs.length,
    }]));

  // Lažno pozitivni: rečenice drugog rada iste teme prema svim
  // izvornim rečenicama te teme. Zastavica po rečenici na pragu.
  const negativni = []; // {tema, najveciKosinus}
  const dokumentiNegativ = [];
  for (const tema of SVE_TEME) {
    const vTemaIzvor = await embed(tema.recenice);
    const vDrugi = await embed(tema.drugi);
    tema.drugi.forEach((rec, i) => {
      const najveci = Math.max(...vTemaIzvor.map((u) => kosinus(vDrugi[i], u)));
      negativni.push({ tema: tema.naziv, najveciKosinus: r3(najveci) });
    });
    const procjena = procjenaDugogRada(
      tema.drugi.join(" "), tema.recenice.join(" "),
      { vektoriRad: vDrugi, vektoriIzvor: vTemaIzvor });
    dokumentiNegativ.push({
      tema: tema.naziv,
      procjenaPostotak: procjena.procjenaPostotak,
      otisciPostotak: procjena.otisciPostotak,
      zastavica: procjena.zastavica,
    });
  }
  const negKos = negativni.map((x) => x.najveciKosinus);
  const najgoriNegativni = [...negativni]
    .sort((a, b) => b.najveciKosinus - a.najveciKosinus).slice(0, 5);

  // Prag: parafraza je pozitiv, drugi rad iste teme negativ.
  const pragovi = [0.65, 0.70, 0.75, 0.80, 0.85].map((prag) => {
    const tp = kosinusi.filter((x) => x >= prag).length;
    const fp = negKos.filter((x) => x >= prag).length;
    return {
      prag,
      otkrivenihParafraza: tp + "/" + kosinusi.length,
      laznopozitivnihRecenica: fp + "/" + negKos.length,
      preciznost: r3(tp / Math.max(tp + fp, 1)),
      odaziv: r3(tp / kosinusi.length),
    };
  });

  izlaz.aiParafraza = {
    model: "NLLB distilled 600M povratni prijevod lokalno, detekcija mpnet",
    recenica: parafraze.length,
    tema: SVE_TEME.length,
    kosinusProsjek: prosjek(kosinusi),
    kosinusMedijan: medijan(kosinusi),
    kosinusNajmanji: r3(Math.min(...kosinusi)),
    poStilu: sazetak(poStilu),
    poTemi: sazetak(poTemi),
    primjeri: parafraze.slice(0, 2).map((p, i) => ({
      stil: p.stil, izvor: p.izvor, parafraza: p.parafraza,
      kosinus: r3(kosinusi[i]),
    })),
  };
  // Kvaliteta generiranja: NLLB na pravnom tekstu zna degenerirati
  // u ponavljanje ("stavkom 2. stavkom 2..."), što nije parafraza
  // nego pokvaren izlaz modela. Broji se zasebno, da se detekcija
  // ne mjeri na smeću i da se granica vidi.
  const kvaliteta = parafraze.map((p) => {
    const rijeciIzvor = normalizeWords(p.izvor).length;
    const rijeciPara = normalizeWords(p.parafraza).length;
    const trigrami = new Set();
    const rijeci = normalizeWords(p.parafraza);
    let ponovljenih = 0;
    for (let i = 0; i + 3 <= rijeci.length; i++) {
      const t = rijeci.slice(i, i + 3).join(" ");
      if (trigrami.has(t)) ponovljenih++;
      trigrami.add(t);
    }
    return { tema: p.tema, stil: p.stil, omjerRijeci: r3(rijeciPara / rijeciIzvor),
      udioPonovljenihTrigrama: rijeci.length > 3 ? r3(ponovljenih / (rijeci.length - 2)) : 0 };
  });
  const pokvarene = kvaliteta.filter((k) =>
    k.omjerRijeci > 2 || k.udioPonovljenihTrigrama > 0.3);
  izlaz.kvalitetaParafraza = {
    pokvarenih: pokvarene.length + "/" + kvaliteta.length,
    pokvarenePoTemi: Object.fromEntries(SVE_TEME.map((t) => [t.naziv,
      pokvarene.filter((k) => k.tema === t.naziv).length])),
    detekcijaBezPokvarenih075:
      parafraze.filter((p, i) => !pokvarene.some((k) =>
        k.tema === p.tema && k.stil === p.stil &&
        Math.abs(k.omjerRijeci - kvaliteta[i].omjerRijeci) < 0.001) &&
        kosinusi[i] >= 0.75).length + "/" +
      (parafraze.length - pokvarene.length),
    napomena: "pokvarena je parafraza s omjerom riječi iznad 2 ili " +
      "više od 30 posto ponovljenih trigrama",
  };
  izlaz.laznoPozitivni = {
    recenicaDrugogRada: negativni.length,
    najveciKosinusProsjek: prosjek(negKos),
    najveciKosinusMedijan: medijan(negKos),
    najveciKosinusMaks: r3(Math.max(...negKos)),
    najgori: najgoriNegativni,
    dokumenti: dokumentiNegativ,
    zastavicaDokumenata: dokumentiNegativ.filter((d) => d.zastavica).length +
      "/" + dokumentiNegativ.length,
    pragovi,
  };
}

// ------------------------------------------------------------------
// 2. Više izvora u jednom radu, udio po izvoru ponderiran riječima.
// ------------------------------------------------------------------
const paraPoTemi = {};
for (const p of parafraze) (paraPoTemi[p.tema] ??= []).push(p);

async function mjeriViseIzvora(naziv, dijelovi) {
  // dijelovi: {tema, vrsta: parafraza|doslovno|vlastito, od, do}
  const receniceRada = [];
  const istina = {}; // izvorId -> riječi
  let vlastiteRijeci = 0;
  for (const d of dijelovi) {
    const tema = SVE_TEME.find((t) => t.naziv === d.tema);
    let recenice;
    if (d.vrsta === "parafraza") {
      recenice = paraPoTemi[d.tema].slice(d.od, d.do).map((p) => p.parafraza);
    } else if (d.vrsta === "doslovno") {
      recenice = tema.recenice.slice(d.od, d.do);
    } else {
      recenice = tema.drugi.slice(d.od, d.do);
    }
    for (const rec of recenice) {
      receniceRada.push(rec);
      const rijeci = normalizeWords(rec).length;
      if (d.vrsta === "vlastito") vlastiteRijeci += rijeci;
      else istina[d.tema] = (istina[d.tema] ?? 0) + rijeci;
    }
  }
  // Premiješaj redoslijed blokova: dijelovi se isprepliću po 3 rečenice.
  const ukupnoRijeci = receniceRada.reduce(
    (s, r) => s + normalizeWords(r).length, 0);
  const vRad = await embed(receniceRada);
  const izvori = [];
  for (const tema of SVE_TEME) {
    izvori.push({ id: tema.naziv, vektori: await embed(tema.recenice) });
  }
  const rezultat = dodijeliIzvore(vRad, izvori, { prag: 0.75 });
  const udjeli = ponderiraniUdjeli(
    rezultat, receniceRada.map((r) => normalizeWords(r).length));
  const istinaUdio = Object.fromEntries(Object.entries(istina).map(
    ([k, v]) => [k, r3(v / ukupnoRijeci)]));
  const greske = Object.keys(istinaUdio).map((k) =>
    Math.abs((udjeli.udioPoIzvoru[k] ?? 0) - istinaUdio[k]));
  return {
    naziv,
    recenica: receniceRada.length,
    rijeci: ukupnoRijeci,
    istinaUdioPoIzvoru: istinaUdio,
    istinaVlastiti: r3(vlastiteRijeci / ukupnoRijeci),
    procjenaUdioPoIzvoru: udjeli.udioPoIzvoru,
    procjenaVlastiti: udjeli.udioVlastiti,
    udioDvosmislen: udjeli.udioDvosmislen,
    najvecaGreskaUdijela: r3(Math.max(...greske, 0)),
    greskaVlastitog: r3(Math.abs(udjeli.udioVlastiti - vlastiteRijeci / ukupnoRijeci)),
    _receniceRada: receniceRada,
    _rezultat: rezultat,
    _izvori: izvori,
  };
}

const slucajevi = [];
slucajevi.push(await mjeriViseIzvora("tri izvora i vlastiti dio", [
  { tema: SVE_TEME[0].naziv, vrsta: "parafraza", od: 0, do: 10 },
  { tema: SVE_TEME[1].naziv, vrsta: "doslovno", od: 0, do: 10 },
  { tema: SVE_TEME[7].naziv, vrsta: "parafraza", od: 0, do: 10 },
  { tema: SVE_TEME[3].naziv, vrsta: "vlastito", od: 0, do: 10 },
]));
slucajevi.push(await mjeriViseIzvora("jedan dominantan izvor", [
  { tema: SVE_TEME[4].naziv, vrsta: "parafraza", od: 0, do: 10 },
  { tema: SVE_TEME[4].naziv, vrsta: "doslovno", od: 10, do: 20 },
  { tema: SVE_TEME[5].naziv, vrsta: "parafraza", od: 0, do: 5 },
  { tema: SVE_TEME[2].naziv, vrsta: "vlastito", od: 0, do: 8 },
]));
slucajevi.push(await mjeriViseIzvora("samo vlastiti tekst, dva druga rada", [
  { tema: SVE_TEME[0].naziv, vrsta: "vlastito", od: 0, do: 12 },
  { tema: SVE_TEME[1].naziv, vrsta: "vlastito", od: 0, do: 12 },
]));

izlaz.viseIzvora = slucajevi.map(({ _receniceRada, _rezultat, _izvori, ...ostatak }) => ostatak);

// ------------------------------------------------------------------
// 3. Brzina embeddinga: 400 rečenica, rad od oko 8.000 riječi.
// ------------------------------------------------------------------
{
  const sve = SVE_TEME.flatMap((t) => t.recenice);
  const recenice400 = Array.from({ length: 400 }, (_, i) => sve[i % sve.length]);
  const rijeci = recenice400.reduce((s, r) => s + normalizeWords(r).length, 0);
  const tMpnet = Date.now();
  await embed(recenice400);
  const mpnetMs = Date.now() - tMpnet;
  const minilm = await pipeline(
    "feature-extraction",
    "Xenova/paraphrase-multilingual-MiniLM-L12-v2", { quantized: true });
  const tMinilm = Date.now();
  await embed(recenice400, minilm);
  const minilmMs = Date.now() - tMinilm;
  izlaz.brzinaEmbeddinga = {
    recenica: 400, rijeci,
    mpnetMs, mpnetMsPoRecenici: r1(mpnetMs / 400),
    minilmMs, minilmMsPoRecenici: r1(minilmMs / 400),
    napomena: "model već učitan, batch 32, CPU ovog stroja",
  };
}

console.log(JSON.stringify(izlaz, null, 1));
