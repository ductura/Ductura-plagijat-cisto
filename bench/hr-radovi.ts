// Jednokratno lokalno mjerenje na hrvatskim radovima časopisa AEC, HAED.
// Izvorne verzije, popis autora i licence dostupni su preko poveznica izdavača.
// U memoriji se čita cijeli PDF. Izlaz ne sadrži tekst ni nalaze pojedinih autora.
import { createHash } from "node:crypto";
import { setTimeout as cekaj } from "node:timers/promises";
import { parseRobots } from "../src/baza-javnih.ts";
import { procitajRad } from "../src/citanje/index.ts";

const clanci: [number, string][] = [
  [1, "kako-hrvatski-potrosaci-percipiraju-razlicite-vrste-burgera"],
  [3, "stanje-i-perspektive-ekoloske-poljoprivredne-proizvodnje-u-bujstini"],
  [5, "digitalna-valuta-sredisnje-banke-u-eurozoni-prilike-i-izazovi"],
  [6, "korisnici-financijskih-potpora-za-poljoprivrednike-u-osjecko-baranjskoj-zupaniji-u-2023-godini"],
];
const otisci = new Map([
  [1, "bb49eafd52952f0f6f3155ee153d8563540098a5e483e3fbee6e0ea40a5e788c"],
  [3, "e7a71baab756d8409d06e40ce5653ffec2ee65deb0aa8e5a5316f86cef32a302"],
  [5, "f19cfb0d8a1c1b55bedf3fd89e8f15f6780392cd6b5e57d2113b8e90f5898ec2"],
  [6, "75a6481735ffebfd94c5b4d2b45629c2e97b9291b8af633c17063502fd2619d2"],
]);
const host = "https://haed.hr";
const licenca = "https://creativecommons.org/licenses/by/4.0/";
export function provjeriClanak(html: string, broj: number) {
  const put = `/wp-content/uploads/2026/06/AEC-2025-2-${broj}.pdf`;
  const doi = `https://doi.org/10.69680/ac.15.2.${broj}`;
  if (!otisci.has(broj) || !html.match(/https:\/\/doi\.org\/10\.69680\/ac\.15\.2\.\d+/g)?.includes(doi)
    || !html.includes(`href="${host}${put}"`))
    throw Error("Poveznica ili DOI članka su promijenjeni.");
  if (!/CC BY 4\.0[\s\S]{0,300}https:\/\/creativecommons\.org\/licenses\/by\/4\.0\//.test(html))
    throw Error("Licenca članka nije potvrđena.");
  return put;
}

export function ulomci(tekst: string) {
  const rijeci = tekst.normalize("NFC").toLowerCase().match(/\p{L}+/gu) ?? [];
  const od = rijeci.indexOf("uvod");
  if (od < 0) throw Error("Nije pronađen početak glavnog teksta.");
  const doKraja = rijeci.findIndex((r, i) => i > od + 500 && ["literatura", "references"].includes(r));
  const kraj = doKraja < 0 ? rijeci.length : doKraja;
  const dijelovi: string[] = [];
  for (let i = od + 1; i + 96 <= kraj; i += 96) {
    const dio = rijeci.slice(i, i + 96);
    if (dio.filter(r => /^(i|je|te|su|na|u|za|se|koji|da|od|ili|iz|koje)$/.test(r)).length >= 5
      && dio.some(r => /[čćžđš]/.test(r))) dijelovi.push(dio.join(" "));
  }
  if (dijelovi.length < 5) throw Error("Premalo hrvatskih ulomaka.");
  return dijelovi;
}

export async function hrvatskiRadovi() {
  async function dohvati(put: string) {
    const r = await fetch(host + put, { redirect: "error", signal: AbortSignal.timeout(30000),
      headers: { "User-Agent": "DucturaPlagijat-prototip/1.0 (https://github.com/ductura/Ductura-plagijat-cisto)" } });
    if (!r.ok) throw Error(`Dohvat izdavača zaustavljen, HTTP ${r.status}`);
    return r;
  }
  const pravila = parseRobots(await (await dohvati("/robots.txt")).text());
  async function ucitaj(put: string) {
    if (!pravila.dopusteno(put)) throw Error("Dohvat nije dopušten.");
    await cekaj(1000 * Math.max(3, pravila.crawlDelaySekunde ?? 0));
    return dohvati(put);
  }
  const odlomci: string[][] = [], verzije: string[] = [];
  let stranica = 0;
  for (const [broj, naslov] of clanci) {
    const html = await (await ucitaj(`/aec/aec-15-2/${naslov}/`)).text();
    const pdf = await ucitaj(provjeriClanak(html, broj));
    const b = new Uint8Array(await pdf.arrayBuffer());
    const verzija = createHash("sha256").update(b).digest("hex");
    if (verzija !== otisci.get(broj)) throw Error("Promjena verzije PDF-a. Potreban je pregled.");
    const procitano = await procitajRad(b);
    if (!procitano.ok || procitano.rad.format !== "pdf" || procitano.rad.neprocitaneStranice.length)
      throw Error("PDF nije u cijelosti pročitan.");
    const rad = procitano.rad;
    odlomci.push(ulomci(rad.tekst));
    verzije.push(verzija);
    stranica += rad.stranica ?? 0;
  }
  return { odlomci, stranica, verzije };
}


// Za pregled izvora i broj dostupnih ulomaka: node bench/hr-radovi.ts
// Za mjerenje s izostavljanjem pojedinog rada: node bench/hr-izostavi.ts
if (import.meta.main) {
  const { odlomci, stranica } = await hrvatskiRadovi();
  console.log({ izdanje: "AEC 15(2)", licenca, radova: odlomci.length, stranica,
    ulomaka: odlomci.flat().length, duljinaUlomka: 96 });
}
