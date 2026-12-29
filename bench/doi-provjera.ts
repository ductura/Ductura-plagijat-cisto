// Ručno: node bench/doi-provjera.ts. Samo četiri javna bibliografska zapisa.
// Bez praćenja poveznica na izdavače, preuzimanja tekstova i zapisivanja odgovora.
import { setTimeout as cekaj } from "node:timers/promises";
import { parseRobots } from "../src/baza-javnih.ts";
import { provjeriDoi } from "../src/doi-provjera.ts";

const uzorak = ["10.33604/sl.17.33.4", "10.69680/ac.15.2.1", "10.69680/ac.15.2.3", "10.69680/ac.15.2.5"];
async function registar(host: string, put: string) {
  const citaj = (p: string) => fetch(host + p, { redirect: "error", signal: AbortSignal.timeout(30000),
    headers: { "User-Agent":"Ductura/1.0 (https://github.com/ductura/Ductura-plagijat-cisto)" } });
  const odgovor = await citaj("/robots.txt");
  if (!odgovor.ok && odgovor.status !== 404) throw Error(`robots.txt HTTP ${odgovor.status}`);
  const pravila = parseRobots(odgovor.ok ? await odgovor.text() : "", "Ductura");
  return async (doi: string) => {
    if (!pravila.dopusteno(put + doi)) throw Error("Pristup nije dopušten");
    await cekaj(Math.max(5, pravila.crawlDelaySekunde ?? 0) * 1000);
    const r = await citaj(put + doi);
    if (r.status === 404) return null;
    if (!r.ok) throw Error(`Dohvat zaustavljen, HTTP ${r.status}`);
    return r.json();
  };
}
if (import.meta.main) {
  const [a,c] = await Promise.all([registar("https://api.openalex.org", "/works/https://doi.org/"),
    registar("https://api.crossref.org", "/works/")]);
  for (const doi of uzorak) {
    const [oa,cr] = await Promise.all([a(doi),c(doi)]);
    console.log(JSON.stringify({doi, openAlex:!!oa, crossref:!!cr, ...provjeriDoi(doi,oa,cr)}));
  }
}
