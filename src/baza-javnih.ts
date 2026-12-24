// Baza javnih izvora za Ductura plagijat. Izvan produkcije, bez novih ovisnosti.
// Nacelo: u bazi stoje samo otisci (hash 8-rijecnih n-grama) i poveznica na
// izvor. Cijeli tekst se ne sprema, ne prikazuje i ne redistribuira.
// Izvori: Dabar i hrvatski repozitoriji (OAI-PMH), Crossref metapodaci,
// javne web stranice preko Common Crawl indeksa (CDX), uz robots i licencna
// vrata prije svakog indeksiranja. Plan: funkcije/plan-baza-javnih-izvora.md

import { fingerprints, normalizeWords } from "./plagijat.ts";

export type VrstaIzvora = "dabar" | "crossref" | "commoncrawl";

export interface ZapisBaze {
  id: string; // stabilan: OAI identifikator, DOI ili URL+digest
  izvor: VrstaIzvora;
  naslov?: string;
  autori: string[];
  godina?: number;
  poveznica: string;
  licenca?: string; // kako ju je izvor naveo, npr. "CC BY 4.0"
  otisci: string[]; // samo hash vrijednosti, bez teksta
  brojRijeci: number;
  preuzeto: string; // ISO datum uvoza
  digest?: string; // Common Crawl digest sadrzaja, za deduplikaciju
}

// Od teksta radi zapis i tekst odmah odbacuje. Pozivatelj tekst drzi samo
// u memoriji tijekom uvoza; zapis ga nikad ne sadrzi.
export function napraviZapis(
  tekst: string,
  meta: Omit<ZapisBaze, "otisci" | "brojRijeci">,
): ZapisBaze {
  const otisci = [...new Set(fingerprints(tekst).map((f) => f.hash))].sort();
  return { ...meta, otisci, brojRijeci: normalizeWords(tekst).length };
}

// ---------- robots.txt ----------

export interface RobotsPravila {
  dopusteno: (putanja: string) => boolean;
  crawlDelaySekunde?: number;
}

// Minimalan parser robots.txt: grupa za tocni agent ima prednost pred *,
// najdulje podudaranje pravila odlucuje, Allow pobjeduje kod jednake duljine.
export function parseRobots(sadrzaj: string, agent = "DucturaPlagijat"): RobotsPravila {
  interface Grupa { agenti: string[]; pravila: { dopusti: boolean; putanja: string }[]; delay?: number }
  const grupe: Grupa[] = [];
  let trenutna: Grupa | null = null;
  let zadnjaBilaAgent = false;
  for (const sirova of sadrzaj.split(/\r?\n/)) {
    const linija = sirova.replace(/#.*$/, "").trim();
    if (!linija) continue;
    const m = linija.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const kljuc = m[1].toLowerCase();
    const vrijednost = m[2].trim();
    if (kljuc === "user-agent") {
      if (!trenutna || !zadnjaBilaAgent) {
        trenutna = { agenti: [], pravila: [] };
        grupe.push(trenutna);
      }
      trenutna.agenti.push(vrijednost.toLowerCase());
      zadnjaBilaAgent = true;
      continue;
    }
    if (!trenutna) continue;
    zadnjaBilaAgent = false;
    if (kljuc === "disallow" || kljuc === "allow") {
      if (vrijednost) trenutna.pravila.push({ dopusti: kljuc === "allow", putanja: vrijednost });
    } else if (kljuc === "crawl-delay") {
      const n = Number(vrijednost);
      if (!Number.isNaN(n)) trenutna.delay = n;
    }
  }
  const a = agent.toLowerCase();
  const grupa =
    grupe.find((g) => g.agenti.includes(a)) ??
    grupe.find((g) => g.agenti.some((x) => x !== "*" && a.startsWith(x))) ??
    grupe.find((g) => g.agenti.includes("*"));
  return {
    crawlDelaySekunde: grupa?.delay,
    dopusteno(putanja: string): boolean {
      if (!grupa) return true;
      let najbolje: { dopusti: boolean; duljina: number } | null = null;
      for (const p of grupa.pravila) {
        let uzorak = p.putanja.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
        uzorak = uzorak.replace(/\*/g, ".*");
        if (uzorak.endsWith("\\$")) uzorak = uzorak.slice(0, -2) + "$";
        if (!new RegExp("^" + uzorak).test(putanja)) continue;
        const duljina = p.putanja.length;
        if (!najbolje || duljina > najbolje.duljina || (duljina === najbolje.duljina && p.dopusti)) {
          najbolje = { dopusti: p.dopusti, duljina };
        }
      }
      return najbolje ? najbolje.dopusti : true;
    },
  };
}

// ---------- licencna i pristupna vrata ----------

export type OdlukaUvoza = "indeksiraj" | "samo-metapodaci" | "preskoci";

export interface ProvjeraIzvora {
  robotsDopusteno: boolean;
  licenca?: string;
  paywall?: boolean; // sadrzaj iza prijave ili naplate: nikad zaobilaziti
  tdmOptOut?: boolean; // izricita zabrana rudarenja teksta (TDM reservation)
}

const SLOBODNE = /^(?:cc0|cc[ -]by(?:[ -]sa)?)(?:[ -]\d(?:\.\d)?)?$/i;

// Odluka prije uvoza. Uvozi se samo potvrdjena slobodna licenca (CC0, CC BY,
// CC BY-SA). Nejasna ili ogranicena licenca znaci da se izvor ne koristi.
export function ocjeniIzvor(p: ProvjeraIzvora): { odluka: OdlukaUvoza; razlog: string } {
  if (p.paywall) return { odluka: "preskoci", razlog: "sadrzaj iza paywalla, ne zaobilazi se" };
  if (!p.robotsDopusteno) return { odluka: "preskoci", razlog: "robots.txt zabranjuje pristup" };
  if (p.tdmOptOut) return { odluka: "preskoci", razlog: "izricita TDM zabrana (opt-out)" };
  const lic = p.licenca?.trim() ?? "";
  if (SLOBODNE.test(lic)) return { odluka: "indeksiraj", razlog: `slobodna licenca: ${lic}` };
  return { odluka: "samo-metapodaci", razlog: lic ? `licenca ne dopušta uvoz: ${lic}` : "licenca nije potvrđena" };
}

// ---------- Common Crawl CDX indeks ----------

export interface CdxZapis {
  url: string;
  timestamp: string;
  status: string;
  mime: string;
  digest?: string;
  filename?: string;
  offset?: string;
  length?: string;
}

// CDX odgovor je JSON po retku (ne JSON polje). Neispravni retci se preskacu.
export function parseCdx(odgovor: string): CdxZapis[] {
  const out: CdxZapis[] = [];
  for (const redak of odgovor.split(/\r?\n/)) {
    const t = redak.trim();
    if (!t) continue;
    try {
      const j = JSON.parse(t) as Record<string, string>;
      if (j.url && j.timestamp) {
        out.push({
          url: j.url, timestamp: j.timestamp, status: j.status ?? "",
          mime: j.mime ?? "", digest: j.digest, filename: j.filename,
          offset: j.offset, length: j.length,
        });
      }
    } catch { /* preskoci neispravan redak */ }
  }
  return out;
}

// Samo uspjesno dohvacene HTML stranice, deduplikacija po digestu sadrzaja
// (ista stranica u vise crawlova ulazi jednom), opcionalno samo .hr domene.
export function filtrirajCdx(zapisi: CdxZapis[], opcije: { samoHr?: boolean } = {}): CdxZapis[] {
  const vidjeni = new Set<string>();
  const out: CdxZapis[] = [];
  for (const z of zapisi) {
    if (z.status !== "200") continue;
    if (!/text\/html/i.test(z.mime)) continue;
    if (opcije.samoHr) {
      try {
        if (!new URL(z.url).hostname.endsWith(".hr")) continue;
      } catch { continue; }
    }
    const kljuc = z.digest ?? z.url;
    if (vidjeni.has(kljuc)) continue;
    vidjeni.add(kljuc);
    out.push(z);
  }
  return out;
}

export function cdxUpitUrl(kolekcija: string, uzorak: string, limit = 100): string {
  const p = new URLSearchParams({
    url: uzorak, output: "json", limit: String(Math.min(1000, Math.max(1, limit))),
    filter: "status:200",
  });
  return `https://index.commoncrawl.org/${kolekcija}-index?${p}`;
}

// Zaglavlje za citanje jednog zapisa iz WARC datoteke, bez skidanja cijele.
export function warcRange(offset: string, length: string): string {
  const o = Number(offset);
  const l = Number(length);
  if (!Number.isInteger(o) || !Number.isInteger(l) || o < 0 || l <= 0) {
    throw new Error("Neispravan WARC offset/length.");
  }
  return `bytes=${o}-${o + l - 1}`;
}

// ---------- OAI-PMH inkrementalno preuzimanje ----------

export interface OaiUpit {
  set?: string;
  from?: string; // ISO datum, samo zapisi mijenjani od tada
  until?: string;
  resumptionToken?: string;
}

export function oaiListRecordsUrl(baza: string, upit: OaiUpit = {}): string {
  const p = new URLSearchParams({ verb: "ListRecords" });
  if (upit.resumptionToken) {
    // Po protokolu token je jedini argument uz verb.
    p.set("resumptionToken", upit.resumptionToken);
  } else {
    p.set("metadataPrefix", "oai_dc");
    if (upit.set) p.set("set", upit.set);
    if (upit.from) p.set("from", upit.from);
    if (upit.until) p.set("until", upit.until);
  }
  return `${baza.replace(/\?$/, "")}?${p}`;
}

// Sljedeci inkrementalni from: zadnji vidjeni datestamp, bez ponovnog
// preuzimanja cijelog repozitorija. Preklapanje od jednog dana hvata
// zapise s grubom granularnoscu datuma; deduplikacija radi po id-u.
export function sljedeciFrom(zadnjiDatestamp: string): string {
  const d = new Date(zadnjiDatestamp);
  if (Number.isNaN(d.getTime())) throw new Error("Neispravan datestamp.");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

// ---------- baza: samo otisci, provjera, uklanjanje ----------

export interface PogodakBaze {
  id: string;
  poveznica: string;
  naslov?: string;
  podudarnihOtisaka: number;
  pokriveneRijeci: number;
}

export class BazaJavnih {
  private zapisi = new Map<string, ZapisBaze>();
  private poOtisku = new Map<string, Set<string>>();
  private poDigestu = new Map<string, string>();

  // Vraca false kad zapis vec postoji (isti id ili isti digest sadrzaja).
  dodaj(z: ZapisBaze): boolean {
    if (this.zapisi.has(z.id)) return false;
    if (z.digest && this.poDigestu.has(z.digest)) return false;
    this.zapisi.set(z.id, z);
    if (z.digest) this.poDigestu.set(z.digest, z.id);
    for (const h of z.otisci) {
      const s = this.poOtisku.get(h) ?? new Set<string>();
      s.add(z.id);
      this.poOtisku.set(h, s);
    }
    return true;
  }

  // Uklanjanje po zahtjevu (takedown, GDPR brisanje, povucena licenca).
  ukloni(id: string): boolean {
    const z = this.zapisi.get(id);
    if (!z) return false;
    for (const h of z.otisci) {
      const s = this.poOtisku.get(h);
      if (s) {
        s.delete(id);
        if (s.size === 0) this.poOtisku.delete(h);
      }
    }
    if (z.digest) this.poDigestu.delete(z.digest);
    this.zapisi.delete(id);
    return true;
  }

  statistika(): { zapisa: number; otisaka: number; procjenaBajtova: number } {
    let otisaka = 0;
    for (const z of this.zapisi.values()) otisaka += z.otisci.length;
    // Otisak 16 B + indeksni overhead, metapodaci oko 300 B po zapisu.
    return {
      zapisa: this.zapisi.size,
      otisaka,
      procjenaBajtova: otisaka * 24 + this.zapisi.size * 300,
    };
  }

  // Provjera rada protiv baze. Vraca izvore s poveznicom, nikad tudji tekst.
  provjeri(tekst: string): { postotak: number; pogoci: PogodakBaze[] } {
    const rijeci = normalizeWords(tekst).length;
    const pokrivene = new Set<number>();
    const poIzvoru = new Map<string, { otisaka: number; rijeci: Set<number> }>();
    for (const f of fingerprints(tekst)) {
      for (const id of this.poOtisku.get(f.hash) ?? []) {
        const e = poIzvoru.get(id) ?? { otisaka: 0, rijeci: new Set<number>() };
        e.otisaka += 1;
        for (let i = f.position; i < f.position + 8; i++) {
          e.rijeci.add(i);
          pokrivene.add(i);
        }
        poIzvoru.set(id, e);
      }
    }
    const pogoci = [...poIzvoru.entries()]
      .map(([id, e]) => {
        const z = this.zapisi.get(id)!;
        return {
          id, poveznica: z.poveznica, naslov: z.naslov,
          podudarnihOtisaka: e.otisaka, pokriveneRijeci: e.rijeci.size,
        };
      })
      .sort((a, b) => b.pokriveneRijeci - a.pokriveneRijeci);
    return {
      postotak: rijeci ? Math.round((pokrivene.size / rijeci) * 1000) / 10 : 0,
      pogoci,
    };
  }
}
