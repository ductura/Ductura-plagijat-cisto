// Peti krug: motor otvara sve stranice koje je opća pretraga vratila u krugovima 1 do 3, bez vlastite baze.
//   NODE_USE_ENV_PROXY=1 node bench/web-svi-kandidati.ts <mapa s krug1, krug2, krug3>
import { readdir, readFile, writeFile } from "node:fs/promises";
import { procitajRad } from "../src/citanje/index.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";
import { istaAdresa, slozi, type Izvor } from "./mjere/web.ts";

const izvori: Izvor[] = JSON.parse(await readFile("podaci/web-tocnost/izvori.json", "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
const odlomci = slozi(izvori).flatMap((r) => r.odlomci), NAJVISE_PO_HOSTU = 400;
const naAdresi = new Map<string, Set<number>>();
for (const k of ["krug1", "krug2", "krug3"]) for (const d of (await readdir(`${process.argv[2]}/${k}`)).filter((x) => x.startsWith("adrese-")))
  for (const [id, v] of Object.entries<string[] | { kandidati: string[] }>(JSON.parse(await readFile(`${process.argv[2]}/${k}/${d}`, "utf8"))))
    for (const a of Array.isArray(v) ? v : v.kandidati) {
      if (!URL.canParse(a) || !a.startsWith("https:")) continue;
      const u = new URL(a); u.hash = ""; (naAdresi.get(u.href) ?? naAdresi.set(u.href, new Set()).get(u.href)!).add(Number(id));
    }
const poHostu = new Map<string, string[]>();
// Wikipedija je izostavljena: hr.wikipedia.org je ranije odgovorio 429, pa se host više ne dira.
for (const a of naAdresi.keys()) { const h = new URL(a).host; if (!h.endsWith("wikipedia.org")) (poHostu.get(h) ?? poHostu.set(h, []).get(h)!).push(a); }
const popis = [...poHostu].map(([h, l]) => ({ h, sve: l.length, uzeto: l.slice(0, NAJVISE_PO_HOSTU) }));
console.log(JSON.stringify({ adresa: naAdresi.size, hostova: popis.length, otvaram: popis.reduce((s, p) => s + p.uzeto.length, 0), najveci: popis.sort((a, b) => b.sve - a.sve).slice(0, 6).map((p) => [p.h, p.sve]) }));
if (process.argv[3] === "broj") process.exit();
const bez = (h: string) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const dokazi: { id: number; url: string; udio: number }[] = [], pogreske: Record<string, number> = {};
let otvoreno = 0;
async function host(l: string[]): Promise<void> {
  const mreza = new PristojnaMreza();
  for (const url of l) try {
    const b = await mreza.dohvati(url), pdf = Buffer.from(b.subarray(0, 4)).toString() === "%PDF", c = pdf ? await procitajRad(b) : null;
    if (c && !c.ok) throw new Error(c.razlog);
    const tekst = c?.ok ? c.rad.tekst : bez(new TextDecoder().decode(b)); otvoreno++;
    const z = new ZbirkaUMemoriji([{ id: "i", vrsta: "izvor", tekst }]);
    for (const id of naAdresi.get(url)!) { const r = provjeriPodudarnost(odlomci[id].tekst, z); if (r.podudarneRijeci) dokazi.push({ id, url, udio: Math.round(100 * r.podudarneRijeci / r.rijeciRada) / 100 }); }
  } catch (g) { const k = `${(g as Error).constructor.name} ${(g as Error).message.replace(/^\S+: /, "").slice(0, 40)}`; pogreske[k] = (pogreske[k] ?? 0) + 1; }
}
// Narodne novine zadnje: isti host može još koristiti drugo mjerenje.
const red = popis.sort((a, b) => Number(a.h === "narodne-novine.nn.hr") - Number(b.h === "narodne-novine.nn.hr")).map((p) => p.uzeto);
await Promise.all(Array.from({ length: 12 }, async () => { for (let l; (l = red.shift());) await host(l); }));
const redci = odlomci.map((o, id) => { const d = dokazi.filter((x) => x.id === id).sort((a, b) => b.udio - a.udio)[0]; return { id, vrsta: o.vrsta, preinaka: o.preinaka, dokazano: !!d && d.udio >= 0.5, udio: d?.udio ?? 0, url: d?.url, tocan: !!d && poId.get(o.izvor)!.adrese.some((a) => istaAdresa(a, d.url)) }; });
const broj = (k: "vrsta" | "preinaka") => Object.fromEntries([...new Set(redci.map((r) => r[k]))].map((v) => { const x = redci.filter((r) => r[k] === v); return [v, `${x.filter((r) => r.dokazano).length}/${x.length}`]; }));
const ishod = { datum: new Date().toISOString().slice(0, 10), adresa: naAdresi.size, otvoreno, pogreske, dokazano: `${redci.filter((r) => r.dokazano).length}/72`, naDrugojAdresi: redci.filter((r) => r.dokazano && !r.tocan).length, poVrsti: broj("vrsta"), poPreinaci: broj("preinaka"), redci };
await writeFile("bench/rezultati-web-svi-kandidati.json", JSON.stringify(ishod, null, 1) + "\n");
console.log(JSON.stringify({ ...ishod, redci: undefined }, null, 1));
