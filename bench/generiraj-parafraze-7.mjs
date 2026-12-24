// Generiranje skupa AI parafraza za sedmi krug, lokalno, tekst ne
// izlazi van. Povratni prijevod NLLB distilled 600M kvantiziran,
// više posrednih jezika i stilova: engleski, njemački, francuski i
// dvostruki posrednik en pa de. Osam tema (šest iz petog kruga i
// dvije nove), 10 rečenica po temi, ukupno 80 parafraza. Rezultat
// se sprema u bench/parafraze-7.json i nastavlja se ako postoji,
// da se mjerenje može ponoviti bez ponovnog generiranja.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { TEME } from "./skup-seminarski.mjs";
import { TEME_7 } from "./skup-7.mjs";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

const SVE_TEME = [...TEME, ...TEME_7];
const PO_TEMI = 10;
const STILOVI = [
  { naziv: "hr-en-hr", put: ["eng_Latn"] },
  { naziv: "hr-de-hr", put: ["deu_Latn"] },
  { naziv: "hr-fr-hr", put: ["fra_Latn"] },
  { naziv: "hr-en-de-hr", put: ["eng_Latn", "deu_Latn"] },
];

const zadaci = [];
SVE_TEME.forEach((tema, ti) => {
  tema.recenice.slice(0, PO_TEMI).forEach((recenica, ri) => {
    const stil = STILOVI[(ti + ri) % STILOVI.length];
    zadaci.push({ tema: tema.naziv, indeks: ri, izvor: recenica, stil: stil.naziv, put: stil.put });
  });
});

const datoteka = new URL("./parafraze-7.json", import.meta.url);
let gotovo = existsSync(datoteka)
  ? JSON.parse(readFileSync(datoteka, "utf8")) : [];
const kljuc = (z) => z.tema + "|" + z.indeks + "|" + z.stil;
const imamo = new Set(gotovo.map(kljuc));
const preostalo = zadaci.filter((z) => !imamo.has(kljuc(z)));
console.log("ukupno", zadaci.length, "gotovo", gotovo.length, "preostalo", preostalo.length);
if (!preostalo.length) process.exit(0);

const t0 = Date.now();
const prevoditelj = await pipeline(
  "translation", "Xenova/nllb-200-distilled-600M", { quantized: true });
console.log("model ucitan ms", Date.now() - t0);

async function prevediBatch(tekstovi, src, tgt) {
  const r = await prevoditelj(tekstovi, { src_lang: src, tgt_lang: tgt });
  return (Array.isArray(r) ? r : [r]).map((x) => x.translation_text);
}

// Grupiranje po stilu, batch od 10 istog puta.
for (const stil of STILOVI) {
  const skupina = preostalo.filter((z) => z.stil === stil.naziv);
  if (!skupina.length) continue;
  const t1 = Date.now();
  let tekstovi = skupina.map((z) => z.izvor);
  let jezik = "hrv_Latn";
  const posredni = [];
  for (const cilj of stil.put) {
    tekstovi = await prevediBatch(tekstovi, jezik, cilj);
    posredni.push([...tekstovi]);
    jezik = cilj;
  }
  const natrag = await prevediBatch(tekstovi, jezik, "hrv_Latn");
  skupina.forEach((z, i) => {
    gotovo.push({
      tema: z.tema, indeks: z.indeks, stil: z.stil,
      izvor: z.izvor, parafraza: natrag[i],
      posredniTekst: posredni[posredni.length - 1][i],
    });
  });
  writeFileSync(datoteka, JSON.stringify(gotovo, null, 1));
  console.log(stil.naziv, skupina.length, "ms", Date.now() - t1,
    "primjer:", natrag[0]);
}
console.log("sve gotovo", gotovo.length, "ukupno ms", Date.now() - t0);
