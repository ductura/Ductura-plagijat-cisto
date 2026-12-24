// Devetnaesti krug: brzina domenskih sidara. Dva mjerenja, svako
// zagrijano i ponovljeno, javlja se medijan:
// 1. bez predmemorije: svaka rečenica skupa (29 tema) s različitim
//    nastavkom, pa predmemorija ne pomaže; domenskaSidra i
//    domenskaSlicnost para.
// 2. s predmemorijom: svaki izvor prema svim rečenicama skupa, kao
//    provjera prema mnogo kandidata (isti tekst mnogo puta).
// Zbroj ocjena je kontrola da optimizacija nije promijenila rezultat.
import { writeFileSync } from "node:fs";
import { domenskaSidra, domenskaSlicnost, ocistiPredmemorijuSidara } from "../src/sidra-domene.ts";
import { TEME_11 } from "./skup-11.mjs";
import { TEME_12 } from "./skup-12.mjs";
import { TEME_13 } from "./skup-13.mjs";
import { TEME_14 } from "./skup-14.mjs";
import { TEME_15 } from "./skup-15.mjs";
import { TEME_16 } from "./skup-16.mjs";
import { TEME_17 } from "./skup-17.mjs";
import { TEME_18 } from "./skup-18.mjs";
import { TEME_19 } from "./skup-19.mjs";

const TEME = [...TEME_19, ...TEME_18, ...TEME_17, ...TEME_16, ...TEME_15, ...TEME_14, ...TEME_13, ...TEME_12, ...TEME_11];
const recenice = TEME.flatMap((t) => [...t.parovi.flat(), ...t.drugi]);
const izvori = TEME.flatMap((t) => t.parovi.map(([a]) => a));

function medijan(a) {
  const s = [...a].sort((x, y) => x - y);
  return Math.round(s[Math.floor(s.length / 2)] * 10) / 10;
}
function mjeri(ime, krugova, fn) {
  fn(0); // zagrijavanje, ne broji se
  const vremena = [];
  let zbroj = 0;
  for (let k = 1; k <= krugova; k++) {
    const t0 = performance.now();
    zbroj = fn(k);
    vremena.push(performance.now() - t0);
  }
  const ms = medijan(vremena);
  console.log(ime, ms, "ms (medijan od", krugova + ")", "zbroj", Math.round(zbroj));
  return { ms, zbroj: Math.round(zbroj) };
}

const rezultati = { tema: TEME.length, recenica: recenice.length, izvora: izvori.length };

// Bez predmemorije: nastavak s brojem kruga i rednim brojem čini
// svaki tekst novim, pa se sidra i korijeni računaju iznova.
rezultati.sidraBezPredmemorije = mjeri("sidraBezPredmemorije", 5, (k) => {
  ocistiPredmemorijuSidara();
  let z = 0;
  for (let i = 0; i < recenice.length; i++) {
    z += domenskaSidra(recenice[i].replace(/\.$/, "") + " bilješka " + k + "-" + i + ".").jaka.size;
  }
  return z;
});
rezultati.slicnostBezPredmemorije = mjeri("slicnostBezPredmemorije", 5, (k) => {
  ocistiPredmemorijuSidara();
  let z = 0;
  for (let i = 0; i + 1 < recenice.length; i += 2) {
    const a = recenice[i].replace(/\.$/, "") + " bilješka " + k + "-" + i + ".";
    const b = recenice[i + 1].replace(/\.$/, "") + " bilješka " + k + "-" + (i + 1) + ".";
    z += domenskaSlicnost(a, b).postotak;
  }
  return z;
});
rezultati.parovaBezPredmemorije = Math.floor(recenice.length / 2);

// S predmemorijom: izvor prema svim kandidatima.
rezultati.slicnostSPredmemorijom = mjeri("slicnostSPredmemorijom", 5, () => {
  ocistiPredmemorijuSidara();
  let z = 0;
  for (const a of izvori) for (const b of recenice) z += domenskaSlicnost(a, b).postotak;
  return z;
});
rezultati.parovaSPredmemorijom = izvori.length * recenice.length;

console.log(JSON.stringify(rezultati, null, 1));
writeFileSync(new URL("./rezultati-brzina-19.json", import.meta.url),
  JSON.stringify(rezultati, null, 1));
