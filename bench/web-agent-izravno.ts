// Šesti krug: cijeli agent bez modela na svih 30 radova, svaki s praznim pamćenjem.
//   NODE_USE_ENV_PROXY=1 node bench/web-agent-izravno.ts [novi|treci]
import { readFile, writeFile } from "node:fs/promises";
import { Citac } from "../src/agent/citac.ts";
import { istrazi } from "../src/agent/istraga.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { izravne } from "../src/agent/pretraga-rada.ts";
import { istaAdresa, slozi, VRSTE_IZVORA, type Izvor } from "./mjere/web.ts";

const skup = process.argv[2] ?? "", novi = skup !== "", izvori: Izvor[] = JSON.parse(await readFile(`podaci/web-tocnost${novi ? `-${skup}` : ""}/izvori.json`, "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
// Jedan čitač za sve radove: pauza po hostu vrijedi ukupno.
const citac = new Citac(), radovi = slozi(izvori, undefined, novi ? VRSTE_IZVORA.filter((v) => v !== "wikipedija") : undefined), redci: { vrsta: string; preinaka: string; dokazano: boolean; tocan: boolean; url?: string }[] = [], greske: Record<string, number> = {};
const zbroj = { upita: 0, otvoreno: 0, laznih: 0, nepretrazeno: 0 }, trajanja: number[] = [], red = [...radovi];
await Promise.all(Array.from({ length: 8 }, async () => { for (let rad; (rad = red.shift());) {
  const { tekst, odlomci } = rad, r = await istrazi(tekst, { pamcenje: new Pamcenje(), otvori: citac.tekst, pusti: citac.pusti, trazilice: izravne(citac.bajtovi) });
  zbroj.upita += r.trosak.upita; zbroj.otvoreno += r.trosak.otvoreno; zbroj.nepretrazeno += r.nepretrazeno; trajanja.push(r.trosak.ms);
  for (const [k, n] of Object.entries(r.greske)) greske[k] = (greske[k] ?? 0) + n;
  const mjesta = odlomci.map((o) => { const a = tekst.indexOf(o.tekst); return [a, a + o.tekst.length] as const; });
  zbroj.laznih += r.nalazi.filter((n) => !mjesta.some(([a, b]) => n.pocetak < b && n.kraj > a)).length;
  odlomci.forEach((o, i) => {
    const [a, b] = mjesta[i], svoji = r.nalazi.filter((n) => n.pocetak < b && n.kraj > a);
    let pokriveno = 0, dokle = a;
    for (const n of svoji) { pokriveno += Math.max(0, Math.min(b, n.kraj) - Math.max(dokle, n.pocetak)); dokle = Math.max(dokle, n.kraj); }
    redci.push({ vrsta: o.vrsta, preinaka: o.preinaka, dokazano: pokriveno * 2 >= b - a, tocan: svoji.some((n) => poId.get(o.izvor)!.adrese.some((x) => istaAdresa(x, n.url))), url: svoji[0]?.url });
  });
  console.log(rad.id, r.rijeseno, r.trosak.ms);
} }));
const po = (k: "vrsta" | "preinaka", skup = redci) => Object.fromEntries([...new Set(skup.map((r) => r[k]))].map((v) => { const x = skup.filter((r) => r[k] === v); return [v, `${x.filter((r) => r.dokazano).length}/${x.length}`]; }));
trajanja.sort((a, b) => a - b);
const ishod = { datum: new Date().toISOString().slice(0, 10), skup: skup || "prvi", dokazano: `${redci.filter((r) => r.dokazano).length}/${redci.length}`, poVrsti: po("vrsta"), poPreinaci: po("preinaka"), ...zbroj, medijanMs: trajanja[trajanja.length >> 1], greske, redci };
await writeFile(`bench/rezultati-web-agent-izravno${novi ? `-${skup}` : ""}.json`, JSON.stringify(ishod, null, 1) + "\n");
console.log(JSON.stringify({ ...ishod, redci: undefined }, null, 1));
