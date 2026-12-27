// Nalazi li agent odlomke s hrvatske Wikipedije samo iz baze, bez mreze i bez ijednog upita. Prvo treba: npm run wikipedija
//   node bench/wikipedija.ts [podaci/pamcenje.sqlite]
import { readFile, writeFile } from "node:fs/promises";
import { istrazi } from "../src/agent/istraga.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { istaAdresa, slozi, type Izvor } from "./mjere/web.ts";

const izvori: Izvor[] = JSON.parse(await readFile("podaci/web-tocnost/izvori.json", "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
const pamcenje = new Pamcenje(process.argv[2] ?? "podaci/pamcenje.sqlite"), redci: { preinaka: string; dokazano: boolean; tocan: boolean }[] = [], ms: number[] = [];
let laznih = 0;
for (const { tekst, odlomci } of slozi(izvori)) {
  const t = performance.now(), r = await istrazi(tekst, { pamcenje, otvori: async () => { throw new Error("mjerenje je bez mreze"); } });
  ms.push(performance.now() - t);
  const mjesta = odlomci.map((o) => { const a = tekst.indexOf(o.tekst); return [a, a + o.tekst.length] as const; });
  laznih += r.nalazi.filter((n) => !mjesta.some(([a, b]) => n.pocetak < b && n.kraj > a)).length;
  odlomci.forEach((o, i) => {
    if (o.vrsta !== "wikipedija") return;
    const [a, b] = mjesta[i], svoji = r.nalazi.filter((n) => n.pocetak < b && n.kraj > a);
    let pokriveno = 0, dokle = a;
    for (const n of svoji) { pokriveno += Math.max(0, Math.min(b, n.kraj) - Math.max(dokle, n.pocetak)); dokle = Math.max(dokle, n.kraj); }
    redci.push({ preinaka: o.preinaka, dokazano: pokriveno * 2 >= b - a, tocan: svoji.some((n) => poId.get(o.izvor)!.adrese.some((x) => istaAdresa(x, n.url))) });
  });
}
ms.sort((a, b) => a - b);
const zbroj = (x: typeof redci) => `${x.filter((r) => r.dokazano).length}/${x.length}`;
const ishod = { datum: new Date().toISOString().slice(0, 10), stranica: pamcenje.stanje().stranica, dokazano: zbroj(redci), pravaAdresa: `${redci.filter((r) => r.tocan).length}/${redci.length}`, poPreinaci: Object.fromEntries([...new Set(redci.map((r) => r.preinaka))].map((p) => [p, zbroj(redci.filter((r) => r.preinaka === p))])), laznih, radova: ms.length, medijanMs: Math.round(ms[ms.length >> 1]), najviseMs: Math.round(ms.at(-1)!) };
await writeFile("bench/rezultati-wikipedija.json", JSON.stringify(ishod, null, 1) + "\n");
console.log(ishod);
pamcenje.zatvori();
