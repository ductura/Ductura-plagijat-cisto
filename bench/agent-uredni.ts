// Lazne uzbune: 180 urednih radova usporedjuje se sa svim stranicama oba mjerna skupa, kao da ih je pretraga sve nasla.
// Uz to: koliko pogresnih izvora ostaje uz 72 preuzeta odlomka s pravilom o pokrivenim kratkim nalazima i bez njega.
//   node bench/agent-uredni.ts      (treba podaci/web-tocnost*/izvori.json; bez mreze)
import { readFile, writeFile } from "node:fs/promises";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { SKUPINE, uredniRadovi } from "./mjere/uredni.ts";
import { slozi, VRSTE_IZVORA, type Izvor } from "./mjere/web.ts";

const mapa = process.argv[2] ?? "podaci", citaj = async (m: string): Promise<Izvor[]> => JSON.parse(await readFile(`${mapa}/${m}/izvori.json`, "utf8"));
const skupovi = [await citaj("web-tocnost"), await citaj("web-tocnost-novi")], svi = [...new Map(skupovi.flat().map((i) => [i.adrese[0], i])).values()];
const zbirka = new ZbirkaUMemoriji(svi.map((i) => ({ id: i.adrese[0], vrsta: "izvor", tekst: i.tekst })));
const radovi = uredniRadovi(svi.map((i) => i.tekst)), uzbune: { rad: string; url: string; kategorija: string; tekst: string }[] = [];
let citata = 0;
for (const r of radovi) for (const p of provjeriPodudarnost(r.tekst, zbirka).podudaranja) {
  if (p.kategorija === "correctly-cited") citata++; else uzbune.push({ rad: r.id, url: p.izvorId, kategorija: p.kategorija, tekst: r.tekst.slice(p.pocetak, p.kraj) });
}
const visak = { odlomaka: 0, bez: 0, uz: 0, pronadenoBez: 0, pronadenoUz: 0 };
for (const [n, s] of skupovi.entries()) for (const rad of slozi(s, undefined, n ? VRSTE_IZVORA.filter((v) => v !== "wikipedija") : undefined)) {
  const a = provjeriPodudarnost(rad.tekst, zbirka).podudaranja, b = provjeriPodudarnost(rad.tekst, zbirka, { bezPokrivenih: true }).podudaranja;
  for (const o of rad.odlomci) {
    const od = rad.tekst.indexOf(o.tekst), do_ = od + o.tekst.length, pravi = s.find((i) => i.id === o.izvor)!.adrese[0], u = (x: typeof a) => new Set(x.filter((p) => p.pocetak < do_ && p.kraj > od).map((p) => p.izvorId));
    const x = u(a), y = u(b);
    visak.odlomaka++; visak.pronadenoBez += Number(x.has(pravi)); visak.pronadenoUz += Number(y.has(pravi));
    visak.bez += [...x].filter((i) => i !== pravi).length; visak.uz += [...y].filter((i) => i !== pravi).length;
  }
}
const ishod = { datum: new Date().toISOString().slice(0, 10), stranica: svi.length, radova: radovi.length, radovaSUzbunom: new Set(uzbune.map((x) => x.rad)).size, poSkupini: Object.fromEntries(SKUPINE.map((s) => [s, new Set(uzbune.filter((x) => x.rad.startsWith(s)).map((x) => x.rad)).size])), urednoPrepoznatihCitata: citata, pogresniIzvori: visak, uzbune };
await writeFile("bench/rezultati-agent-uredni.json", JSON.stringify(ishod, null, 1) + "\n");
console.log(JSON.stringify(ishod, null, 1).slice(0, 4000));
