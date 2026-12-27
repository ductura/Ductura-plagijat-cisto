// Strani radovi iz literature i oznaka povucenog rada, iz besplatnog Crossrefa.
// Salju se samo DOI ili naslov, prezime prvog autora i godina iz stavke literature, nikad tekst rada.
// Nepronadjen izvor NIJE dokaz da izvor ne postoji: Crossref nema sve knjige, zbornike ni web stranice.
import { kljuc, mogucNaslov, pronadji, type NadenRad, type ProvjeraLiterature, type RadPopisa, stavkeLiterature } from "./popis-radova.ts";

export interface Povlacenje { vrsta: "povucen" | "djelomicno" | "upozorenje"; datum?: string; /** Obavijest izdavaca. */ url?: string }
interface Zapis { DOI?: string; title?: string[]; author?: { family?: string; given?: string; name?: string }[]; issued?: { "date-parts"?: (number | null)[][] }; "updated-by"?: { type?: string; DOI?: string; updated?: { "date-time"?: string } }[] }
export interface Kandidat extends RadPopisa { povlacenje?: Povlacenje }

const ADRESA = "https://api.crossref.org/works", NAJVISE_STAVKI = 150, POLJA = "title,author,issued,DOI,updated-by";
/** Crossref dopusta jednu pretragu i pet dohvata po DOI-ju u sekundi. */
const PAUZA_PRETRAGE = 1100, PAUZA_DOI = 250;
const VRSTE: Record<string, Povlacenje["vrsta"]> = { retraction: "povucen", withdrawal: "povucen", removal: "povucen", partial_retraction: "djelomicno", expression_of_concern: "upozorenje" };
const TEZINA = { povucen: 0, djelomicno: 1, upozorenje: 2 };

export const doiStavke = (s: string): string | undefined => {
  const d = /\b10\.\d{4,9}\/[^\s"<>]+/.exec(s)?.[0].replace(/[.,;:]+$/, "");
  return d?.endsWith(")") && !d.includes("(") ? d.replace(/\)+[.,;:]*$/, "") : d;
};
const doiUrl = (d: string) => `https://doi.org/${encodeURI(d)}`;

/** Cita se samo "updated-by" (zapis rada), nikad "update-to" (zapis same obavijesti). Ispravci se preskacu. */
function povlacenje(z: Zapis): Povlacenje | undefined {
  return (z["updated-by"] ?? []).flatMap((u): Povlacenje[] => {
    const vrsta = VRSTE[u.type ?? ""], datum = u.updated?.["date-time"]?.slice(0, 10);
    return vrsta ? [{ vrsta, ...(datum && { datum }), ...(u.DOI && { url: doiUrl(u.DOI) }) }] : [];
  }).sort((a, b) => TEZINA[a.vrsta] - TEZINA[b.vrsta])[0];
}

function kandidat(z: Zapis): Kandidat[] {
  const naslov = z.title?.[0]?.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/^\s*(?:retracted|withdrawn)(?: article)?\s*:\s*/i, "").replace(/\s+/g, " ").trim(), godina = z.issued?.["date-parts"]?.[0]?.[0], p = povlacenje(z);
  if (!naslov || !z.DOI) return [];
  return [{ naslov, autori: (z.author ?? []).map((a) => a.family ? [a.family, a.given].filter(Boolean).join(", ") : a.name ?? "").filter(Boolean).join("; "), ...(godina && { godina }), url: doiUrl(z.DOI), ...(p && { povlacenje: p }) }];
}

/** Kratak naslov usred duljeg drugi je rad: "The rise of competitive authoritarianism" nije "Competitive Authoritarianism". */
export function mogucRad(stavka: string, k: RadPopisa): boolean {
  const naslov = kljuc(k.naslov);
  return naslov.length >= 60 || !kljuc(stavka).includes(naslov) || mogucNaslov(stavka).some((n) => kljuc(n).startsWith(naslov));
}

type Dohvati = (url: string, init: RequestInit) => Promise<Response>;
class Odbijeno extends Error {}

/** Jedan primjerak po servisu: upiti svih radova idu jedan po jedan. */
export class Crossref {
  #dohvati: Dohvati; #cekaj: (ms: number) => Promise<unknown>; #red: Promise<unknown> = Promise.resolve();
  constructor(dohvati: Dohvati = fetch, cekaj = (ms: number): Promise<unknown> => new Promise((r) => setTimeout(r, ms))) { this.#dohvati = dohvati; this.#cekaj = cekaj; }

  async #pitaj(put: string, pauza: number): Promise<Zapis[]> {
    const moj = this.#red.then(async () => {
      try {
        const zovi = () => this.#dohvati(ADRESA + put, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(25_000) });
        let o = await zovi();
        // Jedan ponovni pokusaj, tek nakon trazenog cekanja.
        if (o.status === 429) { await this.#cekaj(Math.min(60, Number(o.headers.get("retry-after")) || 10) * 1000); o = await zovi(); }
        if (o.status === 404) return [];
        if (o.status === 429 || o.status === 403) throw new Odbijeno(`Crossref: ${o.status}`);
        if (!o.ok) throw new Error(`Crossref: ${o.status}`);
        const m = (await o.json() as { message: Zapis & { items?: Zapis[] } }).message;
        return m.items ?? [m];
      } finally { await this.#cekaj(pauza); }
    });
    this.#red = moj.catch(() => {});
    return moj;
  }

  async trazi(stavka: string): Promise<Kandidat[]> {
    const doi = doiStavke(stavka);
    if (doi) {
      const nadeno = (await this.#pitaj(`/${encodeURIComponent(doi)}`, PAUZA_DOI)).flatMap(kandidat).filter((k) => mogucRad(stavka, k));
      // Krivo prepisan DOI vodi na drugi rad, pa i njega potvrdjuju naslov i autor.
      if (pronadji(stavka, nadeno)) return nadeno;
    }
    const naslov = mogucNaslov(stavka)[0];
    if (!naslov) return [];
    const prezime = /\p{Lu}[\p{L}’'-]{2,}/u.exec(stavka)?.[0], godina = /\b(?:1[89]|20)\d{2}/.exec(stavka)?.[0];
    const upit = new URLSearchParams({ "query.bibliographic": [naslov, godina].filter(Boolean).join(" "), ...(prezime && { "query.author": prezime }), rows: "5", select: POLJA });
    return (await this.#pitaj(`?${upit}`, PAUZA_PRETRAGE)).flatMap(kandidat).filter((k) => mogucRad(stavka, k));
  }
}

/** Oznaka povlacenja je teska tvrdnja: trazi cijeli naslov u stavci, godinu i samo jedan takav zapis (iz navedene godine, ako ga ima). */
function sigurnoPovlacenje(stavka: string, r: Omit<NadenRad, "pocetak" | "kraj">, kandidati: readonly Kandidat[]): Povlacenje | undefined {
  const p = kandidati.find((k) => k.url === r.url)?.povlacenje, doi = doiStavke(stavka);
  if (!p || r.godina === undefined || r.drugaGodina || !kljuc(stavka).includes(kljuc(r.naslov))) return undefined;
  if (doi && doiUrl(doi).toLowerCase() === r.url.toLowerCase()) return p;
  const isti = kandidati.filter((k) => kljuc(k.naslov) === kljuc(r.naslov)), izGodine = isti.filter((k) => new RegExp(`\\b${k.godina}(?:\\b|[a-z]\\b)`).test(stavka));
  return (izGodine.length > 0 ? izGodine : isti).length === 1 ? p : undefined;
}

/**
 * Domacem rezultatu dodaje radove iz Crossrefa. Domaci nalaz ostaje; Crossref ga pita samo ako stavka ima DOI,
 * zbog oznake povlacenja. Kad Crossref odbije ili prestane odgovarati, vraca se ono sto je nadjeno, uz "nepotpuno".
 */
export async function dopuniCrossrefom(tekst: string, prvi: ProvjeraLiterature | null, crossref: Crossref): Promise<ProvjeraLiterature> {
  const stavke = stavkeLiterature(tekst), nadeno = new Map((prvi?.nadeno ?? []).map((n) => [n.pocetak, n]));
  const red = stavke.slice(0, NAJVISE_STAVKI), ponovno = new Set<number>();
  let potpuno = stavke.length <= NAJVISE_STAVKI, kvarova = 0;
  // Stavka na koju Crossref nije odgovorio ide jos jednom na kraj reda.
  for (const [pocetak, kraj] of red) {
    const stavka = tekst.slice(pocetak, kraj), domaci = nadeno.get(pocetak);
    if (domaci && !doiStavke(stavka)) continue;
    try {
      const k = await crossref.trazi(stavka), r = pronadji(stavka, k);
      kvarova = 0;
      if (!r) continue;
      const p = sigurnoPovlacenje(stavka, r, k);
      nadeno.set(pocetak, { ...(domaci ?? { pocetak, kraj, ...r }), ...(p && { povlacenje: p }) });
    } catch (g) {
      if (g instanceof Odbijeno || ++kvarova === 3) { potpuno = false; break; }
      if (ponovno.has(pocetak)) potpuno = false;
      else { ponovno.add(pocetak); red.push([pocetak, kraj]); }
    }
  }
  return { stavki: stavke.length, nadeno: [...nadeno.values()].sort((a, b) => a.pocetak - b.pocetak), strani: potpuno ? "gotovo" : "nepotpuno" };
}
