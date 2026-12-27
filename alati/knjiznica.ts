// Prenosi nove radove iz zajednicke knjiznice u pamcenje agenta. Kljuc za citanje je u okolini, nikad u naredbi.
//   LIBRARY_SEARCH_URL=https://... LIBRARY_READ_TOKEN=... npm run knjiznica [-- --pamcenje podaci/pamcenje.sqlite] [--minuta 10]
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { prenesi, type Biljeg } from "../src/agent/knjiznica.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";

const { values: v } = parseArgs({ options: { pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" }, minuta: { type: "string", default: "10" } } });
const { LIBRARY_SEARCH_URL, LIBRARY_READ_TOKEN } = process.env, minuta = Number(v.minuta);
if (!LIBRARY_SEARCH_URL || !LIBRARY_READ_TOKEN) throw new Error("postavi LIBRARY_SEARCH_URL i LIBRARY_READ_TOKEN");
const adresa = new URL(LIBRARY_SEARCH_URL).origin;
if (!adresa.startsWith("https://")) throw new Error("knjižnica mora biti na HTTPS-u");
if (!(minuta > 0)) throw new Error("--minuta je pozitivan broj");
await mkdir(dirname(v.pamcenje), { recursive: true });
const biljeg = `${v.pamcenje}.knjiznica.json`, pamcenje = new Pamcenje(v.pamcenje), kraj = Date.now() + minuta * 60_000;
// Preusmjeravanje se ne slijedi da kljuc ne ode na drugu domenu.
const dohvati = async (put: string, tijelo: unknown): Promise<unknown> => {
  const o = await fetch(adresa + put, { method: "POST", redirect: "error", headers: { authorization: `Bearer ${LIBRARY_READ_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(tijelo), signal: AbortSignal.timeout(90_000) });
  if (!o.ok) throw new Error(`knjižnica: ${o.status}`);
  return o.json();
};
const n = await prenesi({
  dohvati, stani: () => Date.now() >= kraj,
  od: existsSync(biljeg) && pamcenje.stanje().stranica > 0 ? JSON.parse(readFileSync(biljeg, "utf8")) as Biljeg : undefined,
  spremi: (radovi) => pamcenje.skupa(() => { for (const r of radovi) pamcenje.zapamti(r.url, r.body, r.title); }),
  zabiljezi: (b) => { writeFileSync(`${biljeg}.novo`, JSON.stringify(b)); renameSync(`${biljeg}.novo`, biljeg); },
});
console.log({ ...n, uKnjiznici: await dohvati("/v1/count", { q: 1 }), pamcenje: pamcenje.stanje() });
pamcenje.zatvori();
