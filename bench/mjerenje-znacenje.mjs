// Istrazivanje (korak 5): pravila iz repozitorija naspram lokalnih visejezicnih
// modela za parafrazu i prijevod. Samo dev dio mjernog skupa, nista se ne salje van.
// Model se unaprijed preuzme u mapu; popis i otisci verzija su u docs/24.
//   node bench/mjerenje-znacenje.mjs --modeli <mapa> --paket <mapa s node_modules> [--zapisi <json>]
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { usporediParafrazu } from "../src/parafraza.ts";
import { normalizeWords } from "../src/plagijat.ts";
import { translateWordsHrEn } from "../src/prijevod.ts";
import { kosinus } from "../src/semantika.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { recenice } from "../src/znacenje.ts";

const { values: o } = parseArgs({ options: {
  lab: { type: "string", default: "mjerni-skup" },
  modeli: { type: "string" }, paket: { type: "string" }, zapisi: { type: "string" },
} });
const NAJVISE_LAZNIH = 0.05;
const { ucitaj } = await import(resolve(o.lab, "podaci.ts"));
const { izgradi, tekstIzvora } = await import(resolve(o.lab, "skup.ts"));
const { izvori, specs } = ucitaj();
const uIndeksu = izvori.filter((i) => i.uIndeksu);
const zbirka = new ZbirkaUMemoriji(uIndeksu.map((i) => ({ id: i.id, vrsta: "izvor", tekst: tekstIzvora(i) })));
const recI = uIndeksu.flatMap((i) => i.recenice.map((t) => ({ izvor: i.id, jezik: i.jezik, t })));

const recR = [];
const slucajevi = izgradi(izvori, specs).filter((s) => s.podjela === "dev").map((s) => {
  const pokriveno = provjeriPodudarnost(s.tekst, zbirka).podudaranja;
  const r = recenice(s.tekst).filter(([a, b]) =>
    pokriveno.reduce((z, p) => z + Math.max(0, Math.min(b, p.kraj) - Math.max(a, p.pocetak)), 0) * 2 < b - a);
  const od = recR.length;
  for (const [a, b] of r) recR.push(s.tekst.slice(a, b));
  return { id: s.id, vrsta: s.kategorija, polje: s.id.split("-")[0], od, do: recR.length,
    izvori: new Set(s.nalazi.filter((n) => n.uIndeksu).map((n) => n.izvor)) };
});

// Pravila: korijeni i sinonimi za hrvatski izvor, rjecnik pa zajednicke rijeci za engleski.
const kratke = new Set(["the", "and", "of", "to", "in", "is", "are", "for", "that", "with", "than", "not", "which", "from"]);
const skup = (r) => new Set(r.filter((w) => w.length > 2 && !kratke.has(w)));
const dice = (a, b) => 2 * [...a].filter((x) => b.has(x)).length / (a.size + b.size || 1);
function pravila() {
  const en = recI.map((r) => (r.jezik === "en" ? skup(normalizeWords(r.t)) : null));
  return recR.map((t) => {
    const p = skup(translateWordsHrEn(t));
    return recI.map((r, j) => (en[j] ? dice(p, en[j]) : usporediParafrazu(t, r.t) / 100));
  });
}

async function modelom(ime) {
  const { pipeline, env } = await import(createRequire(resolve(o.paket, "x.js")).resolve("@huggingface/transformers"));
  env.allowRemoteModels = false;
  env.localModelPath = resolve(o.modeli);
  const kvantiziran = existsSync(join(o.modeli, ime, "onnx/model_quantized.onnx"));
  const f = await pipeline("feature-extraction", ime, { dtype: kvantiziran ? "q8" : "fp32" });
  const pooling = /LaBSE|bge/.test(ime) ? "cls" : "mean";
  const oznaka = ime.includes("e5") ? "query: " : "";
  const pocetak = performance.now();
  const vektori = async (t) => {
    const out = [];
    for (let i = 0; i < t.length; i += 16) out.push(...(await f(t.slice(i, i + 16).map((x) => oznaka + x), { pooling, normalize: true })).tolist());
    return out;
  };
  const [a, b] = [await vektori(recR), await vektori(recI.map((r) => r.t))];
  const ms = (performance.now() - pocetak) / (recR.length + recI.length);
  return { ms, m: a.map((x) => b.map((y) => kosinus(x, y))) };
}

const najbolji = (m) => m.map((red) => {
  let j = 0;
  for (let k = 1; k < red.length; k++) if (red[k] > red[j]) j = k;
  return { izvor: recI[j].izvor, s: red[j] };
});
function ishod(naj, prag, dio = slucajevi) {
  const z = { parafraza: [0, 0], prijevod: [0, 0], lazna: 0, cisti: 0, krivi: 0 };
  for (const s of dio) {
    const nadeno = new Set(naj.slice(s.od, s.do).filter((x) => x.s >= prag).map((x) => x.izvor));
    if (z[s.vrsta]) { z[s.vrsta][1] += s.izvori.size; for (const i of s.izvori) if (nadeno.has(i)) z[s.vrsta][0]++; }
    if (s.izvori.size === 0) { z.cisti++; if (nadeno.size > 0) z.lazna++; }
    else if ([...nadeno].some((i) => !s.izvori.has(i))) z.krivi++;
  }
  return z;
}
/** Najnizi prag koji na zadanom dijelu ne prelazi dopusten udio laznih. */
function odaberi(naj, dio) {
  const pragovi = [...new Set(naj.map((x) => x.s))].sort((a, b) => a - b);
  return pragovi.find((p) => { const i = ishod(naj, p, dio); return i.lazna <= NAJVISE_LAZNIH * i.cisti; }) ?? 1;
}
const polja = [...new Set(slucajevi.map((s) => s.polje))];
function izvijesti(ime, m, ms) {
  const naj = najbolji(m);
  const prag = odaberi(naj, slucajevi), i = ishod(naj, prag);
  // Prag odabran na dva polja, mjeren na trecem: koliko se prenosi na nepoznato.
  const x = { par: [0, 0], pri: [0, 0], lazna: 0, cisti: 0 };
  for (const p of polja) {
    const t = ishod(naj, odaberi(naj, slucajevi.filter((s) => s.polje !== p)), slucajevi.filter((s) => s.polje === p));
    for (const [a, b] of [["par", "parafraza"], ["pri", "prijevod"]]) for (const k of [0, 1]) x[a][k] += t[b][k];
    x.lazna += t.lazna; x.cisti += t.cisti;
  }
  return { nacin: ime, prag: +prag.toFixed(3), parafraza: i.parafraza.join("/"), prijevod: i.prijevod.join("/"),
    lazna: `${i.lazna}/${i.cisti}`, krivi: i.krivi,
    "unakrsno par.": x.par.join("/"), "unakrsno pri.": x.pri.join("/"), "unakrsno lazna": `${x.lazna}/${x.cisti}`,
    "ms/recenici": ms === undefined ? "-" : +ms.toFixed(1) };
}

const rezultati = [izvijesti("pravila", pravila())];
if (o.modeli) for (const g of readdirSync(o.modeli)) for (const n of readdirSync(join(o.modeli, g))) {
  if (!existsSync(join(o.modeli, g, n, "onnx/.ok"))) continue;
  const { m, ms } = await modelom(`${g}/${n}`);
  rezultati.push(izvijesti(`${g}/${n}`, m, ms));
}
console.table(rezultati);
if (o.zapisi) writeFileSync(o.zapisi, JSON.stringify({ skup: "podudarnost-hr, dev", najviseLaznih: NAJVISE_LAZNIH, rezultati }, null, 2) + "\n");
