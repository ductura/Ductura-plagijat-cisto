// Popis hrvatskih stranica s domene .hr iz imenika javne arhive Common Crawl, za skupljac. Stranice se ne preuzimaju.
//   node alati/adrese-iz-arhive.ts --izlaz podaci/adrese.gz [--domena hr] [--izdanja 1] [--poznato datoteka]
// Arhiva odbija prebrze zahtjeve: idu jedan po jedan, s pauzom od dvije sekunde, a nakon odbijanja program staje.
import { createWriteStream, renameSync } from "node:fs";
import { once } from "node:events";
import { parseArgs } from "node:util";
import { createGzip } from "node:zlib";
import { Arhiva } from "../src/agent/arhiva.ts";
import { Poznato } from "../src/agent/poznato.ts";

const { values: v } = parseArgs({ options: { izlaz: { type: "string" }, domena: { type: "string", default: "hr" }, izdanja: { type: "string", default: "1" }, poznato: { type: "string" } } });
if (!v.izlaz || !/^[a-z]{2,20}$/.test(v.domena) || !/^[1-3]$/.test(v.izdanja)) throw new Error("--izlaz je obvezan, --domena je npr. hr, --izdanja od 1 do 3");
const arhiva = new Arhiva(undefined, 2_000), poznato = v.poznato ? Poznato.procitaj(v.poznato) : undefined, gz = createGzip(), kraj = createWriteStream(`${v.izlaz}.dio`), vec = new Set<string>();
gz.pipe(kraj);
let svih = 0;
for (const izdanje of (await arhiva.izdanja()).slice(0, Number(v.izdanja))) for await (const l of arhiva.adrese(izdanje, v.domena)) {
  svih += l.length;
  const nove = l.filter((u) => !vec.has(u) && !poznato?.ima(u));
  for (const u of nove) vec.add(u);
  if (nove.length && !gz.write(nove.join("\n") + "\n")) await once(gz, "drain");
  console.log(`${izdanje}: hrvatskih ${svih}, novih ${vec.size}`);
}
gz.end(); await once(kraj, "finish");
renameSync(`${v.izlaz}.dio`, v.izlaz);
