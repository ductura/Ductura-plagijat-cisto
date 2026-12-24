// Šesti krug poboljšanja, izvan produkcije: AI parafraza pravim
// modelom lokalno (povratni prijevod hr-en-hr i hr-de-hr, NLLB
// distilled 600M kvantiziran, tekst ne izlazi van), pravi seminarski
// stil iz javnog izvora s licencom (hrvatska Wikipedija, CC BY-SA),
// kod i programski isječci, matematičke formule, slike i OCR tekst.
// Mjeri se svaki sloj zasebno s brojevima. Modeli lokalno, cache u
// ~/.cache/embed-proto.
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { usporediKod } from "../src/kod.ts";
import { usporediFormulu } from "../src/formule.ts";
import { usporediOcrTekst, usporediSlike } from "../src/ocr.ts";
import { procjenaDugogRada, ocistiSeminarski } from "../src/dugi-rad.ts";
import { podijeliRecenice, kosinus } from "../src/semantika.ts";
import { JAVNI_IZVOR, KOD_SLUCAJEVI, FORMULA_PAROVI } from "./skup-6.mjs";
import { TEME, okvir } from "./skup-seminarski.mjs";

const require = createRequire(import.meta.url);
let transformers;
try { transformers = require("@xenova/transformers"); }
catch { transformers = await import("/tmp/embed-proto/node_modules/@xenova/transformers/src/transformers.js"); }
const { pipeline, env } = transformers;
env.cacheDir = process.env.EMBED_CACHE || homedir() + "/.cache/embed-proto";

const r3 = (x) => Math.round(x * 1000) / 1000;
const prosjek = (xs) => xs.length ? r3(xs.reduce((s, x) => s + x, 0) / xs.length) : 0;
const izlaz = {};

// ------------------------------------------------------------------
// Kod
// ------------------------------------------------------------------
{
  const redovi = KOD_SLUCAJEVI.map((s) => {
    const p = usporediKod(s.prepisan, s.izvor);
    const d = usporediKod(s.drugi, s.izvor);
    return {
      naziv: s.naziv,
      prepisanPokrivenost: p.pokrivenost,
      prepisanFunkcije: p.udioPreuzetihFunkcija,
      drugiPokrivenost: d.pokrivenost,
      drugiFunkcije: d.udioPreuzetihFunkcija,
    };
  });
  izlaz.kod = {
    slucajeva: redovi.length,
    prepisanProsjek: prosjek(redovi.map((r) => r.prepisanPokrivenost)),
    drugiProsjek: prosjek(redovi.map((r) => r.drugiPokrivenost)),
    tocnihNaPragu05: redovi.filter((r) =>
      r.prepisanPokrivenost >= 0.5 && r.drugiPokrivenost < 0.5).length +
      "/" + redovi.length,
    redovi,
  };
}

// ------------------------------------------------------------------
// Formule
// ------------------------------------------------------------------
{
  let tocnoRazvrstanih = 0;
  const poVrsti = {};
  for (const [a, b, vrsta] of FORMULA_PAROVI) {
    const u = usporediFormulu(a, b);
    const predvidjeno = u.tocna ? "tocna"
      : u.preimenovana ? "preimenovana" : "razlicita";
    if (predvidjeno === vrsta) tocnoRazvrstanih++;
    poVrsti[vrsta] ??= { n: 0, tocnih: 0, jaccard: [] };
    poVrsti[vrsta].n++;
    if (predvidjeno === vrsta) poVrsti[vrsta].tocnih++;
    poVrsti[vrsta].jaccard.push(u.jaccardPodstabala);
  }
  for (const v of Object.values(poVrsti)) v.jaccardProsjek = prosjek(v.jaccard);
  izlaz.formule = {
    parova: FORMULA_PAROVI.length,
    tocnoRazvrstanih: tocnoRazvrstanih + "/" + FORMULA_PAROVI.length,
    poVrsti,
  };
}

// ------------------------------------------------------------------
// OCR: determinističko oštećenje teksta po stopi, kao loš sken.
// ------------------------------------------------------------------
function ostetiOcr(tekst, stopa, sjeme = 7) {
  let stanje = sjeme;
  const slucajno = () => {
    stanje = (stanje * 1103515245 + 12345) % 2147483648;
    return stanje / 2147483648;
  };
  const zamjene = {
    o: "0", l: "1", i: "1", s: "5", m: "rn", d: "cl",
    "č": "c", "ć": "c", "ž": "z", "š": "s", "đ": "d",
  };
  let out = "";
  for (const znak of tekst) {
    const nisko = znak.toLowerCase();
    if (zamjene[nisko] && slucajno() < stopa) {
      out += znak === nisko ? zamjene[nisko] : zamjene[nisko].toUpperCase();
    } else out += znak;
  }
  // Lomljenje riječi crticom i prijelomi redaka, kao stupac stranice.
  return out.replace(/(\p{L}{6,})/gu, (r) =>
    slucajno() < 0.15 ? r.slice(0, 4) + "-\n" + r.slice(4) : r);
}
{
  const izvor = [...JAVNI_IZVOR.recenice, ...TEME[0].recenice.slice(0, 10)].join(" ");
  const drugi = TEME[0].drugi.join(" ");
  izlaz.ocr = {};
  for (const stopa of [0.1, 0.3, 0.6, 1.0]) {
    const ostecen = ostetiOcr(izvor, stopa);
    const u = usporediOcrTekst(ostecen, izvor);
    const neg = usporediOcrTekst(ostetiOcr(drugi, stopa, 11), izvor);
    izlaz.ocr["stopa" + stopa] = {
      tocnaPokrivenost: u.tocnaPokrivenost,
      ocrPokrivenost: u.ocrPokrivenost,
      negativOcrPokrivenost: neg.ocrPokrivenost,
    };
  }
}

// ------------------------------------------------------------------
// Slike: sintetički graf, ista slika manja, sa šumom i rezom, drugi
// podaci u istom okviru, nepovezana slika.
// ------------------------------------------------------------------
{
  const graf = (w, h, stupci, sum = 0, sjeme = 3) => {
    let stanje = sjeme;
    const slucajno = () => {
      stanje = (stanje * 1103515245 + 12345) % 2147483648;
      return stanje / 2147483648;
    };
    return Array.from({ length: h }, (_, y) =>
      Array.from({ length: w }, (_, x) => {
        const stupac = Math.floor(x / w * stupci.length);
        const visina = stupci[stupac];
        let v = (1 - y / h) < visina ? 60 : 235;
        if (x < 2 || y > h - 3) v = 20; // osi
        if (sum) v += (slucajno() - 0.5) * 2 * sum;
        return Math.max(0, Math.min(255, v));
      }));
  };
  const podaci = [0.3, 0.55, 0.42, 0.8, 0.65, 0.9];
  const izvor = graf(160, 120, podaci);
  const manja = graf(80, 60, podaci);
  const sumna = graf(160, 120, podaci, 25);
  const rezana = izvor.slice(6).map((r) => r.slice(8));
  const drugiPodaci = graf(160, 120, [0.85, 0.25, 0.7, 0.35, 0.5, 0.45]);
  const nepovezana = graf(160, 120, [0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  izlaz.slike = {
    manja: usporediSlike(manja, izvor),
    sumna: usporediSlike(sumna, izvor),
    rezana: usporediSlike(rezana, izvor),
    drugiPodaciIstiOkvir: usporediSlike(drugiPodaci, izvor),
    nepovezana: usporediSlike(nepovezana, izvor),
  };
}

// ------------------------------------------------------------------
// AI parafraza pravim modelom: povratni prijevod NLLB lokalno.
// ------------------------------------------------------------------
const receniceZaParafrazu = [
  ...JAVNI_IZVOR.recenice,
  ...TEME[0].recenice.slice(0, 12),
  ...TEME[1].recenice.slice(0, 8),
];
let parafraze = [];
{
  const t0 = Date.now();
  const prevoditelj = await pipeline(
    "translation", "Xenova/nllb-200-distilled-600M", { quantized: true });
  const ucitavanjeMs = Date.now() - t0;
  const t1 = Date.now();
  for (const [i, recenica] of receniceZaParafrazu.entries()) {
    const posredni = i % 2 === 0 ? "eng_Latn" : "deu_Latn";
    const tamo = await prevoditelj(recenica,
      { src_lang: "hrv_Latn", tgt_lang: posredni });
    const natrag = await prevoditelj(tamo[0].translation_text,
      { src_lang: posredni, tgt_lang: "hrv_Latn" });
    parafraze.push({
      izvor: recenica,
      posredniJezik: posredni,
      posredniTekst: tamo[0].translation_text,
      parafraza: natrag[0].translation_text,
    });
  }
  izlaz.aiParafrazaModel = {
    model: "Xenova/nllb-200-distilled-600M, kvantiziran, lokalno",
    postupak: "povratni prijevod hr-en-hr i hr-de-hr naizmjence",
    recenica: parafraze.length,
    ucitavanjeMs,
    ukupnoMs: Date.now() - t1,
    msPoRecenici: Math.round((Date.now() - t1) / parafraze.length),
    primjeri: parafraze.slice(0, 3),
  };
}

// ------------------------------------------------------------------
// Detekcija AI parafraze i javnog seminarskog izvora, mpnet lokalno.
// ------------------------------------------------------------------
{
  const extractor = await pipeline(
    "feature-extraction",
    "Xenova/paraphrase-multilingual-mpnet-base-v2", { quantized: true });
  const embed = async (recenice) => {
    const out = [];
    for (let i = 0; i < recenice.length; i += 32) {
      const dio = recenice.slice(i, i + 32);
      const r = await extractor(dio, { pooling: "mean", normalize: true });
      out.push(...r.tolist());
    }
    return out;
  };

  const vektoriIzvor = await embed(receniceZaParafrazu);
  const vektoriParafraza = await embed(parafraze.map((p) => p.parafraza));
  const kosinusi = parafraze.map((p, i) =>
    kosinus(vektoriIzvor[i], vektoriParafraza[i]));
  // Negativ: svaka parafraza prema tuđoj rečenici, pomak za pola skupa.
  const pomak = Math.floor(parafraze.length / 2);
  const kosinusiNeg = parafraze.map((p, i) =>
    kosinus(vektoriIzvor[(i + pomak) % parafraze.length], vektoriParafraza[i]));

  const dokumentIzvor = receniceZaParafrazu.join(" ");
  const dokumentParafraza = parafraze.map((p) => p.parafraza).join(" ");
  const procjena = procjenaDugogRada(dokumentParafraza, dokumentIzvor, {
    vektoriRad: vektoriParafraza, vektoriIzvor,
  });
  const procjenaBezModela = procjenaDugogRada(dokumentParafraza, dokumentIzvor);

  izlaz.aiParafrazaDetekcija = {
    kosinusProsjek: prosjek(kosinusi),
    kosinusNajmanji: r3(Math.min(...kosinusi)),
    otkrivenihNaPragu075: kosinusi.filter((k) => k >= 0.75).length +
      "/" + kosinusi.length,
    negativKosinusProsjek: prosjek(kosinusiNeg),
    negativIznad075: kosinusiNeg.filter((k) => k >= 0.75).length +
      "/" + kosinusiNeg.length,
    procjenaUdjelaPostotak: procjena.procjenaPostotak,
    procjenaBezModelaPostotak: procjenaBezModela.procjenaPostotak,
    otisciPostotak: procjena.otisciPostotak,
    zastavica: procjena.zastavica,
  };

  // Javni seminarski izvor: ulomak s Wikipedije u seminarskom okviru,
  // prepisan, parafraziran povratnim prijevodom i drugi rad iste teme.
  const javneParafraze = parafraze.slice(0, JAVNI_IZVOR.recenice.length)
    .map((p) => p.parafraza);
  const izvorRad = okvir(JAVNI_IZVOR.recenice, "Umjetna inteligencija");
  const prepisanRad = okvir(JAVNI_IZVOR.recenice, "Umjetna inteligencija");
  const parafraziranRad = okvir(javneParafraze, "Umjetna inteligencija");
  const drugiRad = okvir(TEME[0].drugi, "Umjetna inteligencija u nastavi");
  const mjeri = async (rad) => {
    const recRad = podijeliRecenice(ocistiSeminarski(rad).tijelo);
    const recIzvor = podijeliRecenice(ocistiSeminarski(izvorRad).tijelo);
    const p = procjenaDugogRada(rad, izvorRad, {
      vektoriRad: await embed(recRad),
      vektoriIzvor: await embed(recIzvor),
    });
    return {
      procjenaPostotak: p.procjenaPostotak,
      otisciPostotak: p.otisciPostotak,
      zastavica: p.zastavica,
      razlozi: p.razlozi,
    };
  };
  izlaz.javniSeminarski = {
    izvor: JAVNI_IZVOR.naziv + ", " + JAVNI_IZVOR.licenca + ", " + JAVNI_IZVOR.url,
    prepisan: await mjeri(prepisanRad),
    aiParafraziran: await mjeri(parafraziranRad),
    drugiRadIsteTeme: await mjeri(drugiRad),
  };
}

console.log(JSON.stringify(izlaz, null, 1));
