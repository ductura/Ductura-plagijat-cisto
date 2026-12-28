// node bench/zbornici.ts — odabrani cjeloviti znanstveni radovi iz zbornika
// Peradarski dani 2026., ur. Mirta Balenović. Izvornici, naslovi i svi autori
// u sadržaju na poveznici ispod. CC BY 4.0. Samo lokalni izračun, bez izvoza teksta.
// Izdavač svaki rad nudi zasebno. Plenarno predavanje bez Uvoda nije uključeno.
import { createHash } from "node:crypto";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";
import { dozvolaIzvora } from "../src/uvoz/dozvola.ts";
import { procitajRad } from "../src/citanje/index.ts";
import { HrLeme } from "../src/hr-leme.ts";
import { dohvati } from "./hr-leme.ts";
import { izostavi } from "./hr-izostavi.ts";
import { ulomci } from "./hr-radovi.ts";

const katalog = "https://omp.srce.hr/index.php/peradarski-dani/catalog/";
const izvor = katalog + "book/740";
const licenca = "https://creativecommons.org/licenses/by/4.0";
const odabir = [
  [9662, "PREGLED UZGOJA HRVATSKIH IZVORNIH PASMINA", "Zlatko Janječić", "95b0aec4324264b9af22a95de604322e04449034e5dd4d230a883dfad02183cc"],
  [9672, "PREDNOSTI I PROBLEMI DRŽANJA KOKOŠI NESILICA", "Mario Ostović", "2e2008004560ee061543de1fab0bb759c94589020c593dcddea54013ad773850"],
  [9675, "MIKROPLASTIKA KAO NOVI IZAZOV", "Zlata Kralik", "dfa9b8b5bce5fd108e2791844248491bb0e723f2cec5353a78f3e7cacc51fa3f"],
] as const;

export function provjeriSadrzaj(html: string) {
  const prava = [...html.matchAll(/<meta name="DC\.Rights" content="([^"]+)"/g)];
  if (!prava.some(m => m[1] === licenca) || !dozvolaIzvora([html]).ok
    || !html.includes("Svi radovi objavljuju se pod licencom Creative Commons Attribution 4.0 International"))
    throw Error("Licenca za radove nije potvrđena.");
  const stavke = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => m[1].replace(/\s+/g," "));
  return odabir.map(([id, naslov, autor, otisak]) => {
    const put = "740/93/" + id;
    const pogodak = stavke.filter(s => s.includes('href="' + katalog + "view/" + put + '"'));
    if (pogodak.length !== 1 || !pogodak[0].includes('<div class="title"> ' + naslov)
      || !pogodak[0].includes('<div class="authors"> ' + autor))
      throw Error("Promjena sadržaja zbornika.");
    return { url: katalog + "download/" + put + "?inline=1", naslov, otisak };
  });
}

export async function zbornik(mreza = new PristojnaMreza()) {
  const radovi = provjeriSadrzaj(new TextDecoder().decode(await mreza.dohvati(izvor)));
  const odlomci: string[][] = [];
  let stranica = 0;
  for (const { url, naslov, otisak } of radovi) {
    const pdf = await mreza.dohvati(url);
    if (createHash("sha256").update(pdf).digest("hex") !== otisak)
      throw Error("Promijenjena datoteka rada.");
    const r = await procitajRad(pdf);
    if (!r.ok || r.rad.format !== "pdf" || r.rad.neprocitaneStranice.length || !r.rad.stranica
      || !r.rad.tekst.slice(0, 400).replace(/\s+/g, " ").includes(naslov))
      throw Error("Neispravan ili nepotpun PDF.");
    stranica += r.rad.stranica;
    odlomci.push(ulomci(r.rad.tekst));
  }
  return { odlomci, stranica };
}

if (import.meta.main) {
  const { odlomci, stranica } = await zbornik();
  const model = new HrLeme((await dohvati("train")).recenice.flat());
  console.log(JSON.stringify({ izvor, licenca, stranica, ulomaka: odlomci.flat().length, ...izostavi(odlomci, model) }));
}
