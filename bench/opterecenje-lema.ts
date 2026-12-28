// node bench/opterecenje-lema.ts [broj-dokumenata]
// Jedan sintetički odlomak po dokumentu, 50 već dobivenih lema. Bez diska,
// lematizacije, API-ja i neuronskog modela. Svi dokumenti pripadaju istoj ustanovi.
import { IndeksLema } from "../src/indeks-lema.ts";

const dokumenata = Number(process.argv[2] ?? 10_000);
if (!Number.isSafeInteger(dokumenata) || dokumenata < 1 || dokumenata > 1_000_000) {
  throw new Error("Broj dokumenata mora biti cijeli broj od 1 do 1000000.");
}
const indeks = new IndeksLema("A");
const brojLema = 50, topK = 20, zagrijavanje = 10, ponavljanja = 100;
function memorija() {
  const { heapUsed, rss } = process.memoryUsage();
  return { heapUsedMiB: +(heapUsed / 1048576).toFixed(2), rssMiB: +(rss / 1048576).toFixed(2) };
}
const prije = memorija();
const pocetak = performance.now();
for (let d = 0; d < dokumenata; d++) {
  const tokeni = Array.from({ length: brojLema }, (_, j) => {
    const lema = j === 0 ? "često" : "lema" + ((d * 73 + j) % 10_000);
    return { lema, pocetak: 10 * j, kraj: 10 * j + lema.length };
  });
  indeks.dodaj({ ustanova: "A", dokument: String(d), odlomak: 0, tokeni });
}
const izgradnjaMs = +(performance.now() - pocetak).toFixed(2);
const nakonIzgradnje = memorija();

function izmjeri(upit: string[]) {
  const vremena: number[] = [];
  for (let i = 0; i < zagrijavanje + ponavljanja; i++) {
    const t = performance.now();
    const rezultat = indeks.trazi("A", upit, topK);
    const ms = performance.now() - t;
    if (!rezultat.length || rezultat.length > topK) throw new Error("Neispravan broj rezultata");
    if (i >= zagrijavanje) vremena.push(ms);
  }
  vremena.sort((a, b) => a - b);
  const p = (udio: number) => +vremena[Math.ceil(udio * vremena.length) - 1].toFixed(4);
  return { upit, p50Ms: p(0.5), p95Ms: p(0.95), p99Ms: p(0.99) };
}
const rijetke = ["lema1", "lema2", "lema3"];
const mjerenja = [izmjeri(rijetke), izmjeri(["često", ...rijetke])];
console.log(JSON.stringify({
  node: process.version, dokumenata, odlomaka: dokumenata, tokena: dokumenata * brojLema,
  izgradnjaMs, topK, zagrijavanje, ponavljanja, mjerenja,
  memorijaProcesa: { prije, nakonIzgradnje, nakonUpita: memorija(), vrsniRssKiB: process.resourceUsage().maxRSS },
}, null, 2));
