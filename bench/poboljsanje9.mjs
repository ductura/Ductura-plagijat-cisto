// Deveti krug: mjerenje u dijelovima s izlazom, lažno pozitivni
// na svim parovima tema (8x8 dokumenata), licencirani ulomak
// hrvatske Wikipedije (CC BY-SA 4.0) prema drugim temama.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { kosinus } from "../src/semantika.ts";
import { procjenaDugogRada } from "../src/dugi-rad.ts";
import { TEME } from "./skup-seminarski.mjs";
import { TEME_7 } from "./skup-7.mjs";
const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";
const log = (s) => console.error(new Date().toISOString(), s);
const r3 = (x) => Math.round(x * 1000) / 1000;
const SVE = [...TEME, ...TEME_7];
log("ucitavanje modela");
const extractor = await pipeline("feature-extraction", "Xenova/paraphrase-multilingual-mpnet-base-v2", { quantized: true });
async function embed(recenice) {
  const out = [];
  for (let i = 0; i < recenice.length; i += 32) {
    const r = await extractor(recenice.slice(i, i + 32), { pooling: "mean", normalize: true });
    out.push(...r.tolist());
    log(`embed ${Math.min(i + 32, recenice.length)}/${recenice.length}`);
  }
  return out;
}
const izlaz = {};
// 1. Svi parovi: drugi rad teme A prema izvoru teme B.
const vIzvor = {}, vDrugi = {};
for (const t of SVE) { vIzvor[t.naziv] = await embed(t.recenice); vDrugi[t.naziv] = await embed(t.drugi); log("tema " + t.naziv); }
const parovi = [];
for (const a of SVE) for (const b of SVE) {
  const p = procjenaDugogRada(a.drugi.join(" "), b.recenice.join(" "), { vektoriRad: vDrugi[a.naziv], vektoriIzvor: vIzvor[b.naziv] });
  parovi.push({ rad: a.naziv, izvor: b.naziv, istaTema: a.naziv === b.naziv, postotak: p.procjenaPostotak, zastavica: p.zastavica });
}
log("parovi gotovi " + parovi.length);
izlaz.dokumentiSviParovi = {
  parova: parovi.length,
  zastavicaUkupno: parovi.filter(p => p.zastavica).length,
  zastavicaIstaTema: parovi.filter(p => p.istaTema && p.zastavica).length + "/" + SVE.length,
  najveciPostotak: Math.max(...parovi.map(p => p.postotak)),
  prosjekPostotak: r3(parovi.reduce((s, p) => s + p.postotak, 0) / parovi.length),
  najgori: [...parovi].sort((x, y) => y.postotak - x.postotak).slice(0, 5),
};
// 2. Licencirani ulomak Wikipedije prema svim temama i prema sebi.
const wiki = [
  "Umjetna inteligencija podvrsta je računalne znanosti, koja se bavi sustavima i algoritmima koji omogućuju strojevima da izvršavaju zadatke koje se tradicionalno povezuje s ljudskom inteligencijom.",
  "Umjetna inteligencija je kao akademska disciplina utemeljena 1956. godine, a područje je tijekom svoje povijesti prolazilo kroz više ciklusa optimizma.",
  "Prve referate o umjetnoj inteligenciji pisao je ing. Branimir Makanec na Elektrotehničkome fakultetu u Zagrebu.",
  "Umjetna inteligencija u Hrvatskoj podučava se na više fakulteta.",
  "U Zagrebu od 2019. djeluje CroAI, Hrvatska udruga za umjetnu inteligenciju.",
];
const vWiki = await embed(wiki);
const wikiPrema = SVE.map(t => {
  const p = procjenaDugogRada(wiki.join(" "), t.recenice.join(" "), { vektoriRad: vWiki, vektoriIzvor: vIzvor[t.naziv] });
  return { tema: t.naziv, postotak: p.procjenaPostotak, zastavica: p.zastavica };
});
const wikiSebi = procjenaDugogRada(wiki.join(" "), wiki.join(" "), { vektoriRad: vWiki, vektoriIzvor: vWiki });
izlaz.licenciraniUlomak = { izvor: "hrvatska Wikipedija, CC BY-SA 4.0", recenica: wiki.length, premaSebiPostotak: wikiSebi.procjenaPostotak, premaTemama: wikiPrema, zastavicaPremaTemama: wikiPrema.filter(x => x.zastavica).length + "/" + wikiPrema.length };
log("wiki gotovo");
writeFileSync(new URL("./rezultati-poboljsanje9.json", import.meta.url), JSON.stringify(izlaz, null, 1));
console.log(JSON.stringify(izlaz, null, 1));
