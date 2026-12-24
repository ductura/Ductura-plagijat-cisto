import { MemoryIndex, fingerprints } from "../src/plagijat.ts";

// Sintetički radovi od 1.500 riječi iz zalihe od 5.000 riječi, deterministički.
function rad(seed: number, rijeci = 1500): string {
  let s = seed * 2654435761 % 4294967296;
  const out: string[] = [];
  for (let i = 0; i < rijeci; i++) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    out.push("rijec" + (s % 5000));
  }
  return out.join(" ");
}

const ciljOtisaka = Number(process.argv[2] ?? 1_000_000);
const index = new MemoryIndex();
let otisaka = 0;
let dokumenata = 0;
const t0 = performance.now();
while (otisaka < ciljOtisaka) {
  const tekst = rad(dokumenata + 1);
  otisaka += fingerprints(tekst).length;
  index.add("doc" + dokumenata, tekst);
  dokumenata++;
}
const tIndeks = performance.now() - t0;

const novi = rad(999999);
const t1 = performance.now();
const report = index.check(novi);
const tProvjera = performance.now() - t1;

// Provjera s prepisanim odlomkom iz indeksa.
const prepisani = rad(7).split(" ").slice(0, 300).join(" ") + " " + rad(888888, 1200);
const t2 = performance.now();
const report2 = index.check(prepisani);
const tProvjera2 = performance.now() - t2;

console.log(JSON.stringify({
  dokumenata,
  otisaka,
  indeksiranjeMs: Math.round(tIndeks),
  provjeraCistMs: Math.round(tProvjera * 10) / 10,
  slicnostCist: report.similarityPercent,
  provjeraPrepisanMs: Math.round(tProvjera2 * 10) / 10,
  slicnostPrepisan: report2.similarityPercent,
  memorijaMB: Math.round(process.memoryUsage().heapUsed / 1048576),
}, null, 2));
