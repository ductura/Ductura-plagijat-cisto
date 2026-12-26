// Treći krug: agent sam smišlja do šest upita po odlomku, a motor provjerava stranicu koju je odabrao.
// Bez vlastite baze: stranica se otvori, usporedi i odbaci.
//   node bench/web-agent.ts <mapa s adrese-0..3.json>
import { readFile, writeFile } from "node:fs/promises";
import { procitajRad } from "../src/citanje/index.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";
import { istaAdresa, slozi, zapisHrcka, type Izvor } from "./mjere/web.ts";

const izvori: Izvor[] = JSON.parse(await readFile("podaci/web-tocnost/izvori.json", "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
const odlomci = slozi(izvori).flatMap((r) => r.odlomci);
const nalazi: Record<string, { najbolji: string | null; kandidati: string[]; upita: number }> = Object.assign({}, ...await Promise.all([0, 1, 2, 3].map(async (k) => JSON.parse(await readFile(`${process.argv[2]}/adrese-${k}.json`, "utf8")))));
const mreze = new Map<string, PristojnaMreza>();
async function tekstStranice(url: string): Promise<string> {
  const u = new URL(url);
  if (!mreze.has(u.host)) mreze.set(u.host, new PristojnaMreza());
  const b = await mreze.get(u.host)!.dohvati(u.href);
  if (Buffer.from(b.subarray(0, 4)).toString() !== "%PDF") {
    const html = new TextDecoder().decode(b), pdf = u.host === "hrcak.srce.hr" ? zapisHrcka(html).datoteke[0] : undefined;
    // Stranica članka ima samo sažetak; puni je tekst u datoteci.
    return bezOznaka(html) + (pdf ? " " + await tekstStranice(pdf).catch(() => "") : "");
  }
  const c = await procitajRad(b);
  if (!c.ok) throw new Error(c.razlog);
  return c.rad.tekst;
}
const bezOznaka = (h: string): string => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
const redci = await Promise.all(Object.entries(nalazi).map(async ([id, n]) => {
  const o = odlomci[Number(id)], adrese = poId.get(o.izvor)!.adrese, isti = (a: string) => adrese.some((b) => istaAdresa(a, b));
  let motor = "nije otvoreno";
  if (n.najbolji) try {
    const r = provjeriPodudarnost(o.tekst, new ZbirkaUMemoriji([{ id: "i", vrsta: "izvor", tekst: await tekstStranice(n.najbolji) }]));
    motor = `${r.podudarneRijeci}/${r.rijeciRada}`;
  } catch (g) { motor = `nije otvoreno: ${(g as Error).constructor.name} ${(g as Error).message}`; }
  return { id: Number(id), vrsta: o.vrsta, preinaka: o.preinaka, upita: n.upita, medjuKandidatima: n.kandidati.some(isti), odabran: n.najbolji !== null, odabranTocan: n.najbolji !== null && isti(n.najbolji), motor, najbolji: n.najbolji };
}));
const dokazano = (m: string) => { const x = /^(\d+)\/(\d+)$/.exec(m); return !!x && Number(x[1]) / Number(x[2]) >= 0.5; };
const zbroj = { odlomaka: redci.length, upita: redci.reduce((s, r) => s + r.upita, 0), medjuKandidatima: redci.filter((r) => r.medjuKandidatima).length, odabranTocan: redci.filter((r) => r.odabranTocan).length,
  odabran: redci.filter((r) => r.odabran).length, dokazanoMotorom: redci.filter((r) => dokazano(r.motor)).length, nadenoIliDokazano: redci.filter((r) => r.medjuKandidatima || dokazano(r.motor)).length };
await writeFile("bench/rezultati-web-agent.json", JSON.stringify({ datum: new Date().toISOString().slice(0, 10), zbroj, redci }, null, 1) + "\n");
console.table(redci.map(({ najbolji, ...r }) => ({ ...r, najbolji: najbolji?.slice(8, 60) }))); console.log(zbroj);
