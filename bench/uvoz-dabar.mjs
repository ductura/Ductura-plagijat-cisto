// Uvoz otisaka iz Dabra u dijelovima. Prototip izvan produkcije.
// Pravila: samo info:eu-repo/semantics/openAccess, robots.txt po hostu
// (ukljucujuci Crawl-delay), tekst PDF-a zivi samo u memoriji i odbacuje
// se, spremaju se otisci, metapodaci i poveznica. Nastavak: postojeci
// zapisi u indeksu preskacu se po id-u.
// Uporaba: node bench/uvoz-dabar.mjs [limit] [stranica.xml]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { napraviZapis, parseRobots } from "../src/baza-javnih.ts";
import { parseOaiPmh } from "../src/javni.ts";

const UA = "DucturaPlagijat-prototip (kontakt@ductura.org)";
const INDEKS = new URL("../podaci/dabar-indeks.json", import.meta.url).pathname;
const limit = Number(process.argv[2] ?? 20);
const nacin = process.argv[4] ?? "pdf"; // pdf | sazetak
const stranicaDatoteka = process.argv[3];
const spavaj = (ms) => new Promise((r) => setTimeout(r, ms));
const zadnjiZahtjev = new Map(); // host -> vrijeme, za Crawl-delay
const robotsCache = new Map();

async function politeFetch(url, opcije = {}) {
  const host = new URL(url).host;
  let pravila = robotsCache.get(host);
  if (!pravila) {
    const r = await fetch(`https://${host}/robots.txt`, { headers: { "User-Agent": UA } });
    pravila = parseRobots(r.ok ? await r.text() : "", "DucturaPlagijat");
    robotsCache.set(host, pravila);
    zadnjiZahtjev.set(host, Date.now());
  }
  const putanja = new URL(url).pathname;
  if (!pravila.dopusteno(putanja)) throw new Error(`robots zabranjuje ${url}`);
  const delayMs = Math.max(3000, (pravila.crawlDelaySekunde ?? 0) * 1000);
  const cekaj = (zadnjiZahtjev.get(host) ?? 0) + delayMs - Date.now();
  if (cekaj > 0) await spavaj(cekaj);
  const odgovor = await fetch(url, { ...opcije, headers: { "User-Agent": UA } });
  zadnjiZahtjev.set(host, Date.now());
  return odgovor;
}

// Provenance u OAI zapisu nosi izvorni repozitorij i lokalni id, npr.
// baseURL https://repozitorij.mef.unizg.hr/oai/ i oai:...:mef_1, pa je
// objekt mef:1, a PDF na /islandora/object/mef%3A1/datastream/PDF/view.
function pdfUrlIzZapisa(siroviZapis) {
  const base = siroviZapis.match(/<baseURL>(https?:\/\/[^<]+)<\/baseURL>/)?.[1];
  const lokalni = siroviZapis.match(/<identifier>oai:[^:]+:([A-Za-z0-9]+)_(\d+)<\/identifier>/) ??
    siroviZapis.match(/<identifier>oai:[^:]+:([A-Za-z0-9]+)_(\d+)<\/identifier>/g);
  if (!base) return null;
  const m = [...siroviZapis.matchAll(/<identifier>oai:[^<]+:([A-Za-z0-9]+)_(\d+)<\/identifier>/g)].at(-1);
  if (!m) return null;
  const host = new URL(base).host;
  return `https://${host}/islandora/object/${m[1]}%3A${m[2]}/datastream/PDF/view`;
}

const pocetak = Date.now();
let xml;
if (stranicaDatoteka) {
  xml = readFileSync(stranicaDatoteka, "utf8");
} else {
  const token = process.env.OAI_TOKEN;
  const r = await politeFetch(token
    ? `https://dabar.srce.hr/oai/?verb=ListRecords&resumptionToken=${encodeURIComponent(token)}`
    : "https://dabar.srce.hr/oai/?verb=ListRecords&metadataPrefix=oai_dc");
  if (!r.ok) throw new Error(`OAI HTTP ${r.status}`);
  xml = await r.text();
}
const sirovi = [...xml.matchAll(/<record>([\s\S]*?)<\/record>/g)].map((m) => m[1]);
const { zapisi, resumptionToken } = parseOaiPmh(xml);
const poId = new Map(zapisi.map((z) => [z.identifikator, z]));

mkdirSync(dirname(INDEKS), { recursive: true });
const indeks = existsSync(INDEKS) ? JSON.parse(readFileSync(INDEKS, "utf8")) : [];
const imamo = new Set(indeks.map((z) => z.id));

let obradjeno = 0, preskocenoPristup = 0, preskocenoVecImamo = 0, greske = 0;
const blokiraniHostovi = new Set(); // 403/418/429: host se vise ne dira
// Redoslijed po hostovima naizmjence, da jedan repozitorij ne nosi sav promet.
const poHostu = new Map();
for (const z of sirovi) {
  const h = z.match(/<baseURL>https?:\/\/([^/<]+)/)?.[1] ?? "?";
  poHostu.set(h, [...(poHostu.get(h) ?? []), z]);
}
const poredani = [];
for (let i = 0; poredani.length < sirovi.length; i++)
  for (const lista of poHostu.values()) if (lista[i]) poredani.push(lista[i]);
for (const siroviZapis of poredani) {
  if (obradjeno >= limit) break;
  const id = siroviZapis.match(/<header>\s*<identifier>([^<]+)<\/identifier>/)?.[1];
  const meta = id ? poId.get(id) : undefined;
  if (!meta) continue;
  if (!/info:eu-repo\/semantics\/openAccess/.test(siroviZapis)) { preskocenoPristup++; continue; }
  if (imamo.has(id)) { preskocenoVecImamo++; continue; }
  const pdfUrl = pdfUrlIzZapisa(siroviZapis);
  if (!pdfUrl) { greske++; continue; }
  if (blokiraniHostovi.has(new URL(pdfUrl).host)) continue;
  try {
    if (nacin === "sazetak") {
      // Puni tekst je iza anti-bot zastite (HTTP 418); ne zaobilazi se.
      // Otisci naslova i sazetka iz OAI metapodataka, oznaceno opsegom.
      const tekst = [meta.naslov, meta.sazetak ?? ""].join("\n");
      const prava = [...siroviZapis.matchAll(/<dc:rights[^>]*>([^<]+)<\/dc:rights>/g)].map((m) => m[1]);
      indeks.push({ ...napraviZapis(tekst, {
        id, izvor: "dabar", naslov: meta.naslov, autori: meta.autori,
        godina: meta.godina, poveznica: meta.poveznica ?? pdfUrl,
        licenca: prava.join("; "), preuzeto: new Date().toISOString(),
      }), opseg: "sazetak" });
      obradjeno++;
      writeFileSync(INDEKS, JSON.stringify(indeks));
      continue;
    }
    const r = await politeFetch(pdfUrl);
    if ([403, 418, 429].includes(r.status)) blokiraniHostovi.add(new URL(pdfUrl).host);
    if (!r.ok) throw new Error(`PDF HTTP ${r.status}`);
    const pdf = Buffer.from(await r.arrayBuffer());
    if (!pdf.subarray(0, 4).equals(Buffer.from("%PDF"))) throw new Error("nije PDF");
    const tekst = execFileSync("pdftotext", ["-", "-"], { input: pdf, maxBuffer: 64 * 1024 * 1024 }).toString("utf8");
    const prava = [...siroviZapis.matchAll(/<dc:rights[^>]*>([^<]+)<\/dc:rights>/g)].map((m) => m[1]);
    indeks.push(napraviZapis(tekst, {
      id, izvor: "dabar", naslov: meta.naslov, autori: meta.autori,
      godina: meta.godina, poveznica: meta.poveznica ?? pdfUrl,
      licenca: prava.join("; "), preuzeto: new Date().toISOString(),
    }));
    obradjeno++;
    console.log(`${obradjeno}/${limit} ${id} rijeci=${indeks.at(-1).brojRijeci} otisaka=${indeks.at(-1).otisci.length}`);
    writeFileSync(INDEKS, JSON.stringify(indeks));
  } catch (e) {
    greske++;
    console.log(`greska ${id}: ${e.message}`);
  }
}
const otisaka = indeks.reduce((s, z) => s + z.otisci.length, 0);
console.log(JSON.stringify({
  zapisaUkupno: indeks.length, otisakaUkupno: otisaka,
  novih: obradjeno, preskocenoPristup, preskocenoVecImamo, greske, blokiraniHostovi: [...blokiraniHostovi],
  trajanjeSekundi: Math.round((Date.now() - pocetak) / 1000),
  resumptionToken: resumptionToken ?? null,
}, null, 2));
