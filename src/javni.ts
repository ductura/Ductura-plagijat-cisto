// Javni izvori za provjeru sličnosti, faza 2 prototipa. Izvan produkcije.
// Tri dijela, bez novih ovisnosti:
//  a) parser OAI-PMH XML odgovora (Dabar i repozitoriji, oai_dc metapodaci)
//  b) Crossref klijent s ubrizgavanim fetchom (u testovima lažni, bez mreže)
//  c) ograničena pretraga točnih fraza: najviše 20 upita po radu,
//     može se isključiti po fakultetu
// Samo javno dostupni izvori, bez zaobilaženja paywalla.

import { normalizeWords } from "./plagijat.ts";

export interface JavniIzvor {
  izvor: "oai" | "crossref";
  naslov: string;
  autori: string[];
  datum?: string; // ISO ili godina, kako je izvor dao
  godina?: number;
  identifikator: string; // OAI identifikator ili DOI
  poveznica?: string;
  sazetak?: string;
  opisi?: string[]; // svi dc:description, najdulji prvi
  vrsta?: string; // dc:type ili Crossref type
  vrste?: string[]; // svi dc:type
  prava?: string[]; // svi dc:rights, doslovno
  identifikatori?: string[]; // svi dc:identifier
  naslovi?: { tekst: string; jezik?: string }[]; // svi dc:title
  izvori?: string[]; // svi dc:source
  odnosi?: string[]; // svi dc:relation
  izdavaci?: string[]; // svi dc:publisher
  izdano?: string; // dc:date, bez zamjene danom promjene
  promijenjen?: string; // dan promjene iz zaglavlja
  izvornaBaza?: string; // OAI adresa repozitorija iz kojeg je Dabar preuzeo zapis
}

// ---------- zajedničko: XML entiteti ----------

const ENTITETI: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
};

export function dekodirajXml(tekst: string): string {
  return tekst.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (cijeli, tijelo: string) => {
    if (tijelo.startsWith("#x") || tijelo.startsWith("#X")) {
      const n = parseInt(tijelo.slice(2), 16);
      return Number.isNaN(n) ? cijeli : String.fromCodePoint(n);
    }
    if (tijelo.startsWith("#")) {
      const n = parseInt(tijelo.slice(1), 10);
      return Number.isNaN(n) ? cijeli : String.fromCodePoint(n);
    }
    return ENTITETI[tijelo] ?? cijeli;
  });
}

function ocistiTekst(sirovo: string): string {
  const cdata = sirovo.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  const tekst = cdata ? cdata[1] : dekodirajXml(sirovo.replace(/<[^>]+>/g, " "));
  return tekst.replace(/\s+/g, " ").trim();
}

// Svi sadržaji elemenata s danim lokalnim imenom, bez obzira na prefiks
// imenskog prostora (dc:title, title, oai_dc:title ...).
const elementi = (xml: string, lokalnoIme: string): string[] => elementiSJezikom(xml, lokalnoIme).map((e) => e.tekst);

function elementiSJezikom(xml: string, lokalnoIme: string): { tekst: string; jezik?: string }[] {
  const re = new RegExp(
    `<(?:[\\w.-]+:)?${lokalnoIme}(\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${lokalnoIme}\\s*>`,
    "g",
  );
  const out: { tekst: string; jezik?: string }[] = [];
  for (const m of xml.matchAll(re)) {
    const tekst = ocistiTekst(m[2]), jezik = /\sxml:lang\s*=\s*["']([^"']+)/.exec(m[1] ?? "")?.[1];
    if (tekst) out.push({ tekst, ...(jezik && { jezik }) });
  }
  return out;
}

function godinaIzDatuma(datum?: string): number | undefined {
  const m = datum?.match(/^(\d{4})/);
  return m ? Number(m[1]) : undefined;
}

// ---------- a) OAI-PMH parser ----------

export interface OaiOdgovor {
  zapisi: JavniIzvor[];
  obrisani?: string[]; // identifikatori povučenih zapisa
  resumptionToken?: string; // za sljedeću stranicu ListRecords odgovora
  greska?: { kod: string; poruka: string };
  ukupno?: number; // completeListSize
}

// Parsira ListRecords ili GetRecord odgovor s oai_dc metapodacima.
// Obrisani zapisi (status="deleted") se preskaču.
export function parseOaiPmh(xml: string): OaiOdgovor {
  const greska = xml.match(/<error\s+[^>]*code="([^"]*)"[^>]*>([\s\S]*?)<\/error>/);
  if (greska) {
    return { zapisi: [], greska: { kod: greska[1], poruka: ocistiTekst(greska[2]) } };
  }

  const zapisi: JavniIzvor[] = [];
  const obrisani: string[] = [];
  for (const zapis of xml.matchAll(/<record(?:\s[^>]*)?>([\s\S]*?)<\/record>/g)) {
    const tijelo = zapis[1];
    const zaglavlje = tijelo.match(/<header([^>]*)>([\s\S]*?)<\/header>/);
    if (zaglavlje && /status\s*=\s*"deleted"/.test(zaglavlje[1])) {
      obrisani.push(...elementi(zaglavlje[2], "identifier"));
      continue;
    }
    const identifikator = zaglavlje ? elementi(zaglavlje[2], "identifier")[0] ?? "" : "";
    const datestamp = zaglavlje ? elementi(zaglavlje[2], "datestamp")[0] : undefined;

    const meta = tijelo.match(/<metadata>([\s\S]*?)<\/metadata>/)?.[1] ?? tijelo;
    const naslov = elementi(meta, "title")[0] ?? "";
    if (!naslov && !identifikator) continue;

    const autori = [...new Set(elementi(meta, "creator"))];
    const datum = elementi(meta, "date")[0] ?? datestamp;
    // Sažetak je u Dabru dc:description; ako ih je više (hr/en), najdulji je sažetak.
    const opisi = elementi(meta, "description").sort((a, b) => b.length - a.length);
    // Poveznica: dc:identifier ili dc:relation koji je URL. Landing stranica
    // repozitorija ima prednost pred URN-om, koji vodi na isti zapis posredno.
    const urlovi = [...elementi(meta, "identifier"), ...elementi(meta, "relation")]
      .filter((v) => /^https?:\/\//i.test(v));
    const poveznica = urlovi.find((u) => !/urn\.nsk\.hr/i.test(u)) ?? urlovi[0];

    zapisi.push({
      izvor: "oai",
      naslov,
      autori,
      datum,
      godina: godinaIzDatuma(datum),
      identifikator,
      poveznica,
      sazetak: opisi[0],
      opisi,
      vrsta: elementi(meta, "type")[0],
      vrste: elementi(meta, "type"),
      prava: elementi(meta, "rights"),
      izdavaci: elementi(meta, "publisher"),
      identifikatori: elementi(meta, "identifier"),
      naslovi: elementiSJezikom(meta, "title"),
      izvori: elementi(meta, "source"),
      odnosi: elementi(meta, "relation"),
      izdano: elementi(meta, "date")[0],
      promijenjen: datestamp,
      izvornaBaza: elementi(tijelo, "baseURL").at(-1),
    });
  }

  const token = elementi(xml, "resumptionToken")[0];
  const ukupno = /<(?:[\w.-]+:)?resumptionToken[^>]*\scompleteListSize="(\d+)"/.exec(xml)?.[1];
  return { zapisi, resumptionToken: token || undefined, ...(ukupno && { ukupno: Number(ukupno) }), ...(obrisani.length > 0 && { obrisani }) };
}

// ---------- b) Crossref klijent ----------

export type FetchFn = (
  url: string,
  init?: { headers?: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export interface CrossrefUpit {
  naslov?: string;
  autor?: string;
  upit?: string; // slobodan bibliografski upit, ako nema naslova/autora
  rows?: number; // 1..100, zadano 5
}

export interface CrossrefOpcije {
  mailto?: string; // Crossref "polite pool": brži i stabilniji pristup
  baseUrl?: string; // zadano https://api.crossref.org
}

interface CrossrefStavka {
  DOI?: string;
  title?: string[];
  author?: { given?: string; family?: string; name?: string }[];
  published?: { "date-parts"?: number[][] };
  issued?: { "date-parts"?: number[][] };
  created?: { "date-parts"?: number[][] };
  URL?: string;
  abstract?: string;
  type?: string;
}

// Čisto parsiranje Crossref JSON odgovora, odvojeno od mreže radi testova.
export function parseCrossrefOdgovor(json: unknown): JavniIzvor[] {
  const items = (json as { message?: { items?: CrossrefStavka[] } })?.message?.items;
  if (!Array.isArray(items)) return [];
  return items.map((it) => {
    const dijelovi = (it.published ?? it.issued ?? it.created)?.["date-parts"]?.[0];
    const datum = dijelovi?.length
      ? dijelovi.map((d, i) => (i === 0 ? String(d) : String(d).padStart(2, "0"))).join("-")
      : undefined;
    const sazetak = it.abstract
      ? ocistiTekst(it.abstract).replace(/^abstract[:\s]*/i, "") || undefined
      : undefined;
    return {
      izvor: "crossref" as const,
      naslov: ocistiTekst(it.title?.[0] ?? ""),
      autori: (it.author ?? [])
        .map((a) => a.name ?? [a.given, a.family].filter(Boolean).join(" "))
        .filter(Boolean),
      datum,
      godina: dijelovi?.[0],
      identifikator: it.DOI ?? "",
      poveznica: it.URL ?? (it.DOI ? `https://doi.org/${it.DOI}` : undefined),
      sazetak,
      vrsta: it.type,
    };
  });
}

export class CrossrefKlijent {
  private fetchFn: FetchFn;
  private opcije: CrossrefOpcije;

  constructor(fetchFn: FetchFn, opcije: CrossrefOpcije = {}) {
    this.fetchFn = fetchFn;
    this.opcije = opcije;
  }

  async trazi(upit: CrossrefUpit): Promise<JavniIzvor[]> {
    if (!upit.naslov && !upit.autor && !upit.upit) {
      throw new Error("Crossref upit treba naslov, autora ili slobodan upit.");
    }
    const params = new URLSearchParams();
    if (upit.naslov) params.set("query.title", upit.naslov);
    if (upit.autor) params.set("query.author", upit.autor);
    if (!upit.naslov && !upit.autor && upit.upit) params.set("query.bibliographic", upit.upit);
    params.set("rows", String(Math.min(100, Math.max(1, upit.rows ?? 5))));
    params.set("select", "DOI,title,author,published,issued,created,URL,abstract,type");
    if (this.opcije.mailto) params.set("mailto", this.opcije.mailto);

    const base = (this.opcije.baseUrl ?? "https://api.crossref.org").replace(/\/$/, "");
    const odgovor = await this.fetchFn(`${base}/works?${params}`, {
      headers: {
        Accept: "application/json",
        ...(this.opcije.mailto
          ? { "User-Agent": `Ductura-prototip (mailto:${this.opcije.mailto})` }
          : {}),
      },
    });
    if (!odgovor.ok) throw new Error(`Crossref je vratio HTTP ${odgovor.status}.`);
    return parseCrossrefOdgovor(await odgovor.json());
  }
}

// ---------- c) ograničena pretraga točnih fraza ----------

export const MAX_UPITA_FRAZA = 20;

export interface OpcijeFraza {
  maxUpita?: number; // tvrdi strop je MAX_UPITA_FRAZA, i ako se traži više
  minRijeci?: number; // kraće rečenice su preopćenite za točnu frazu, zadano 8
  maxRijeciPoFrazi?: number; // dulje se režu na početak, zadano 25
  omoguceno?: boolean; // globalno isključenje, zadano true
  fakultet?: string; // fakultet čiji se rad provjerava
  iskljuceniFakulteti?: string[]; // fakulteti koji su isključili pretragu fraza
}

export interface UpitFraze {
  recenica: string;
  fraza: string;
  upit: string; // fraza u navodnicima, spremna za pretraživač
  brojRijeci: number;
}

export interface RezultatPretrage {
  naslov?: string;
  poveznica: string;
  sazetak?: string;
}

export type PretrazivacFraza = (upit: string) => Promise<RezultatPretrage[]>;

export interface IshodFraze extends UpitFraze {
  rezultati: RezultatPretrage[];
  greska?: string;
}

const KRATICE = [
  "npr", "itd", "tj", "dr", "prof", "mr", "doc", "str", "br", "god", "sv",
  "čl", "st", "tzv", "odn", "usp", "engl", "hrv", "lat", "sl", "tab", "ur",
  "izd", "vol", "pp", "al", "vid", "usp",
];

// Dijeljenje na rečenice uz zaštitu kratica (npr., dr., prof.), inicijala
// (J. K. Rowling) i decimalnih brojeva, da se rečenica ne reže usred misli.
export function podijeliRecenice(tekst: string): string[] {
  let t = tekst.replace(/\r\n/g, "\n");
  const zastita = "\u0001";
  for (const k of KRATICE) {
    t = t.replace(new RegExp(`\\b(${k})\\.`, "gi"), `$1${zastita}`);
  }
  t = t.replace(/(\d)\.(\d)/g, `$1${zastita}$2`);
  t = t.replace(/\b(\p{Lu})\./gu, `$1${zastita}`);

  const recenice: string[] = [];
  for (const odlomak of t.split(/\n{2,}/)) {
    const dijelovi = odlomak.split(/(?<=[.!?…])["”»)]?\s+(?=[\p{Lu}\d"„«(])/u);
    for (const d of dijelovi) {
      const cista = d.split(zastita).join(".").replace(/\s+/g, " ").trim();
      if (cista) recenice.push(cista);
    }
  }
  return recenice;
}

function pretragaIskljucena(opcije: OpcijeFraza): boolean {
  if (opcije.omoguceno === false) return true;
  if (opcije.fakultet && opcije.iskljuceniFakulteti?.length) {
    const f = opcije.fakultet.trim().toLowerCase();
    return opcije.iskljuceniFakulteti.some((x) => x.trim().toLowerCase() === f);
  }
  return false;
}

// Najdulje rečenice teksta kao upiti točne fraze. Vraća [] kad je pretraga
// isključena (globalno ili za taj fakultet). Nikad više od 20 upita.
export function pripremiUpiteZaFraze(tekst: string, opcije: OpcijeFraza = {}): UpitFraze[] {
  if (pretragaIskljucena(opcije)) return [];
  const limit = Math.min(MAX_UPITA_FRAZA, Math.max(0, opcije.maxUpita ?? MAX_UPITA_FRAZA));
  if (limit === 0) return [];
  const minRijeci = opcije.minRijeci ?? 8;
  const maxRijeci = opcije.maxRijeciPoFrazi ?? 25;

  const vidjene = new Set<string>();
  const kandidati: { recenica: string; brojRijeci: number }[] = [];
  for (const recenica of podijeliRecenice(tekst)) {
    const rijeci = normalizeWords(recenica);
    if (rijeci.length < minRijeci) continue;
    const kljuc = rijeci.join(" ");
    if (vidjene.has(kljuc)) continue;
    vidjene.add(kljuc);
    kandidati.push({ recenica, brojRijeci: rijeci.length });
  }
  kandidati.sort((a, b) => b.brojRijeci - a.brojRijeci);

  return kandidati.slice(0, limit).map(({ recenica, brojRijeci }) => {
    const fraza = recenica
      .split(/\s+/)
      .slice(0, maxRijeci)
      .join(" ")
      .replace(/["„“”]/g, "'")
      .replace(/[.!?…]+$/, "")
      .replace(/[,;:]+$/, "")
      .trim();
    return { recenica, fraza, upit: `"${fraza}"`, brojRijeci };
  });
}

// Izvršava pripremljene upite redom preko ubrizganog pretraživača (ugovoreni
// pristup javnom pretraživaču; u testovima lažni). Greška jednog upita ne
// ruši ostale. Kad je pretraga isključena, pretraživač se uopće ne zove.
export async function pretraziTocneFraze(
  tekst: string,
  pretrazivac: PretrazivacFraza,
  opcije: OpcijeFraza = {},
): Promise<IshodFraze[]> {
  const ishodi: IshodFraze[] = [];
  for (const upit of pripremiUpiteZaFraze(tekst, opcije)) {
    try {
      ishodi.push({ ...upit, rezultati: await pretrazivac(upit.upit) });
    } catch (e) {
      ishodi.push({
        ...upit,
        rezultati: [],
        greska: e instanceof Error ? e.message : String(e),
      });
    }
  }
  return ishodi;
}
