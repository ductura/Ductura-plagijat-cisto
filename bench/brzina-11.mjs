// Jedanaesti krug: brzina embeddinga. Jedna po jedna naspram batch,
// MiniLM naspram mpnet, predmemorija na ponovljenoj provjeri.
// Modeli lokalno iz ~/.cache/embed-proto, tekst ne izlazi van.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { writeFileSync } from "node:fs";
import { PredmemorijaVektora } from "../src/predmemorija.ts";
import { TEME_11 } from "./skup-11.mjs";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

// 400 rečenica: teme 11 proširene varijantama s brojem, kao rad od
// 400 rečenica u sedmom krugu.
const osnova = TEME_11.flatMap((t) => [
  ...t.parovi.flat(), ...t.drugi,
]);
const recenice = [];
for (let i = 0; recenice.length < 400; i++) {
  recenice.push(osnova[i % osnova.length].replace(/\.$/, "") +
    " u kontekstu istraživanja broj " + (i + 1) + ".");
}

async function mjeri(nazivModela) {
  const t0 = Date.now();
  const extractor = await pipeline("feature-extraction", nazivModela, { quantized: true });
  const ucitavanje = Date.now() - t0;
  const rezultati = { model: nazivModela, ucitavanjeMs: ucitavanje };

  // Jedna po jedna, prvih 100 rečenica (cijeli skup bi trajao predugo).
  let t = Date.now();
  for (const r of recenice.slice(0, 100)) {
    await extractor([r], { pooling: "mean", normalize: true });
  }
  rezultati.jednaPoJedna100Ms = Date.now() - t;

  for (const batch of [8, 16, 32, 64]) {
    t = Date.now();
    for (let i = 0; i < recenice.length; i += batch) {
      await extractor(recenice.slice(i, i + batch), { pooling: "mean", normalize: true });
    }
    rezultati["batch" + batch + "Ms"] = Date.now() - t;
  }

  // Predmemorija: prva provjera puni, druga ista ne računa ništa.
  const pred = new PredmemorijaVektora();
  async function provjera(popis) {
    const { vektori, batchovi } = pred.razdvoji(popis, 32);
    for (const b of batchovi) {
      const out = await extractor(b.recenice, { pooling: "mean", normalize: true });
      const lista = out.tolist();
      b.indeksi.forEach((idx, k) => {
        vektori[idx] = lista[k];
        pred.spremi(popis[idx], lista[k]);
      });
    }
    return vektori;
  }
  t = Date.now();
  await provjera(recenice);
  rezultati.predmemorijaPrvaMs = Date.now() - t;
  t = Date.now();
  await provjera(recenice);
  rezultati.predmemorijaDrugaMs = Date.now() - t;
  // Pola novih, pola starih: ponovna predaja s izmjenama.
  const izmijenjene = recenice.map((r, i) => i % 2 ? r : r.replace("broj", "oznaka"));
  t = Date.now();
  await provjera(izmijenjene);
  rezultati.predmemorijaPolaNovaMs = Date.now() - t;
  rezultati.pogodaka = pred.pogodaka;
  rezultati.promasaja = pred.promasaja;
  console.log(JSON.stringify(rezultati, null, 1));
  return rezultati;
}

const svi = [];
svi.push(await mjeri("Xenova/paraphrase-multilingual-MiniLM-L12-v2"));
svi.push(await mjeri("Xenova/paraphrase-multilingual-mpnet-base-v2"));
writeFileSync(new URL("./rezultati-brzina-11.json", import.meta.url),
  JSON.stringify(svi, null, 1));
