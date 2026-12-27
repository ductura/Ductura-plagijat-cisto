// Hrčak isti članak nudi na /N, /file/M i /clanak/K, a brojevi se ne mogu izvesti jedan iz drugog.
// Za kandidate pretrage stranica se otvori i pročita kojem zapisu pripada, pa se adresa dopiše izvoru.
//   node bench/web-hrcak-zapisi.ts <mapa s krugovima krug1, krug2, krug3>
import { readdir, readFile, writeFile } from "node:fs/promises";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";
import { istaAdresa, slozi, zapisHrcka, type Izvor } from "./mjere/web.ts";

const PUT = "podaci/web-tocnost/izvori.json", izvori: Izvor[] = JSON.parse(await readFile(PUT, "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
const odlomci = slozi(izvori).flatMap((r) => r.odlomci), adrese = new Set<string>(), mreza = new PristojnaMreza();
for (const k of ["krug1", "krug2", "krug3"]) for (const d of (await readdir(`${process.argv[2]}/${k}`)).filter((x) => x.startsWith("adrese-")))
  for (const [id, v] of Object.entries<string[] | { kandidati: string[] }>(JSON.parse(await readFile(`${process.argv[2]}/${k}/${d}`, "utf8")))) {
    const i = poId.get(odlomci[Number(id)].izvor)!, popis = Array.isArray(v) ? v : v.kandidati;
    if (i.vrsta.startsWith("hrcak") && !popis.some((a) => i.adrese.some((b) => istaAdresa(a, b)))) popis.filter((a) => /^https:\/\/hrcak\.srce\.hr\/(?:(?:en|hr)\/)?clanak\/\d+$/.test(a)).forEach((a) => adrese.add(a));
  }
const poZapisu = new Map(izvori.filter((i) => i.vrsta.startsWith("hrcak")).map((i) => [/hrcak\.srce\.hr\/(\d+)$/.exec(i.adrese[0])?.[1], i]));
let dopisano = 0, pogresaka = 0;
const dopisi = (i: Izvor, a: string) => { if (!i.adrese.some((b) => istaAdresa(a, b))) { i.adrese.push(a); dopisano++; } };
for (const i of poZapisu.values()) if (i.adrese.length === 1) adrese.add(i.adrese[0]);
console.log(`otvaram ${adrese.size} stranica`);
for (const a of adrese) try {
  const z = zapisHrcka(new TextDecoder().decode(await mreza.dohvati(a))), i = poZapisu.get(z.zapis);
  if (i) { dopisi(i, a); z.datoteke.forEach((f) => dopisi(i, f)); }
} catch (g) { pogresaka++; console.log(a, (g as Error).constructor.name, (g as Error).message); }
await writeFile(PUT, JSON.stringify(izvori));
console.log(JSON.stringify({ otvoreno: adrese.size, dopisano, pogresaka }));
