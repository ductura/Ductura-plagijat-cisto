// Četvrti krug: izravna pretraga tuđih izvora, bez vlastite baze. Traži se svih 72 odlomaka i 24 izmišljene rečenice.
//   NODE_USE_ENV_PROXY=1 node bench/web-izravno.ts <tražilica: narodne-novine | doaj | core> [naknadno: id,id]
// Bez popisa ide glavni prolaz (samo dulji nizovi); s popisom id-ova naknadni, s kraćim nizovima.
import { readFile, writeFile } from "node:fs/promises";
import { procitajRad } from "../src/citanje/index.ts";
import { core, doaj, narodneNovine, provjeriIzravno } from "../src/pretraga-izvora.ts";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";
import { istaAdresa, slozi, zapisHrcka, type Izvor } from "./mjere/web.ts";

const naziv = process.argv[2], napravi = { "narodne-novine": narodneNovine, doaj, core }[naziv];
if (!napravi) throw new Error("tražilica je narodne-novine, doaj ili core");
const izvori: Izvor[] = JSON.parse(await readFile("podaci/web-tocnost/izvori.json", "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
const radovi = slozi(izvori), mreza = new PristojnaMreza(), t = napravi((u) => mreza.dohvati(u));
const bez = (h: string) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
async function otvori(url: string): Promise<string> {
  const b = await mreza.dohvati(url);
  if (Buffer.from(b.subarray(0, 4)).toString() !== "%PDF") {
    const html = new TextDecoder().decode(b), pdf = new URL(url).host === "hrcak.srce.hr" ? zapisHrcka(html).datoteke[0] : undefined;
    return bez(html) + (pdf ? " " + await otvori(pdf).catch(() => "") : "");
  }
  const c = await procitajRad(b);
  if (!c.ok) throw new Error(c.razlog);
  return c.rad.tekst;
}
const ulaz = [...radovi.flatMap((r) => r.odlomci).map((o, id) => ({ id, vrsta: o.vrsta as string, preinaka: o.preinaka as string, tekst: o.tekst, izvor: o.izvor as string | null })),
  ...radovi.filter((r) => r.odlomci.length).slice(0, 24).map((r, i) => ({ id: 100 + i, vrsta: "izmisljeno", preinaka: "-", tekst: r.tekst.slice(0, r.tekst.indexOf(r.odlomci[0].tekst)).trim() || r.tekst.slice(0, 200), izvor: null }))];
// Prvo vlastita vrsta izvora, da se djelomičan prolaz može pročitati.
ulaz.sort((a, b) => Number(b.vrsta.startsWith(naziv)) - Number(a.vrsta.startsWith(naziv)));
const samo = process.argv[3]?.split(",").map(Number), sufiks = samo ? "-naknadno" : "";
const redci: Record<string, unknown>[] = [];
for (const u of ulaz.filter((x) => !samo || samo.includes(x.id))) {
  const r = await provjeriIzravno(u.tekst, [t], otvori, { kratki: samo ? 3 : 0 }), d = r.dokazi[0];
  const tocan = u.izvor !== null && r.dokazi.some((x) => poId.get(u.izvor!)!.adrese.some((a) => istaAdresa(a, x.url)));
  redci.push({ id: u.id, vrsta: u.vrsta, preinaka: u.preinaka, dokazano: !!d && d.udio >= 0.5, udio: d ? Math.round(d.udio * 100) / 100 : 0, tocan, upita: r.upita, otvoreno: r.otvoreno, url: d?.url, greske: r.greske });
  console.log(JSON.stringify(redci.at(-1)));
  const zbroj = Object.fromEntries([...new Set(redci.map((x) => `${x.vrsta} ${x.preinaka}`))].map((k) => { const x = redci.filter((y) => `${y.vrsta} ${y.preinaka}` === k); return [k, { odlomaka: x.length, dokazano: x.filter((y) => y.dokazano).length, tocnaAdresa: x.filter((y) => y.tocan).length }]; }));
  await writeFile(`bench/rezultati-web-izravno-${naziv}${sufiks}.json`, JSON.stringify({ datum: new Date().toISOString().slice(0, 10), trazilica: naziv, zbroj, redci }, null, 1) + "\n");
}
