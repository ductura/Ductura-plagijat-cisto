// npm run radovi [-- --od 2026-01-01 --broj 30 --host repozitorij.ufzg.unizg.hr --mapa radovi --preuzimanja ~/Downloads]
// Slozi popis radova sa slobodnom licencom i prati mapu u koju ih osoba preuzima.
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";
import { imena, pokupi, popisDabra, spremiPopis, spremiStranicu } from "../src/uvoz/preuzimanje.ts";

const { values: o } = parseArgs({ options: {
  od: { type: "string", default: new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10) }, broj: { type: "string", default: "30" }, host: { type: "string" },
  mapa: { type: "string", default: "radovi" }, preuzimanja: { type: "string", default: join(homedir(), "Downloads") },
} });
const mapa = resolve(o.mapa), preuzimanja = resolve(o.preuzimanja.replace(/^~(?=\/|$)/, homedir()));
const pocetak = Date.now(), videno = new Set<string>();
console.log("Čitam katalog Dabra. Između zahtjeva je pauza od 30 sekunda, koliko Dabar traži.");
const popis = await spremiPopis(mapa, await popisDabra(new PristojnaMreza(), { od: o.od, broj: Number(o.broj), host: o.host }));
console.log(`Radova na popisu: ${popis.length}. Otvorite u pregledniku:\n${await spremiStranicu(mapa, popis)}`);
console.log(`Pratim nove PDF-ove u mapi ${preuzimanja}. Prekid: Ctrl+C.`);
for (;;) {
  const r = await pokupi(preuzimanja, mapa, pocetak, videno);
  for (const s of r.spremljeno) console.log(`Spremljeno: ${s.naslov}`);
  for (const ime of r.neprepoznato) console.log(`Nije s popisa ili se ne može pročitati: ${ime}`);
  if (r.spremljeno.length > 0) await spremiStranicu(mapa, popis);
  const ima = await imena(mapa);
  if (popis.every((s) => ima.has(s.datoteka))) break;
  await new Promise((r) => setTimeout(r, 2000));
}
console.log(`Svi su radovi preuzeti. Demo s njima: npm run demo -- --radovi ${o.mapa}`);
