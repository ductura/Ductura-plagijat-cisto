// Otvoreni hrvatski radovi izvan Hrcka: popisi iz Europe PMC-a i OpenAlexa, tekst iz Europe PMC-a, od izdavaca i iz arhiva
// koji programe pustaju. Datoteke u repozitorijima Dabra ne diraju se ni ovdje (docs/27); rad iz Dabra uzima se samo ako je otvoren i drugdje.
import { DatabaseSync, type StatementSync } from "node:sqlite";
import type { RadPopisa } from "../popis-radova.ts";
import { HostOdbio, nedostupna, type PristojnaMreza } from "../uvoz/mreza.ts";
import { Citac, javnaAdresa } from "./citac.ts";
import { tekstIzHtmla } from "./html.ts";
import type { Spremnik } from "./katalozi.ts";

const POLJA = "id,doi,title,publication_year,ids,authorships,locations,abstract_inverted_index", NAJMANJE_RIJECI = 30, PONOVNO_MS = 30 * 86_400_000;
const EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest", epmcTekst = (pmc: string) => `${EPMC}/${pmc}/fullTextXML`;

interface Mjesto { is_oa?: boolean; pdf_url?: string | null; landing_page_url?: string | null; license?: string | null }
export interface Djelo { id: string; doi?: string | null; title?: string | null; publication_year?: number | null; ids?: { pmcid?: string }; authorships?: { author?: { display_name?: string } }[]; locations?: Mjesto[] | null; abstract_inverted_index?: Record<string, number[]> | null; sazetak?: string }

const naHrcku = (u: string): boolean => /^https?:\/\/(?:www\.)?hrcak\.srce\.hr\//i.test(u);
/** Repozitoriji Dabra imaju razlicite hostove, ali isti oblik adrese datoteke. */
export const izDabra = (u: string): boolean => /^https?:\/\/(?:dabar\.srce\.hr|urn\.nsk\.hr|zir\.nsk\.hr|dr\.nsk\.hr|repozitorij\.[^/]+|repository\.[^/]+\.hr)\//i.test(u) || /^https?:\/\/[^/]+\.hr\/(?:[a-z]{2}\/)?(?:islandora\/)?object\//i.test(u);
/** Datoteka u repozitoriju Dabra trazi potvrdu covjeka (docs/27), pa se ne preuzima ni kad je tudja trazilica navede. */
export const datotekaDabra = (u: string): boolean => izDabra(u) && /\/(?:datastream|download|preview)(?:[/?]|$)|\.pdf(?:[?#]|$)/i.test(u);
const LICENCE: Record<string, string> = { "cc-by": "CC BY", "cc-by-sa": "CC BY-SA", "public-domain": "Javno dobro", cc0: "CC0" };

export function sazetak(r: Djelo["abstract_inverted_index"]): string {
  const t: string[] = [];
  for (const [rijec, mjesta] of Object.entries(r ?? {})) for (const m of mjesta) if (Number.isInteger(m) && m >= 0 && m < 20_000) t[m] = rijec;
  return t.filter(Boolean).join(" ");
}
/** Adresa teksta: Europe PMC je sucelje za programe, pa ide prije izdavaca; doi.org samo kad nema izravne. */
export function adresaTeksta(d: Djelo): { url: string; licenca?: string } | undefined {
  const mjesta = (d.locations ?? []).filter((m) => m.is_oa && m.pdf_url && !izDabra(m.pdf_url)).map((m) => ({ url: m.pdf_url!.replace(/^http:/, "https:"), licenca: LICENCE[m.license ?? ""] })).filter((m) => javnaAdresa(m.url));
  const pmc = /PMC\d+/i.exec([d.ids?.pmcid, ...(d.locations ?? []).flatMap((m) => [m.pdf_url, m.landing_page_url])].find((x) => x && /PMC\d+|\/pmc\/articles\/\d+/i.test(x))?.replace(/\/pmc\/articles\/(\d)/i, "/PMC$1") ?? "")?.[0].toUpperCase();
  if (pmc) return { url: epmcTekst(pmc), licenca: mjesta.find((m) => m.licenca)?.licenca };
  const izravna = mjesta.filter((m) => !/^https:\/\/(?:pmc|www)\.ncbi\./.test(m.url));
  return izravna.find((m) => !m.url.startsWith("https://doi.org/")) ?? izravna[0];
}

interface Popis { ime: string; host: string; prvi: string; adresa: (nastavak: string) => string; procitaj: (o: unknown, nastavak: string) => { djela: Djelo[]; dalje: string | null } | undefined }

interface EpmcRad { id: string; source: string; doi?: string; pmcid?: string; title?: string; pubYear?: string; authorList?: { author?: { fullName?: string }[] }; abstractText?: string; isOpenAccess?: string; inEPMC?: string; license?: string }
/** Popis je otvoren i bez kljuca, a tekst se uzima samo kad ga Europe PMC vodi kao otvoren. */
const europePmc: Popis = {
  ime: "epmc", host: "www.ebi.ac.uk", prvi: "*",
  adresa: (n) => `${EPMC}/search?${new URLSearchParams({ query: "AFF:Croatia sort_date:y", format: "json", resultType: "core", pageSize: "200", cursorMark: n })}`,
  procitaj: (o, n) => {
    const { resultList, nextCursorMark: dalje } = o as { resultList?: { result?: EpmcRad[] }; nextCursorMark?: string };
    if (!Array.isArray(resultList?.result)) return undefined;
    const djela = resultList.result.map((r): Djelo => ({
      id: `epmc:${r.source}:${r.id}`, doi: r.doi && `https://doi.org/${r.doi}`, title: r.title && tekstIzHtmla(r.title).replace(/\.$/, ""), publication_year: Number(r.pubYear) || null,
      authorships: r.authorList?.author?.map((a) => ({ author: { display_name: a.fullName } })), sazetak: tekstIzHtmla(r.abstractText ?? ""),
      locations: [{ is_oa: r.isOpenAccess === "Y", landing_page_url: `https://europepmc.org/article/${r.source}/${r.id}` },
        ...(r.pmcid && r.isOpenAccess === "Y" && r.inEPMC === "Y" ? [{ is_oa: true, pdf_url: epmcTekst(r.pmcid), license: r.license?.replaceAll(" ", "-") }] : [])],
    }));
    return { djela, dalje: djela.length && dalje && dalje !== n ? dalje : null };
  },
};
/** Bez kljuca OpenAlex daje prvih 10.000 radova po upitu, najnovije prve; besplatan kljuc osobe daje sve. */
const openAlex = (ime: string, filter: string, kljuc?: string): Popis => ({
  ime: kljuc ? `${ime}-sve` : ime, host: "api.openalex.org", prvi: kljuc ? "*" : "1",
  adresa: (n) => `https://api.openalex.org/works?${new URLSearchParams({ filter, select: POLJA, "per-page": "200", sort: "publication_date:desc", ...(kljuc ? { cursor: n, api_key: kljuc } : { page: n }) })}`,
  procitaj: (o, n) => {
    const { results: djela, meta } = o as { results?: Djelo[]; meta?: { next_cursor?: string | null } };
    if (!Array.isArray(djela)) return undefined;
    return { djela, dalje: !djela.length ? null : kljuc ? meta?.next_cursor ?? null : Number(n) < 50 ? String(Number(n) + 1) : null };
  },
});
export const popisi = (kljuc?: string): Popis[] => [europePmc, openAlex("jezik", "language:hr,is_oa:true", kljuc), openAlex("ustanove", "authorships.institutions.country_code:hr,is_oa:true", kljuc)];

export class RedOtvorenih {
  #b: DatabaseSync;
  #u: Record<"stanje" | "spremi" | "rad" | "datoteka" | "iduca" | "gotova" | "odbio" | "imaHost", StatementSync>;
  constructor(put = ":memory:") {
    const b = this.#b = new DatabaseSync(put);
    b.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS otvoreni_popis (ime TEXT PRIMARY KEY, nastavak TEXT, gotov INTEGER) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS otvoreni_rad (oznaka TEXT PRIMARY KEY) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS otvoreni_host (host TEXT PRIMARY KEY, razlog TEXT) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS otvoreni_tekst (id INTEGER PRIMARY KEY, host TEXT NOT NULL, url TEXT NOT NULL UNIQUE, naslov TEXT, licenca TEXT, ishod TEXT) STRICT;
      CREATE INDEX IF NOT EXISTS otvoreni_ceka ON otvoreni_tekst (host, id) WHERE ishod IS NULL;`);
    this.#u = {
      stanje: b.prepare("SELECT nastavak, gotov FROM otvoreni_popis WHERE ime = ?"),
      spremi: b.prepare("INSERT INTO otvoreni_popis VALUES (?, ?, ?) ON CONFLICT (ime) DO UPDATE SET nastavak = excluded.nastavak, gotov = excluded.gotov"),
      rad: b.prepare("INSERT OR IGNORE INTO otvoreni_rad VALUES (?)"),
      datoteka: b.prepare("INSERT OR IGNORE INTO otvoreni_tekst (host, url, naslov, licenca) VALUES (?, ?, ?, ?)"),
      iduca: b.prepare("SELECT id, url, naslov, licenca FROM otvoreni_tekst WHERE host = ? AND ishod IS NULL ORDER BY id LIMIT 1"),
      gotova: b.prepare("UPDATE otvoreni_tekst SET ishod = ? WHERE id = ?"),
      odbio: b.prepare("INSERT INTO otvoreni_host VALUES (?, ?) ON CONFLICT (host) DO UPDATE SET razlog = excluded.razlog"),
      imaHost: b.prepare("SELECT host FROM otvoreni_tekst WHERE ishod IS NULL AND host NOT IN (SELECT host FROM otvoreni_host) GROUP BY host ORDER BY count(*) DESC"),
    };
  }
  stanje(ime: string): { nastavak: string | null; gotov: number | null } { return (this.#u.stanje.get(ime) as { nastavak: string | null; gotov: number | null } | undefined) ?? { nastavak: null, gotov: null }; }
  spremi(ime: string, nastavak: string | null, gotov: number | null): void { this.#u.spremi.run(ime, nastavak, gotov); }
  /** Laz kad je rad vec vidjen; popisi se preklapaju. */
  novi(oznaka: string): boolean { return this.#u.rad.run(oznaka).changes > 0; }
  datoteka(url: string, naslov: string, licenca?: string): void { this.#u.datoteka.run(new URL(url).host, url, naslov.slice(0, 200), licenca ?? null); }
  iduca(host: string): { id: number; url: string; naslov: string | null; licenca: string | null } | undefined { return this.#u.iduca.get(host) as { id: number; url: string; naslov: string | null; licenca: string | null } | undefined; }
  gotova(id: number, ishod: "spremljeno" | "greska"): void { this.#u.gotova.run(ishod, id); }
  odbio(host: string, razlog: string): void { this.#u.odbio.run(host, razlog.slice(0, 200)); }
  hostovi(): string[] { return (this.#u.imaHost.all() as { host: string }[]).map((x) => x.host); }
  skupa(radi: () => void): void { this.#b.exec("BEGIN"); try { radi(); this.#b.exec("COMMIT"); } catch (g) { this.#b.exec("ROLLBACK"); throw g; } }
  brojke(): { radova: number; tekstova: number; ceka: number; odbijeno: number } {
    const n = (q: string) => (this.#b.prepare(q).get() as { n: number }).n, ceka = "SELECT count(*) AS n FROM otvoreni_tekst WHERE ishod IS NULL AND host";
    return { radova: n("SELECT count(*) AS n FROM otvoreni_rad"), tekstova: n("SELECT count(*) AS n FROM otvoreni_tekst WHERE ishod = 'spremljeno'"), ceka: n(`${ceka} NOT IN (SELECT host FROM otvoreni_host)`), odbijeno: n(`${ceka} IN (SELECT host FROM otvoreni_host)`) };
  }
  razlozi(): { host: string; razlog: string }[] { return this.#b.prepare("SELECT host, razlog FROM otvoreni_host ORDER BY host").all() as { host: string; razlog: string }[]; }
  zatvori(): void { this.#b.close(); }
}

export interface OpcijeOtvorenih {
  red: RedOtvorenih; spremnik: Spremnik; mreza: (host: string) => Pick<PristojnaMreza, "dohvati">; stani: () => boolean;
  popis?: { dodaj(radovi: Iterable<RadPopisa>): void }; /** Besplatan kljuc za OpenAlex, ako ga osoba ima. */ kljuc?: string; usporedno?: number; sada?: () => number; cekaj?: (ms: number) => Promise<void>;
}

export async function skupiOtvorene({ red, spremnik, mreza, stani, popis, kljuc, usporedno = 12, sada = Date.now, cekaj = (ms) => new Promise((r) => setTimeout(r, ms)) }: OpcijeOtvorenih): Promise<void> {
  let popisGotov = false;
  const obradi = (d: Djelo): RadPopisa[] => {
    const adrese = (d.locations ?? []).flatMap((m) => [m.pdf_url, m.landing_page_url]).filter((x): x is string => !!x);
    if (!d.title || !red.novi(d.doi?.toLowerCase() ?? d.id)) return [];
    // Hrcak i Dabar imaju vlastite kataloge, a clanke s Hrcka cijele uzima drugi dio skupljaca.
    if (adrese.some(naHrcku)) return [];
    const t = adresaTeksta(d), url = d.doi ?? adrese.find((a) => a.startsWith("https://")) ?? d.id;
    if (t) red.datoteka(t.url, d.title, t.licenca);
    if (adrese.some(izDabra)) return [];
    const s = `${d.title}\n${d.sazetak ?? sazetak(d.abstract_inverted_index)}`;
    if (s.split(/\s+/).length >= NAJMANJE_RIJECI) spremnik.zapamti(url, s, d.title);
    return [{ naslov: d.title, autori: (d.authorships ?? []).map((a) => a.author?.display_name ?? "").filter(Boolean).join("; "), godina: d.publication_year ?? undefined, url }];
  };
  /** Odbijen popis ne zadrzava ostale. Host se nakon sat vremena smije pitati ponovno. */
  async function citajPopise(): Promise<void> {
    while (!await prodjiPopise()) for (let m = 0; m < 61 && !stani(); m++) await cekaj(60_000);
  }
  async function prodjiPopise(): Promise<boolean> {
    let svi = true;
    for (const p of popisi(kljuc)) {
      const s = red.stanje(p.ime);
      if (s.gotov !== null && sada() - s.gotov < PONOVNO_MS) continue;
      for (let nastavak: string | null = s.nastavak ?? p.prvi; nastavak && !stani();) {
        const b = await mreza(p.host).dohvati(p.adresa(nastavak)).catch((g) => { if (g instanceof HostOdbio || nedostupna(g)) { console.error(`${p.host}: ${g.message}`); return undefined; } throw g; });
        if (!b) { svi = false; break; }
        const o = p.procitaj(JSON.parse(new TextDecoder().decode(b)), nastavak);
        if (!o) throw new Error(`${p.host}: neocekivan odgovor`);
        const { djela, dalje } = o;
        let radovi: RadPopisa[] = [];
        red.skupa(() => { radovi = djela.flatMap(obradi); red.spremi(p.ime, dalje, dalje ? null : sada()); });
        popis?.dodaj(radovi);
        nastavak = dalje;
      }
    }
    return svi || stani();
  }
  const citac = new Citac(mreza), zauzeti = new Set<string>(), pusteni = new Set<string>();
  async function tekst(url: string): Promise<string> {
    if (url.startsWith("https://www.ebi.ac.uk/")) {
      const xml = new TextDecoder().decode(await citac.bajtovi(url)), tijelo = /<body\b[\s\S]*<\/body>/i.exec(xml)?.[0];
      if (!tijelo) throw new Error("nema teksta");
      return tekstIzHtmla(tijelo.replace(/<ref-list\b[\s\S]*?<\/ref-list>/gi, " "));
    }
    const t = await citac.tekst(url);
    // Umjesto datoteke zna doci stranica s kolacicima ili prijavom.
    if (!citac.pdf.has(url)) throw new Error("nije PDF");
    return t;
  }
  async function radi(host: string): Promise<void> {
    for (let kvarova = 0, odbijanja = 0; !stani();) {
      const d = red.iduca(host);
      if (!d) return;
      try {
        const t = await tekst(d.url);
        if (t.split(/\s+/).length >= NAJMANJE_RIJECI) spremnik.zapamti(d.url, t, d.naslov ?? undefined, d.licenca ?? undefined);
        red.gotova(d.id, "spremljeno");
        kvarova = odbijanja = 0;
      } catch (g) {
        // Odbijanje vrijedi za cijeli host, a tri zaredom i kad datoteke drze na drugom; doi.org vodi svakamo, pa se otpisuje samo rad.
        if (g instanceof HostOdbio && !nedostupna(g)) {
          if (g.message.startsWith(host) || (host !== "doi.org" && ++odbijanja >= 3)) { red.odbio(host, g.message); return; }
        } else odbijanja = 0;
        if (nedostupna(g) && !/ (?:404|410)$/.test((g as Error).message)) { if (++kvarova >= 3) { pusteni.add(host); return; } continue; }
        red.gotova(d.id, "greska");
      } finally { citac.pusti(d.url); citac.naslovi.delete(d.url); }
    }
  }
  async function radnik(): Promise<void> {
    while (!stani()) {
      const host = red.hostovi().find((h) => !zauzeti.has(h) && !pusteni.has(h));
      if (!host) { if (popisGotov) return; await cekaj(5000); continue; }
      zauzeti.add(host);
      try { await radi(host); } finally { zauzeti.delete(host); }
    }
  }
  const popisiGotovi = citajPopise().finally(() => { popisGotov = true; });
  const [p] = await Promise.allSettled([popisiGotovi, ...Array.from({ length: usporedno }, radnik)]);
  if (p.status === "rejected") throw p.reason;
}
