// Zajednicki citac Hrcka i Dabra (OAI-PMH). Katalog cita samo ovaj modul: isti
// zapis daje podatke za popis na posluzitelju i adresu teksta za otiske.
// Bez baze i bez vlastite mreze, pa ga radnik posluzitelja moze pokrenuti sa svojom.
import { parseOaiPmh, type JavniIzvor as OaiZapis } from "../javni.ts";

export const KATALOZI = { hrcak: "https://hrcak.srce.hr/oai/", dabar: "https://dabar.srce.hr/oai/" } as const;
export type Katalog = keyof typeof KATALOZI;
export interface Mreza { dohvati: (url: string) => Promise<Uint8Array> }
export interface StranicaKataloga {
  zapisi: OaiZapis[];
  obrisani: string[];
  /** Koliko zapisa katalog najavljuje za cijeli prolaz. */
  ukupno?: number;
  /** Oznaka za nastavak nakon prekida; nema je na zadnjoj stranici. */
  nastavak?: string;
}
export class KatalogGreska extends Error {}

/** Stranica po stranica. Prolaz je potpun samo ako zadnja stranica nema `nastavak`. */
export async function* citajKatalog(katalog: Katalog, mreza: Mreza, o: { od?: string; nastavak?: string; najviseStranica?: number } = {}): AsyncGenerator<StranicaKataloga> {
  if (o.od !== undefined && !/^\d{4}-\d\d-\d\d$/.test(o.od)) throw new Error("datum mora biti GGGG-MM-DD");
  let nastavak = o.nastavak;
  for (let str = 0; str < (o.najviseStranica ?? Infinity); str++) {
    const upit = nastavak ? `resumptionToken=${encodeURIComponent(nastavak)}` : `metadataPrefix=oai_dc${o.od ? `&from=${o.od}` : ""}`;
    const xml = new TextDecoder().decode(await mreza.dohvati(`${KATALOZI[katalog]}?verb=ListRecords&${upit}`));
    // HTML stranica ili prekinut odgovor nije prazan popis.
    if (!/<(?:\w+:)?OAI-PMH[\s>]/.test(xml) || !/<\/(?:\w+:)?OAI-PMH>\s*$/.test(xml)) throw new KatalogGreska("neispravan-odgovor");
    const r = parseOaiPmh(xml);
    if (r.greska?.kod === "noRecordsMatch") return;
    if (r.greska) throw new KatalogGreska(r.greska.kod);
    if (r.zapisi.length === 0 && !r.obrisani) throw new KatalogGreska("neispravan-odgovor");
    if (r.resumptionToken && r.resumptionToken === nastavak) throw new KatalogGreska("ponovljen-nastavak");
    nastavak = r.resumptionToken;
    yield { zapisi: r.zapisi, obrisani: r.obrisani ?? [], ukupno: r.ukupno, nastavak };
    if (!nastavak) return;
  }
}

/** Zapis popisa na posluzitelju (`catalogue.record`). Izostavljeno polje znaci da podatka nema. */
export interface ZapisKataloga {
  catalogue: Katalog; record_id: string; kind: VrstaZapisa;
  titles: { text: string; language?: string }[]; authors: string[]; changed_on: string; year?: number; doi?: string;
  licence?: string; licence_version?: string; access?: "open" | "restricted" | "embargoed" | "closed";
  journal?: string; issn?: string; volume?: string; issue?: string;
  publisher?: string; urn?: string;
}
// Prvo pravilo koje odgovara vrijedi. Hrvatski naziv je uzi od engleskog: zavrsni
// specijalisticki rad u Dabru nosi i "Master's thesis".
const VRSTE = [
  ["specialist_thesis", /specijalisti[čc]ki/i], ["doctoral_thesis", /doktorski|doctoral|dissertation|doctoralThesis/i],
  ["master_thesis", /diplomski|graduate thesis$|master'?s? ?thesis/i], ["bachelor_thesis", /završni|undergraduate|bachelorThesis/i],
  ["book_chapter", /book-?(?:chapter|part)|poglavlje/i], ["conference_paper", /conference/i],
  ["article", /(?:^|\/)(?:article|review)$/i], ["book", /(?:^|\/)book$/i],
] as const;
export type VrstaZapisa = (typeof VRSTE)[number][0] | "other";
function vrstaZapisa(vrste: readonly string[]): VrstaZapisa {
  const v = vrste.map((x) => x.trim());
  if (v.some((x) => /^undergraduate/i.test(x)) && !v.some((x) => /specijalisti/i.test(x))) return "bachelor_thesis";
  return VRSTE.find(([, r]) => v.some((x) => r.test(x)))?.[0] ?? "other";
}

const NEVIDLJIVO = /[\u00AD\u034F\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB\u{E0000}-\u{E007F}]/gu;
const redak = (t: string): string => [...t.replace(NEVIDLJIVO, "").replace(/[\u0000-\u001F\u007F-\u009F\s]+/g, " ").trim()].slice(0, 1000).join("").trim();

function jezik(j?: string): string | undefined {
  try { return /^[a-z]{2,3}$/i.test(j ?? "") ? Intl.getCanonicalLocales(j)[0] : undefined; } catch { return undefined; }
}

/** Podaci za popis na posluzitelju; null kad zapis nema ispravnu oznaku, naslov ili dan promjene. */
export function zapisKataloga(z: OaiZapis): ZapisKataloga | null {
  const o = /^oai:(hrcak|dabar)\.srce\.hr:([a-z0-9_]{1,64})$/.exec(z.identifikator);
  if (!o || !(o[1] === "hrcak" ? /^[1-9]\d{0,9}$/ : /^[a-z0-9]+_\d+$/).test(o[2])) return null;
  const catalogue = o[1] as Katalog, kind = vrstaZapisa(z.vrste ?? []), prava = (z.prava ?? []).join("\n");
  const dan = /^\d{4}-\d\d-\d\d/.exec(z.promijenjen ?? "")?.[0];
  const poJeziku = new Map<string, ZapisKataloga["titles"][number]>();
  for (const n of z.naslovi ?? []) {
    const text = redak(n.tekst), language = jezik(n.jezik);
    if (text && !poJeziku.has(language ?? "")) poJeziku.set(language ?? "", { text, ...(language && { language }) });
  }
  if (!dan || poJeziku.size === 0) return null;
  const izvori = (z.izvori ?? []).map(redak);
  const iza = (r: RegExp) => izvori.map((x) => r.exec(x)?.[1]).find(Boolean);
  const issn = (vrsta: string) => iza(new RegExp(`^ISSN (\\d{4}-\\d{3}[\\dX]) \\(${vrsta}\\)$`));
  const doi = [...(z.odnosi ?? []), ...(z.identifikatori ?? [])].map((x) => /(?:altIdentifier\/doi\/|^https?:\/\/(?:dx\.)?doi\.org\/)(10\.\d{4,9}\/\S+)$/.exec(redak(x))?.[1]).find((x) => x && x.length <= 512);
  const licence = licencaZapisa(prava);
  const pristup = /info:eu-repo\/semantics\/(open|restricted|embargoed|closed)Access/.exec(prava)?.[1];
  const casopis = catalogue === "hrcak" || kind === "article" ? {
    journal: izvori.find((x) => x && !/^(?:ISSN|ISSN-L|CODEN|Volume|Issue)(?: |$)/.test(x)),
    issn: issn("Online") ?? issn("Print") ?? iza(/^ISSN-L (\d{4}-\d{3}[\dX])$/),
    volume: iza(/^Volume (.+)$/), issue: iza(/^Issue (.+)$/),
  } : {};
  const podaci = {
    ...casopis, ...licence, access: pristup, doi, year: Number(/^[1-9]\d{3}/.exec(z.izdano ?? "")?.[0]) || undefined,
    ...(catalogue === "dabar" && {
      publisher: (z.izdavaci ?? []).map(redak).find(Boolean),
      urn: (z.identifikatori ?? []).map((x) => /(urn:nbn:hr:\d+:\d+)$/.exec(x.trim())?.[1]).find(Boolean),
    }),
  };
  return {
    catalogue, record_id: o[2], kind, titles: [...poJeziku.values()].slice(0, 10), authors: z.autori.map(redak).filter(Boolean).slice(0, 50), changed_on: dan,
    ...Object.fromEntries(Object.entries(podaci).filter(([, v]) => v !== undefined)),
  };
}

/** Licenca samo ako je izricita i jedna. Popis je biljezi; o usporedbi odlucuje `dozvolaIzvora`. */
function licencaZapisa(prava: string): { licence: string; licence_version?: string } | null {
  const sve = new Map([...prava.matchAll(/creativecommons\.org\/(licenses|publicdomain)\/(by(?:-nc)?(?:-sa|-nd)?|zero|mark)(?:\/(\d\.\d))?(?![\w-])/gi)]
    .map((m) => [`${m[2]} ${m[3]}`.toLowerCase(), m]));
  if (/rightsstatements\.org\/vocab\/InC\//i.test(prava)) return sve.size === 0 ? { licence: "in_copyright" } : null;
  if (sve.size !== 1) return null;
  const [m] = sve.values(), v = m[2].toLowerCase();
  return { licence: v === "zero" ? "cc0" : v === "mark" ? "public_domain" : `cc_${v.replace(/-/g, "_")}`, ...(m[3] && v !== "mark" && { licence_version: m[3] }) };
}
