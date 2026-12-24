// Mjerenje semantičkog hibrida, izvan produkcije.
// Model: Xenova/paraphrase-multilingual-MiniLM-L12-v2, ONNX kvantiziran,
// lokalno, bez slanja teksta van. Ovisnost samo za ovo mjerenje:
//   mkdir -p /tmp/embed-proto && cd /tmp/embed-proto && npm i @xenova/transformers
//   NODE_PATH=/tmp/embed-proto/node_modules node bench/semantika-mjerenje.mjs
// Uvoz paketa ide preko createRequire s NODE_PATH, da prototip nema ovisnosti.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { TESTNI_PAROVI, usporediParafrazu } from "../src/parafraza.ts";
import { podijeliRecenice, usporediVektore, hibridniRezultat } from "../src/semantika.ts";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

const PRIJEVODI = [
  { naziv: "prijevod: pravila o AI", parafraza: true, vrsta: "prijevod",
    a: "Istraživanje pokazuje da fakulteti nemaju jasna pravila o uporabi umjetne inteligencije u nastavi. Studenti zato ne znaju što je dopušteno pri pisanju seminarskih radova.",
    b: "Research shows that faculties lack clear rules on the use of artificial intelligence in teaching. Students therefore do not know what is allowed when writing seminar papers." },
  { naziv: "prijevod: tjelesna aktivnost", parafraza: true, vrsta: "prijevod",
    a: "Redovita tjelesna aktivnost poboljšava zdravlje srca i smanjuje rizik od kroničnih bolesti. Liječnici preporučuju najmanje trideset minuta hodanja dnevno.",
    b: "Regular physical activity improves heart health and reduces the risk of chronic diseases. Doctors recommend at least thirty minutes of walking every day." },
  { naziv: "prijevod: kvaliteta obrazovanja", parafraza: true, vrsta: "prijevod",
    a: "Kvaliteta obrazovanja ovisi o znanju i iskustvu nastavnika, ali i o uvjetima rada na fakultetu. Kada studenti dobivaju redovitu povratnu informaciju, njihovo razumijevanje gradiva raste.",
    b: "The quality of education depends on the knowledge and experience of teachers, but also on working conditions at the faculty. When students receive regular feedback, their understanding of the material grows." },
  { naziv: "prijevod: provjera izvornosti", parafraza: true, vrsta: "prijevod",
    a: "Fakultet je odlučio uvesti obveznu provjeru izvornosti za sve završne radove jer želi zaštititi akademsku čestitost i osigurati jednake uvjete za sve studente.",
    b: "The faculty decided to introduce mandatory originality checking for all final theses because it wants to protect academic integrity and ensure equal conditions for all students." },
  { naziv: "nepovezano hr-en: rukomet i vrt", parafraza: false, vrsta: "nepovezano",
    a: "Rukometna reprezentacija pobijedila je u završnici prvenstva nakon produžetaka. Igrači su u posljednjim minutama zabili tri gola.",
    b: "The gardener plants tomatoes and peppers in a sunny bed in spring. Regular watering helps the plants grow during summer." },
  { naziv: "teški negativ: isto područje, suprotna tvrdnja", parafraza: false, vrsta: "teški negativ",
    a: "Studenti koji koriste digitalne alate postižu bolje rezultate na ispitima jer redovito vježbaju gradivo i dobivaju povratnu informaciju.",
    b: "Studenti koji koriste digitalne alate postižu slabije rezultate na ispitima jer se oslanjaju na gotove odgovore i manje vježbaju gradivo." },
  { naziv: "teški negativ: isti pojmovi, druga tema", parafraza: false, vrsta: "teški negativ",
    a: "Nastavnici na fakultetu ocjenjuju seminarske radove prema kriterijima objavljenima na početku semestra i studentima daju pisane komentare.",
    b: "Nastavnici na fakultetu pripremaju raspored predavanja za sljedeći semestar i studentima objavljuju termine konzultacija na oglasnoj ploči." },
];

const parovi = [
  ...TESTNI_PAROVI.map((p) => ({ ...p, vrsta: p.parafraza ? "parafraza" : "nepovezano" })),
  ...PRIJEVODI,
];

const t0 = Date.now();
const extractor = await pipeline("feature-extraction",
  "Xenova/paraphrase-multilingual-MiniLM-L12-v2", { quantized: true });
const ucitavanjeMs = Date.now() - t0;

async function vektori(tekst) {
  const recenice = podijeliRecenice(tekst);
  const out = await extractor(recenice, { pooling: "mean", normalize: true });
  return out.tolist();
}

const rezultati = [];
let ukupnoRecenica = 0;
const t1 = Date.now();
for (const par of parovi) {
  const [va, vb] = [await vektori(par.a), await vektori(par.b)];
  ukupnoRecenica += va.length + vb.length;
  const sem = usporediVektore(va, vb);
  const otisci = usporediParafrazu(par.a, par.b);
  const hibrid = hibridniRezultat(sem.prosjekNajboljih, otisci);
  rezultati.push({
    naziv: par.naziv, vrsta: par.vrsta, parafraza: par.parafraza,
    kosinus: Math.round(sem.prosjekNajboljih * 1000) / 1000,
    najjaciPar: Math.round((sem.najjaciPar?.slicnost ?? 0) * 1000) / 1000,
    otisci, hibrid: hibrid.postotak,
  });
}
const mjerenjeMs = Date.now() - t1;

function tocnost(kljuc, prag) {
  const tocno = rezultati.filter((r) => (r[kljuc] >= prag) === r.parafraza).length;
  return `${tocno}/${rezultati.length}`;
}
const prosjek = (xs) => Math.round(xs.reduce((s, x) => s + x, 0) / xs.length * 10) / 10;
for (const vrsta of ["parafraza", "prijevod", "nepovezano", "teški negativ"]) {
  const rs = rezultati.filter((r) => r.vrsta === vrsta);
  if (rs.length) console.log(vrsta, "n=" + rs.length,
    "kosinus", prosjek(rs.map((r) => r.kosinus * 100)) / 100,
    "otisci", prosjek(rs.map((r) => r.otisci)),
    "hibrid", prosjek(rs.map((r) => r.hibrid)));
}
console.log(JSON.stringify(rezultati, null, 1));
console.log("točnost otisci prag 25:", tocnost("otisci", 25));
console.log("točnost kosinus prag 0.65:", tocnost("kosinus", 0.65));
console.log("točnost hibrid prag 35:", tocnost("hibrid", 35));
console.log("učitavanje modela ms:", ucitavanjeMs,
  "mjerenje ms:", mjerenjeMs, "rečenica:", ukupnoRecenica,
  "ms po rečenici:", Math.round(mjerenjeMs / ukupnoRecenica));
