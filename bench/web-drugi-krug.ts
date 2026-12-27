// Drugi krug na promašajima iz prvog: koja postavka pretrage pomaže, i koliko nađe vlastiti indeks istih izvora.
//   node bench/web-drugi-krug.ts <mapa s adrese-a|b|c.json>
import { readFile, writeFile } from "node:fs/promises";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { istaAdresa, slozi, type Izvor } from "./mjere/web.ts";

const izvori: Izvor[] = JSON.parse(await readFile("podaci/web-tocnost/izvori.json", "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
const radovi = slozi(izvori), odlomci = radovi.flatMap((r) => r.odlomci);
const ishod: Record<string, unknown> = {}, bilo = new Set<string>();
for (const [k, naziv] of [["a", "navodnici"], ["b", "kratak upit"], ["c", "samo tri hrvatska izvora"]]) {
  const r: Record<string, string[]> = JSON.parse(await readFile(`${process.argv[2]}/adrese-${k}.json`, "utf8")), poVrsti: Record<string, string> = {};
  let nadeno = 0;
  for (const v of new Set(odlomci.map((o) => o.vrsta))) {
    const ids = Object.keys(r).filter((i) => odlomci[Number(i)].vrsta === v);
    const da = ids.filter((i) => r[i].some((a) => poId.get(odlomci[Number(i)].izvor)!.adrese.some((b) => istaAdresa(a, b))));
    da.forEach((i) => bilo.add(i)); nadeno += da.length; poVrsti[v] = `${da.length}/${ids.length}`;
  }
  const h: Record<string, number> = {};
  for (const a of Object.values(r).flat()) { const x = new URL(a).host.toLowerCase(); h[x] = (h[x] ?? 0) + 1; }
  ishod[naziv] = { nadeno: `${nadeno}/${Object.keys(r).length}`, poVrsti, domene: Object.fromEntries(Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 4)) };
}
ishod["bilo koja postavka"] = `${bilo.size}/16`;
// Cijeli rad protiv indeksa svih izvora; točan je samo pogodak na pravom izvoru i na mjestu odlomka.
const zbirka = new ZbirkaUMemoriji(izvori.map((i) => ({ id: i.id, vrsta: "izvor", tekst: i.tekst })));
let nasao = 0, laznih = 0;
for (const r of radovi) {
  const p = provjeriPodudarnost(r.tekst, zbirka).podudaranja;
  const mjesta = r.odlomci.map((o) => ({ o, od: r.tekst.indexOf(o.tekst), do: r.tekst.indexOf(o.tekst) + o.tekst.length }));
  nasao += mjesta.filter((m) => p.some((x) => x.izvorId === m.o.izvor && x.pocetak < m.do && x.kraj > m.od)).length;
  laznih += p.filter((x) => !mjesta.some((m) => x.pocetak < m.do && x.kraj > m.od)).length;
}
ishod["vlastiti indeks istih izvora"] = { izvora: izvori.length, nadeno: `${nasao}/${odlomci.length}`, podudaranjaUIzmisljenomTekstu: laznih };
await writeFile("bench/rezultati-web-drugi-krug.json", JSON.stringify(ishod, null, 1) + "\n");
console.log(JSON.stringify(ishod, null, 1));
