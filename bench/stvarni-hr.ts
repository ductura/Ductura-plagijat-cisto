// Ručno mrežno mjerenje: node bench/stvarni-hr.ts. Bez zapisivanja teksta.
// Suradnici hrvatske Wikipedije, Zagreb, revizija 7670676, CC BY-SA 4.0.
// https://hr.wikipedia.org/wiki/Zagreb  https://creativecommons.org/licenses/by-sa/4.0/
// Izvorni se odlomci tokeniziraju, a za drugi upit uklanja se svaka treća riječ.
// Doslovni oblici, bez lematizacije. Ovo je pronalaženje odlomka unutar jednog
// članka, a ne mjerenje plagijata, semantičke sličnosti ili kvalitete modela.
import { setTimeout as cekaj } from "node:timers/promises";
import { parseRobots } from "../src/baza-javnih.ts";
import { IndeksLema } from "../src/indeks-lema.ts";

const url = new URL("https://hr.wikipedia.org/wiki/Zagreb");
const revizija = "7670676";
const licenca = "https://creativecommons.org/licenses/by-sa/4.0/";
async function dohvati(adresa: URL) {
  const r = await fetch(adresa, {
    headers: { "User-Agent": "DucturaPlagijat-prototip/1.0 (https://github.com/ductura/Ductura-plagijat-cisto)" },
    redirect: "error", signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`Dohvat zaustavljen, HTTP ${r.status}`);
  return r.text();
}

const pravila = parseRobots(await dohvati(new URL("/robots.txt", url)));
if (!pravila.dopusteno(url.pathname)) throw new Error("Nije dopušteno čitanje članka.");
await cekaj(1000 * Math.max(5, pravila.crawlDelaySekunde ?? 0));
const html = await dohvati(url);
if (!html.includes(`href="${licenca}`)) throw new Error("Nije potvrđena licenca teksta.");
if (html.match(/"wgRevisionId":(\d+)/)?.[1] !== revizija)
  throw new Error("Promjena verzije članka. Ponovno provjeriti izvor i mjerenje.");

const odlomci = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => {
  const tekst = m[1].replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<[^>]+>/g, "").replace(/&[#\w]+;/g, " ").normalize("NFC");
  return [...tekst.matchAll(/\p{L}+/gu)].map(r => ({
    lema: r[0], pocetak: r.index, kraj: r.index + r[0].length,
  }));
}).filter(t => t.length >= 24);
if (odlomci.length < 10) throw new Error("Premalo odlomaka za mjerenje.");

const ustanova = "javni-eksperiment";
const indeks = new IndeksLema(ustanova);
odlomci.forEach((tokeni, odlomak) => indeks.dodaj({ ustanova, dokument: url.href, odlomak, tokeni }));
function izmjeri(skrati: boolean) {
  let prvi = 0, prvihPet = 0;
  odlomci.forEach((tokeni, i) => {
    const od = Math.floor((tokeni.length - 12) / 2);
    const upit = tokeni.slice(od, od + 12).filter((_, j) => !skrati || j % 3 !== 2).map(t => t.lema);
    const mjesto = indeks.trazi(ustanova, upit, 5).findIndex(k => k.odlomak === i);
    if (mjesto === 0) prvi++;
    if (mjesto >= 0) prvihPet++;
  });
  return { upita: odlomci.length, prvi, prvihPet };
}
console.log(JSON.stringify({ url: url.href, revizija, licenca, autori: "suradnici hrvatske Wikipedije",
  dvanaestRijeci: izmjeri(false), osamOdDvanaest: izmjeri(true) }));
