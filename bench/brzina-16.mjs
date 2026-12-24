// Šesnaesti krug: brzina. Tri uska grla: embedding (batch, sortiranje
// po duljini, duplikati, predmemorija), usporedba vektora i domenska
// sidra na mnogo parova. Model lokalno iz ~/.cache/embed-proto,
// tekst ne izlazi van. MiniLM, 400 rečenica različite duljine.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { writeFileSync } from "node:fs";
import { PredmemorijaVektora } from "../src/predmemorija.ts";
import { usporediVektore } from "../src/semantika.ts";
import { domenskaSlicnost } from "../src/sidra-domene.ts";
import { TEME_11 } from "./skup-11.mjs";
import { TEME_15 } from "./skup-15.mjs";
import { TEME_16 } from "./skup-16.mjs";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

const TEME = [...TEME_16, ...TEME_15, ...TEME_11];
const osnova = TEME.flatMap((t) => [...t.parovi.flat(), ...t.drugi]);
// 400 rečenica, deterministički izmiješane duljine, svaka peta duplikat
// ranije (ponovljene rečenice u radu i među kandidatima).
const recenice = [];
for (let i = 0; recenice.length < 400; i++) {
  if (i % 5 === 4 && recenice.length > 10) { recenice.push(recenice[i - 7]); continue; }
  const s = osnova[(i * 37) % osnova.length].replace(/\.$/, "");
  recenice.push(s + " u kontekstu istraživanja broj " + (i + 1) + ".");
}

const t0 = Date.now();
const extractor = await pipeline("feature-extraction",
  "Xenova/paraphrase-multilingual-MiniLM-L12-v2", { quantized: true });
const rezultati = { model: "MiniLM", ucitavanjeMs: Date.now() - t0, recenica: recenice.length };

async function embedBatch(popis) {
  const out = await extractor(popis, { pooling: "mean", normalize: true });
  return out.tolist();
}
async function mjeri(ime, fn) {
  const t = Date.now();
  const r = await fn();
  rezultati[ime + "Ms"] = Date.now() - t;
  console.log(ime, rezultati[ime + "Ms"], "ms");
  return r;
}

// Sirove strategije batcha, bez predmemorije.
for (const batch of [32, 8]) {
  await mjeri("batch" + batch + "Redom", async () => {
    for (let i = 0; i < recenice.length; i += batch) await embedBatch(recenice.slice(i, i + batch));
  });
}
for (const batch of [8, 16]) {
  await mjeri("batch" + batch + "Sortirano", async () => {
    const sortirane = [...recenice].sort((a, b) => b.length - a.length);
    for (let i = 0; i < sortirane.length; i += batch) await embedBatch(sortirane.slice(i, i + batch));
  });
}

// Predmemorija i duplikati: prva provjera, druga ista, pola nova.
const pred = new PredmemorijaVektora();
let vektoriUz;
try {
  ({ vektoriUzPredmemoriju: vektoriUz } = await import("../src/predmemorija.ts"));
} catch { /* stariji kod bez pomagača */ }
async function provjera(popis) {
  if (vektoriUz) return vektoriUz(pred, popis, embedBatch, 8);
  const { vektori, batchovi } = pred.razdvoji(popis, 32);
  for (const b of batchovi) {
    const lista = await embedBatch(b.recenice);
    b.indeksi.forEach((idx, k) => { vektori[idx] = lista[k]; pred.spremi(popis[idx], lista[k]); });
  }
  return vektori;
}
const vektori = await mjeri("predmemorijaPrva", () => provjera(recenice));
await mjeri("predmemorijaDruga", () => provjera(recenice));
const izmijenjene = recenice.map((r, i) => i % 2 ? r : r.replace("broj", "oznaka"));
await mjeri("predmemorijaPolaNova", () => provjera(izmijenjene));
rezultati.pogodaka = pred.pogodaka;
rezultati.promasaja = pred.promasaja;

// Usporedba vektora: rad od 400 rečenica prema kandidatu od 400.
await mjeri("usporediVektore400x400", async () => {
  for (let i = 0; i < 20; i++) usporediVektore(vektori, vektori);
});

// Domenska sidra: svaki izvor prema svim rečenicama skupa, kao
// provjera prema mnogo kandidata. Isti tekst uspoređuje se mnogo puta.
const izvori = TEME.flatMap((t) => t.parovi.map(([a]) => a));
const kandidati = osnova;
let zbroj = 0;
await mjeri("domenskaSidraParovi", async () => {
  for (const a of izvori) for (const b of kandidati) zbroj += domenskaSlicnost(a, b).postotak;
});
rezultati.domenskihParova = izvori.length * kandidati.length;
rezultati.zbrojProvjere = Math.round(zbroj);

console.log(JSON.stringify(rezultati, null, 1));
writeFileSync(new URL("./rezultati-brzina-16.json", import.meta.url),
  JSON.stringify(rezultati, null, 1));
