// Ručno mrežno mjerenje, jedan zahtjev: node bench/radovi-otvoreni.ts
// Zasebna serija: node bench/radovi-otvoreni.ts --provjera
// Europe PMC REST, https://europepmc.org/RestfulWebService. Samo engleski
// sažeci članaka s pojedinačnim oznakama otvorenosti Y i licence "cc by".
// Bez trajne zbirke, teksta, identifikatora ili nalaza o pojedinačnom radu u izlazu.
// Podjela je deterministička za istu stranicu rezultata. Živi API može se promijeniti.
import { IndeksLema } from "../src/indeks-lema.ts";

interface Rad {
  isOpenAccess?: string;
  license?: string;
  pubTypeList?: { pubType?: string[] };
  abstractText?: string;
  doi?: string;
  pmid?: string;
  language?: string;
  authorString?: string;
  firstPublicationDate?: string;
}

// Neovisni drugi kriterij nad istih pet kandidata. Svaki je korak u izvoru
// dug jednu ili dvije riječi. U upitu nema preskakanja. Obrada zdesna nalijevo
// čuva prethodni red DP-a i sve mogućnosti kad se ista riječ pojavljuje više puta.
export function osamPoRedu(upit: readonly string[], izvor: readonly string[]): boolean {
  if (upit.length < 8 || izvor.length < 8) return false;
  const niz = new Uint8Array(izvor.length + 2);
  for (const rijec of upit) {
    for (let i = izvor.length - 1; i >= 0; i--) {
      niz[i + 2] = rijec === izvor[i] ? 1 + Math.max(niz[i], niz[i + 1]) : 0;
      if (niz[i + 2] >= 8) return true;
    }
  }
  return false;
}

if (import.meta.main) {
  if (process.argv.length > 3 || (process.argv.length === 3 && process.argv[2] !== "--provjera"))
    throw new Error("Uporaba: node bench/radovi-otvoreni.ts [--provjera]");
  // Fiksni različiti dani. Svaki zapis prolazi i zasebnu provjeru datuma prve objave.
  const datum = process.argv[2] === "--provjera" ? "2024-06-10" : "2024-06-03";
  const adresa = new URL("https://www.ebi.ac.uk/europepmc/webservices/rest/search");
  adresa.search = new URLSearchParams({
    query: `OPEN_ACCESS:y AND LICENSE:"cc by" AND FIRST_PDATE:${datum} AND LANG:eng AND HAS_ABSTRACT:y AND SRC:MED`,
    resultType: "core", format: "json", pageSize: "100",
  }).toString();
  const odgovor = await fetch(adresa, {
    headers: { "User-Agent": "DucturaPlagijat-prototip/1.0 (https://github.com/ductura/Ductura-plagijat-cisto)" },
    redirect: "error", signal: AbortSignal.timeout(60000),
  });
  if (!odgovor.ok) { console.error("Retry-After", odgovor.headers.get("retry-after")); throw new Error(`Europe PMC: HTTP ${odgovor.status}, dohvat zaustavljen`); }
  const podaci = await odgovor.json() as { resultList: { result: Rad[] } };

  function tokeni(tekst: string) {
    const cisto = tekst.replace(/<[^>]+>|&[#\w]+;/g, " ").normalize("NFC").toLowerCase();
    return [...cisto.matchAll(/\p{L}+/gu)].map(r => ({
      lema: r[0], pocetak: r.index, kraj: r.index + r[0].length,
    }));
  }
  const doi = new Set<string>(), sazetci = new Set<string>(), radovi: ReturnType<typeof tokeni>[] = [];
  for (const r of podaci.resultList.result) {
    if (r.isOpenAccess !== "Y" || r.license !== "cc by" || r.language !== "eng"
      || r.firstPublicationDate !== datum || !r.pubTypeList?.pubType?.includes("Journal Article")
      || !r.abstractText || !r.authorString || !r.pmid || !r.doi) continue;
    const t = tokeni(r.abstractText), kljuc = t.map(x => x.lema).join(" ");
    if (t.length < 100 || doi.has(r.doi.toLowerCase()) || sazetci.has(kljuc)) continue;
    doi.add(r.doi.toLowerCase());
    sazetci.add(kljuc);
    radovi.push(t);
    if (radovi.length === 80) break;
  }
  if (radovi.length !== 80) throw new Error(`Nedovoljno prikladnih sažetaka (${radovi.length}/80)`);

  const ustanova = "eksperiment", indeks = new IndeksLema(ustanova);
  const poznati: number[] = [], kontrole: number[] = [];
  radovi.forEach((t, i) => {
    if (i % 4 === 3) { kontrole.push(i); return; }
    poznati.push(i);
    indeks.dodaj({ ustanova, dokument: String(i), odlomak: 0, tokeni: t });
  });

  // BM25 vraća kandidate i za izostavljene izvore. U ovoj kontroli dodatno
  // zahtijevamo da barem 8 različitih riječi upita bude u istom kandidatu.
  // To je pokusni prag dohvaćanja, ne ocjena plagiranja ni prag za produkciju.
  function izmjeri(skrati: boolean) {
    let prvi = 0, prvihPet = 0, poznatiPotvrdjeni = 0, kontroleSKandidatom = 0, kontroleIznadPraga = 0;
    let poznatiPoRedu = 0, kontrolePoRedu = 0;
    for (const i of [...poznati, ...kontrole]) {
      const t = radovi[i], od = Math.floor((t.length - 18) / 2);
      const upit = t.slice(od, od + 18).filter((_, j) => !skrati || j % 3 !== 2).map(x => x.lema);
      const kandidati = indeks.trazi(ustanova, upit, 5);
      const iznadPraga = kandidati.filter(k => new Set(k.mjesta.map(m => m.id)).size >= 8);
      const poRedu = kandidati.filter(k => osamPoRedu(upit, radovi[Number(k.dokument)].map(t => t.lema)));
      if (kontrole.includes(i)) {
        if (kandidati.length) kontroleSKandidatom++;
        if (poRedu.length) kontrolePoRedu++;
        if (iznadPraga.length) kontroleIznadPraga++;
      } else {
        const mjesto = kandidati.findIndex(k => k.dokument === String(i));
        if (mjesto === 0) prvi++;
        if (mjesto >= 0) prvihPet++;
        if (poRedu.some(k => k.dokument === String(i))) poznatiPoRedu++;
        if (iznadPraga.some(k => k.dokument === String(i))) poznatiPotvrdjeni++;
      }
    }
    return { prvi, prvihPet, poznatiPotvrdjeni, kontroleSKandidatom, kontroleIznadPraga, poznatiPoRedu, kontrolePoRedu };
  }
  console.log(JSON.stringify({ izvor: "Europe PMC", datumPrveObjave: datum, licenca: "CC BY", sazetaka: radovi.length,
    indeksirano: poznati.length, izvanIndeksa: kontrole.length,
    ukupnoTokena: radovi.reduce((n, r) => n + r.length, 0),
    izvornih18: izmjeri(false), preostalih12: izmjeri(true) }));
}
