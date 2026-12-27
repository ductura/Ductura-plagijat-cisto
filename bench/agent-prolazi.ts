// Isti agent dvaput: prvi put s praznim pamćenjem, drugi put s onim što je prvi ostavio.
// Treći rad je nov, a dijeli dio izvora s prvim. Izvori su odlomci Narodnih novina, ostalo je izmišljeno.
//   NODE_USE_ENV_PROXY=1 node bench/agent-prolazi.ts
import { readFile, writeFile } from "node:fs/promises";
import { Citac } from "../src/agent/citac.ts";
import { istrazi } from "../src/agent/istraga.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { narodneNovine } from "../src/pretraga-izvora.ts";
import { slozi, type Izvor } from "./mjere/web.ts";

const izvori: Izvor[] = JSON.parse(await readFile("podaci/web-tocnost/izvori.json", "utf8")), radovi = slozi(izvori);
const nn = radovi.flatMap((r) => r.odlomci).filter((o) => o.vrsta.startsWith("narodne") && !["izmijenjeno", "parafraza"].includes(o.preinaka));
const svoje = radovi.filter((r) => r.odlomci.length).slice(0, 12).map((r) => r.tekst.slice(0, r.tekst.indexOf(r.odlomci[0].tekst)).trim() || r.tekst.slice(0, 200));
const slozeni = (o: typeof nn, s: string[]) => s.flatMap((t, i) => [t, o[i]?.tekst ?? ""]).join("\n\n");
const radPrvi = slozeni(nn.slice(0, 6), svoje.slice(0, 6)), radNovi = slozeni(nn.slice(3, 6), svoje.slice(6, 12));
const pamcenje = new Pamcenje(), prolazi: Record<string, unknown>[] = [];
for (const [ime, rad, ocekivano] of [["prvi", radPrvi, nn.slice(0, 6)], ["isti rad ponovno", radPrvi, nn.slice(0, 6)], ["novi rad, isti izvori", radNovi, nn.slice(3, 6)]] as const) {
  const c = new Citac(), r = await istrazi(rad, { pamcenje, otvori: c.tekst, trazilice: [narodneNovine(c.bajtovi)] });
  const nadjeno = ocekivano.filter((o) => { const a = rad.indexOf(o.tekst), b = a + o.tekst.length; return r.nalazi.some((n) => n.pocetak < b && n.kraj > a && (Math.min(n.kraj, b) - Math.max(n.pocetak, a)) * 2 >= b - a); }).length;
  const uSvojem = r.nalazi.filter((n) => !ocekivano.some((o) => { const a = rad.indexOf(o.tekst); return n.pocetak < a + o.tekst.length && n.kraj > a; })).length;
  prolazi.push({ prolaz: ime, prepisanih: ocekivano.length, nadjeno, laznih: uSvojem, ...r.trosak, sekundi: Math.round(r.trosak.ms / 100) / 10, greske: r.greske });
  console.log(JSON.stringify(prolazi.at(-1)));
}
await writeFile("bench/rezultati-agent-prolazi.json", JSON.stringify({ datum: new Date().toISOString().slice(0, 10), pamcenje: pamcenje.stanje(), prolazi }, null, 1) + "\n");
