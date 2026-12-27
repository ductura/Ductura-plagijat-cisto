// Spaja pakete skupljaca u bazu agenta. Vec spojeni paketi se preskacu.
//   npm run spoji-pakete -- "G:\My Drive\Ductura-baza" [--pamcenje podaci/pamcenje.sqlite]
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { parseArgs } from "node:util";
import { citajPaket, popisPaketa, type Zapis } from "../src/agent/paketi.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { bezPonavljanja } from "../src/agent/ponavljanja.ts";

const { values: v, positionals: [mapa] } = parseArgs({ allowPositionals: true, options: { pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" } } });
if (!mapa) throw new Error("navedi mapu s paketima");
await mkdir(dirname(v.pamcenje), { recursive: true });
const popis = `${v.pamcenje}.spojeno.json`, spojeni = new Set<string>(existsSync(popis) && existsSync(v.pamcenje) ? JSON.parse(readFileSync(popis, "utf8")) as string[] : []);
let sada = Date.now(), n = 0;
const pamcenje = new Pamcenje(v.pamcenje, { sada: () => sada });
const dopunjeno = pamcenje.dopuniIndeks();
if (dopunjeno) console.log(`Indeks za izmijenjeni tekst izgrađen za ${dopunjeno} stranica.`);
for (const p of popisPaketa(mapa)) {
  if (spojeni.has(basename(p))) continue;
  const zapisi = new Map<string, Zapis>();
  for await (const z of citajPaket(p)) zapisi.set(z.url, z);
  // Host po host, da se popis vec videnih nizova moze otpustiti.
  const poHostu = Map.groupBy(zapisi.values(), (z) => new URL(z.url).host);
  let bezNovog = 0;
  pamcenje.skupa(() => { for (const svi of poHostu.values()) {
    const cisti = bezPonavljanja();
    for (const z of svi) { const t = cisti(z.tekst); if (t === undefined) { bezNovog++; continue; } sada = z.procitano; pamcenje.zapamti(z.url, t, z.naslov); }
  } });
  spojeni.add(basename(p)); n += zapisi.size - bezNovog;
  writeFileSync(`${popis}.novo`, JSON.stringify([...spojeni])); renameSync(`${popis}.novo`, popis);
  console.log(`${basename(p)}: ${zapisi.size - bezNovog} stranica, bez novog teksta ${bezNovog}`);
}
console.log({ spojeno: n, pamcenje: pamcenje.stanje() });
pamcenje.zatvori();
