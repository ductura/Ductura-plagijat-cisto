// Ručno: node bench/hr-ojs.ts 40. Tekst i javni podaci za atribuciju
// ostaju u memoriji, u izlaz idu samo agregati. Ovo je pokus dohvaćanja.
// Ne utvrđuje recenziranost ili znanstvenu kategoriju svakog članka.
import { createHash } from "node:crypto";
import { setTimeout as cekaj } from "node:timers/promises";
import { procitajRad } from "../src/citanje/index.ts";
import { GRANICE } from "../src/citanje/rad.ts";
import { parseRobots } from "../src/baza-javnih.ts";

const host = "https://studialexicographica.lzmk.hr";
const sha = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex");
interface Kandidat { id: string; licenca: string; sazetak: boolean }
interface Meta { url: string; licenca: string; otisak: string; stranica: number; otisakPdf: string }
interface Skup { odlomci: string[][]; metapodaci: Meta[]; odbijeni: number }
export function blokovi(tekst: string) {
  const tijelo = tekst.normalize("NFC").toLowerCase().split(/(?:^|\n)\s*(?:literatura|izvori i literatura|bibliografija|references|summary|popis literature)\s*[:\n]/)[0];
  const rijeci = tijelo.match(/\p{L}+/gu) ?? [], rezultat: string[] = [];
  for (let i = 192; i + 96 <= rijeci.length - 96; i += 96) {
    const dio = rijeci.slice(i, i + 96);
    if (dio.filter(r => /^(i|je|te|su|na|u|za|se|koji|da|od|ili|iz|koje)$/.test(r)).length >= 5
      && dio.some(r => /[čćžđš]/.test(r))) rezultat.push(dio.join(" "));
  }
  return rezultat;
}
async function dohvati(put: string) {
  const r = await fetch(host + put, { redirect: "error", signal: AbortSignal.timeout(60000),
    headers: { "User-Agent": "DucturaPlagijat/1.0 (https://github.com/ductura/Ductura-plagijat-cisto)" } });
  if (!r.ok) throw Error(`Dohvat izdavača zaustavljen, HTTP ${r.status}`);
  return r;
}

async function procitajPdf(r: Response) {
  if (!r.headers.get("content-type")?.toLowerCase().startsWith("application/pdf") || !r.body)
    throw Error("Odgovor nije PDF.");
  let velicina = 0;
  const dijelovi: Uint8Array[] = [];
  for await (const dio of r.body) {
    velicina += dio.length;
    if (velicina > GRANICE.bajtova) return null;
    dijelovi.push(dio);
  }
  return Buffer.concat(dijelovi);
}

// Studia lexicographica (LZMK). Isključivo javni članci na hrvatskom.
// Naslov, autori i prava svakog rada dostupni su iz veze na izvornik.
// Ograničeno na postojeći oblik OAI izvoza. Nepoznate licence preskačemo.
export function kandidatiOjs(xml: string): Kandidat[] {
  const radovi: Kandidat[] = [];
  for (const [, red] of xml.matchAll(/<record>([\s\S]*?)<\/record>/g)) {
    if (!red.includes("<dc:language>hrv</dc:language>") ||
      !red.includes("<dc:type>info:eu-repo/semantics/article</dc:type>") ||
      !/<dc:description[^>]*>[^<]{150,}/.test(red) || /status="deleted"/.test(red)) continue;
    const naslovi = [...red.matchAll(/<dc:title[^>]*>([^<]+)<\/dc:title>/g)];
    if (!naslovi.length || naslovi.some(([, naslov]) =>
      /^(?:uvodnik|uvodna riječ|riječ uredni|iz uredništva|editorial|bibliografij[ae]|bibliography|popis radova|errata|ispravak|in memoriam|obituar|sadržaj|kazalo|upute autora)/i.test(naslov.trim()))) continue;
    const licence = [...new Set([...red.matchAll(/<dc:rights[^>]*>(https?:\/\/[^<]+)<\/dc:rights>/g)]
      .map(m => m[1].replace(/\/$/, "")))];
    if (licence.length !== 1) continue;
    const licenca = licence[0].match(/^https:\/\/creativecommons\.org\/licenses\/(by\/4\.0|by-sa\/3\.0)$/)?.[1];
    const id = red.match(/<dc:relation>https:\/\/studialexicographica\.lzmk\.hr\/sl\/article\/view\/(\d+\/\d+)<\/dc:relation>/)?.[1];
    if (licenca && id && red.includes(`<dc:identifier>${host}/sl/article/view/${id.split("/")[0]}</dc:identifier>`))
      radovi.push({ id, licenca, sazetak: true });
  }
  return radovi;
}

async function katalogOjs(ucitaj: (put: string) => Promise<Response>) {
  const popis: Kandidat[] = [];
  let parametar = "metadataPrefix=oai_dc";
  for (let i = 0; i < 5; i++) {
    const put = "/sl/oai?verb=ListRecords&" + parametar;
    const xml = await (await ucitaj(put)).text();
    if (!xml.includes("<ListRecords>") || !xml.includes("</ListRecords>")) throw Error("Neispravan OAI odgovor.");
    popis.push(...kandidatiOjs(xml));
    const token = xml.match(/<resumptionToken[^>]*>([a-zA-Z0-9]+)<\/resumptionToken>/)?.[1];
    if (!token) break;
    parametar = "resumptionToken=" + token;
  }
  return jedinstveniOjs(popis);
}

// Isti ID članka s proturječnim licencama preskačemo i uz različite PDF-ove.
export function jedinstveniOjs(popis: Kandidat[]) {
  const radovi = new Map<string, Kandidat | null>();
  for (const k of popis) {
    const id = k.id.split("/")[0];
    if (!radovi.has(id)) radovi.set(id, k);
    else if (radovi.get(id)?.licenca !== k.licenca) radovi.set(id, null);
  }
  return [...radovi.values()].filter((r): r is Kandidat => r !== null);
}

export async function ojs(cilj = 40) {
  if (!Number.isInteger(cilj) || cilj < 1 || cilj > 100) throw Error("Dopušteno je 1 do 100 radova.");
  const pravila = parseRobots(await (await dohvati("/robots.txt")).text());
  const ucitaj = async (put: string) => {
    if (!pravila.dopusteno(put)) throw Error("Pristup nije dopušten.");
    await cekaj(1000 * Math.max(5, pravila.crawlDelaySekunde ?? 0));
    return dohvati(put);
  };
  const s: Skup = { odlomci: [], metapodaci: [], odbijeni: 0 };
  for (const k of await katalogOjs(ucitaj)) {
    if (s.odlomci.length >= cilj) break;
    let b: Uint8Array | null;
    try {
      b = await procitajPdf(await ucitaj("/sl/article/download/" + k.id));
    } catch (e) {
      // Ne ponavljamo neuspjele zahtjeve. HTTP ograničenja prekidaju cijelu obradu.
      if (!(e instanceof Error && e.name === "TimeoutError")) throw e;
      b = null;
    }
    if (!b) { s.odbijeni++; continue; }
    const c = await procitajRad(new Uint8Array(b));
    if (!c.ok || c.rad.format !== "pdf" || c.rad.neprocitaneStranice.length || !c.rad.stranica) {
      s.odbijeni++;
      continue;
    }
    const tekst = c.rad.tekst, blok = blokovi(tekst), otisak = sha(tekst), otisakPdf = sha(b);
    if (blok.length < 6 || s.metapodaci.some(x => x.otisak === otisak || x.otisakPdf === otisakPdf)) {
      s.odbijeni++;
      continue;
    }
    s.odlomci.push(blok);
    s.metapodaci.push({
      url: host + "/sl/article/view/" + k.id.split("/")[0],
      licenca: "https://creativecommons.org/licenses/" + k.licenca + "/",
      otisak, stranica: c.rad.stranica, otisakPdf,
    });
  }
  return s;
}

if (import.meta.main) {
  const x = await ojs(Number(process.argv[2] ?? "40"));
  console.log({ radova: x.odlomci.length, blokova: x.odlomci.flat().length, odbijeni: x.odbijeni,
    ccBy40: x.metapodaci.filter(m => m.licenca.endsWith("/by/4.0/")).length,
    ccBySa30: x.metapodaci.filter(m => m.licenca.endsWith("/by-sa/3.0/")).length,
    stranica: x.metapodaci.reduce((z, m) => z + m.stranica, 0) });
}
