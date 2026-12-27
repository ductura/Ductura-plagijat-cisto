// Pakete skupljaca ili pamcenje agenta (dohvacena literatura) zapisuje kao novi dio arhive s indeksom (src/zbirke/ormar.ts).
//   node alati/u-ormar.ts <ormar/skupljeno/000> --paketi mapa [--paketi mapa] [--poznato datoteka]
//   node alati/u-ormar.ts <ormar/literatura/000> --pamcenje podaci/pamcenje.sqlite
// Stranica koju vec imamo (--poznato) preskace se. Ulazne datoteke ostaju kakve jesu.
import { existsSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { citajPaket, popisPaketa, type Zapis } from "../src/agent/paketi.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { bezPonavljanja } from "../src/agent/ponavljanja.ts";
import { Poznato } from "../src/agent/poznato.ts";
import { Pisac, type Dokument } from "../src/zbirke/ormar.ts";

const { values: v, positionals: [mapa] } = parseArgs({ allowPositionals: true, options: { paketi: { type: "string", multiple: true }, pamcenje: { type: "string" }, poznato: { type: "string" } } });
if (!mapa || Boolean(v.paketi) === Boolean(v.pamcenje)) throw new Error("navedi odredisni dio i --paketi ili --pamcenje");
if (existsSync(mapa)) throw new Error(`${mapa} vec postoji; novi dio trazi novu mapu`);
if (v.pamcenje && !existsSync(v.pamcenje)) throw new Error(`nema datoteke ${v.pamcenje}`);

async function* izPaketa(mape: readonly string[]): AsyncGenerator<Dokument> {
  for (const m of mape) for (const p of popisPaketa(m)) {
    const zapisi: Zapis[] = [];
    for await (const z of citajPaket(p)) zapisi.push(z);
    // Host po host, da se popis vec videnih nizova moze otpustiti.
    for (const svi of Map.groupBy(zapisi, (z) => new URL(z.url).host).values()) {
      const cisti = bezPonavljanja();
      for (const z of svi) { const tekst = cisti(z.tekst); if (tekst) yield { url: z.url, ...(z.naslov && { naslov: z.naslov }), ...(z.licenca && { prava: z.licenca }), tekst }; }
    }
  }
}
const poznato = v.poznato ? Poznato.procitaj(v.poznato) : undefined, videno = new Set<string>(), pamcenje = v.pamcenje ? new Pamcenje(v.pamcenje) : undefined, p = new Pisac(mapa), t = Date.now();
let preskoceno = 0;
for await (const d of pamcenje ? pamcenje.tekstovi() : izPaketa(v.paketi!)) {
  if (videno.has(d.url) || poznato?.ima(d.url)) { preskoceno++; continue; }
  videno.add(d.url); p.dodaj(d);
}
pamcenje?.zatvori();
const o = { ...p.zavrsi(), preskoceno, sekundi: Math.round((Date.now() - t) / 1000) };
writeFileSync(join(mapa, "zbirka.json"), JSON.stringify({ zbirka: basename(dirname(mapa)), dio: Number(basename(mapa)), ...o }));
console.log(o);
