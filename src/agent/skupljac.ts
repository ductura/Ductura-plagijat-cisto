// Skupljac: obilazi hrvatske web-stranice i njihov tekst sprema u pamcenje agenta, prije nego sto ih ijedan rad zatreba.
// Hostovi idu usporedno, a isti host jedan po jedan zahtjev, uz robots.txt i pauzu od najmanje 5 sekundi.
// Red je u SQLite datoteci, pa se posao moze prekinuti i nastaviti.
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";
import { HostOdbio, nedostupna, RobotsZabranjuje, type PristojnaMreza } from "../uvoz/mreza.ts";
import { Citac, javnaAdresa, tekstIzHtmla } from "./citac.ts";
import type { Pamcenje } from "./pamcenje.ts";
import type { Poznato } from "./poznato.ts";

const NAJVISE_U_REDU = 50_000, NAJMANJE_RIJECI = 60, NAJVISE_MAPA = 10, KVAROVA = 5;
/** Host koji trazi dulju pauzu od ove ne drzi mjesto drugima. */
const NAJDULJE_MS = 90_000;
/** Hrcak i Dabar (repozitoriji) uvoze se zasebno. Forumi, oglasnici i drustvene mreze nose osobne podatke, a nisu izvor za rad. */
const BEZ = /^(?:.+\.)?(?:hrcak\.srce|dabar\.srce|(?:repozitorij|repository|zir|dr|urn)\.[\w.-]+|forum[\w-]*|[\w.-]*forum|njuskalo|oglasnik|posao|moj-posao|burza[\w-]*|webmail\.[\w.-]+|mail\.[\w.-]+)\.hr$/;
const DATOTEKE = /\.(?:jpe?g|png|gif|webp|svg|ico|css|js|json|xml|rss|zip|rar|gz|mp[34]|avi|mov|docx?|xlsx?|pptx?|exe|apk|woff2?)$/i;
/** Kosarice, proizvodi i racuni: puno stranica, a nitko odatle ne preuzima tekst za rad. */
const TRGOVINA = /\/(?:product|products|proizvod|proizvodi|shop|webshop|trgovina|cart|kosarica|checkout|naplata|moj-racun|my-account|wishlist|usporedba|product-category|kategorija-proizvoda|product-tag)(?:\/|$)/i;
/** Ustanove, znanost, propisi i enciklopedije. */
const VAZNI = /(?:^|\.)(?:gov|unizg|unist|uniri|unios|unizd|unidu|unipu|unin|unisb|carnet|srce|skole|lzmk|enciklopedija|hazu|matica|irb|ijf|hnb|dzs|sabor|zakon|nn|iusinfo|usud|hzjz|halmed|azoo|asoo|ncvvo)\.hr$/;
/** Koliko host ceka izmedju dva obilaska u odnosu na obican. */
const CIJENA = { vazan: 0.2, sadrzajan: 0.5, obican: 1, slab: 4 };
export const pocetnaCijena = (host: string): number => VAZNI.test(host) ? CIJENA.vazan : CIJENA.obican;
const RIJECI = new Set("i u je se na su za od koji koja koje da ne ili kao što iz će bi te uz nije ali sve kako ima bio bila samo prema između također".split(" ")), ENGLESKE = new Set("the and of to is in for with that are".split(" "));

/** Vise procesa dijeli posao po hostu, pa isti host nikad ne posjecuju dva. */
export interface Dio { redni: number; od: number }
export function mojHost(host: string, d?: Dio): boolean {
  if (!d) return true;
  let h = 0;
  for (const z of host.replace(/^www\./, "")) h = (h * 31 + z.charCodeAt(0)) >>> 0;
  return h % d.od === d.redni;
}

export const smijeHost = (host: string): boolean => /^[\w-]+(?:\.[\w-]+)*\.hr$/.test(host) && !BEZ.test(host);

/** Kriva relativna poveznica sama sebe produljuje: /cjenik/cjenik/cjenik/... */
const petlja = (put: string): boolean => { const d = put.split("/").filter(Boolean), broj = new Map<string, number>(); return d.length > 12 || d.some((x) => { const n = (broj.get(x) ?? 0) + 1; broj.set(x, n); return n > 2; }); };
/** Adresa bez sidra i oznaka kampanje; prazno kad nije stranica s hrvatskog hosta. */
export function cistaAdresa(url: string, od?: string): string | undefined {
  if (!URL.canParse(url, od)) return undefined;
  const u = new URL(url, od);
  if (u.protocol === "http:") u.protocol = "https:";
  u.hash = "";
  for (const k of [...u.searchParams.keys()]) if (/^(?:utm_|fbclid|gclid|ref$|share|replytocom|print)/i.test(k)) u.searchParams.delete(k);
  // Kalendari, filtri i pretrage imaju beskrajno mnogo adresa.
  if (u.searchParams.size > 2 || u.href.length > 300 || DATOTEKE.test(u.pathname) || TRGOVINA.test(u.pathname) || petlja(u.pathname) || !javnaAdresa(u.href) || !smijeHost(u.hostname)) return undefined;
  return u.href;
}
/** Popisi i izbornici razrijede sitne rijeci, pa prag je nizak, a presudjuje usporedba s engleskim. */
export function hrvatski(tekst: string): boolean {
  const r = tekst.toLowerCase().match(/\p{L}+/gu)?.slice(0, 5_000) ?? [], broj = (s: Set<string>) => r.filter((x) => s.has(x)).length, hr = broj(RIJECI);
  return hr >= r.length * 0.04 && hr > 2 * broj(ENGLESKE);
}
/** Izbornici i podnozja ponavljaju se na svakoj stranici, pa ne ulaze u bazu. */
export const glavniTekst = (html: string): string => tekstIzHtmla(html.replace(/<(nav|header|footer|aside|form|button|select)\b[\s\S]*?<\/\1\s*>/gi, " ")
  // Stavka popisa u kojoj je samo poveznica takodjer je izbornik.
  .replace(/<li\b[^>]*>\s*(?:<span\b[^>]*>\s*)?<a\b[^>]*>(?:[^<]|<\/?span\b[^>]*>){0,200}<\/a>\s*(?:<\/span>\s*)?(?:<\/li>|(?=<ul))/gi, " "));

const meta = (html: string, ime: string): string => {
  const o = new RegExp(`<meta\\b[^>]*\\bname=["']${ime}["'][^>]*>`, "i").exec(html)?.[0];
  return o ? /\bcontent=["']([^"']*)/i.exec(o)?.[1].toLowerCase() ?? "" : "";
};
/** Stranica koja trazi da se ne indeksira, ne arhivira ili ne rudari (TDMRep, DSM direktiva cl. 4). */
export const zabranjuje = (html: string): boolean => /noindex|noarchive|none/.test(meta(html, "robots")) || meta(html, "tdm-reservation").trim() === "1";

class Prespor extends Error {}
type Mreza = (host: string) => Pick<PristojnaMreza, "dohvati">;
export interface Napredak { hostova: number; spremljeno: number; preskoceno: number; gresaka: number }

export class Red {
  #b: DatabaseSync; #dio?: Dio; #poznato?: Pick<Poznato, "ima">;
  #u: Record<"host" | "adresa" | "uzmi" | "iduca" | "gotova" | "stanje" | "uRedu" | "plus" | "cijena", StatementSync>;
  constructor(put = ":memory:", o: { dio?: Dio; /** Stranice koje vec imamo ne traze se ponovno. */ poznato?: Pick<Poznato, "ima"> } = {}) {
    this.#dio = o.dio; this.#poznato = o.poznato;
    const b = this.#b = new DatabaseSync(put);
    b.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS host (host TEXT PRIMARY KEY, stanje TEXT NOT NULL DEFAULT 'ceka', razlog TEXT, spremljeno INTEGER NOT NULL DEFAULT 0, obilazaka INTEGER NOT NULL DEFAULT 0) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS adresa (id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, host TEXT NOT NULL, ishod TEXT) STRICT;
      CREATE INDEX IF NOT EXISTS adresa_ceka ON adresa (host, id) WHERE ishod IS NULL;
      UPDATE host SET stanje = 'ceka' WHERE stanje = 'radi';`);
    if (!b.prepare("SELECT 1 FROM pragma_table_info('host') WHERE name = 'cijena'").get()) {
      b.exec(`ALTER TABLE host ADD COLUMN cijena REAL NOT NULL DEFAULT ${CIJENA.obican}`);
      const u = b.prepare("UPDATE host SET cijena = ? WHERE host = ?");
      b.exec("BEGIN");
      for (const { host } of b.prepare("SELECT host FROM host").all() as { host: string }[]) if (pocetnaCijena(host) !== CIJENA.obican) u.run(pocetnaCijena(host), host);
      b.exec("COMMIT");
    }
    this.#u = {
      host: b.prepare("INSERT OR IGNORE INTO host (host, cijena) VALUES (?, ?)"),
      adresa: b.prepare("INSERT OR IGNORE INTO adresa (url, host) VALUES (?, ?)"),
      // Prvo sirina, ali vazni hostovi dobiju vise obilazaka prije nego sto obican dobije prvi, a slabi cekaju najdulje.
      uzmi: b.prepare("UPDATE host SET stanje = 'radi', obilazaka = obilazaka + 1 WHERE host = (SELECT host FROM host WHERE stanje = 'ceka' ORDER BY (obilazaka + 1) * cijena, cijena, spremljeno DESC, host LIMIT 1) RETURNING host"),
      iduca: b.prepare("SELECT id, url FROM adresa WHERE host = ? AND ishod IS NULL ORDER BY id LIMIT 1"),
      gotova: b.prepare("UPDATE adresa SET ishod = ? WHERE id = ?"),
      stanje: b.prepare("UPDATE host SET stanje = ?, razlog = ? WHERE host = ?"),
      uRedu: b.prepare("SELECT count(*) AS n FROM adresa WHERE host = ? AND ishod IS NULL"),
      cijena: b.prepare("UPDATE host SET cijena = ? WHERE host = ?"),
      plus: b.prepare("UPDATE host SET spremljeno = spremljeno + 1 WHERE host = ?"),
    };
  }
  dodajHost(host: string, cijena = CIJENA.obican): void { if (smijeHost(host) && mojHost(host, this.#dio)) this.#u.host.run(host, pocetnaCijena(host) === CIJENA.vazan ? CIJENA.vazan : cijena); }
  /** Popis: host, a iza razmaka po zelji ocjena (sadrzajan, slab). */
  dodajPopis(tekst: string): void {
    this.#b.exec("BEGIN");
    for (const l of tekst.split("\n")) { const [h, o] = l.trim().split(/\s+/); if (h && !h.startsWith("#")) this.dodajHost(h, o && Object.hasOwn(CIJENA, o) ? CIJENA[o as keyof typeof CIJENA] : undefined); }
    this.#b.exec("COMMIT");
  }
  /** Nakon obilaska: koliko je novog teksta host dao po otvorenoj stranici. Vazni hostovi ostaju vazni. */
  ocijeni(host: string, stranica: number, rijeci: number): void {
    if (stranica < 20 || pocetnaCijena(host) === CIJENA.vazan) return;
    const n = rijeci / stranica;
    this.#u.cijena.run(n >= 350 ? CIJENA.sadrzajan : n < 120 ? CIJENA.slab : CIJENA.obican, host);
  }
  dodaj(adrese: Iterable<string>, host: string): void {
    let mjesta = NAJVISE_U_REDU - (this.#u.uRedu.get(host) as { n: number }).n;
    this.#b.exec("BEGIN");
    try {
      for (const a of adrese) {
        const h = new URL(a).host;
        if (h !== host) this.dodajHost(h);
        else if (mjesta > 0 && (new URL(a).pathname === "/" || !this.#poznato?.ima(a))) mjesta -= Number(this.#u.adresa.run(a, h).changes);
      }
      this.#b.exec("COMMIT");
    } catch (g) { this.#b.exec("ROLLBACK"); throw g; }
  }
  /** Popis poznatih stranica, npr. iz javnog imenika. Vraca koliko ih je novih u redu. */
  dodajAdrese(adrese: Iterable<string>): number {
    const po = new Map<string, string[]>();
    for (const x of adrese) {
      const a = cistaAdresa(x), h = a && new URL(a).host;
      if (!h || new URL(a).pathname === "/" || !mojHost(h, this.#dio)) continue;
      const l = po.get(h); if (l) l.push(a); else po.set(h, [a]);
    }
    const broj = () => (this.#b.prepare("SELECT count(*) AS n FROM adresa").get() as { n: number }).n, prije = broj();
    for (const [h, l] of po) { this.dodajHost(h); this.dodaj(l, h); }
    return broj() - prije;
  }
  uzmiHost(): { host: string } | undefined { return this.#u.uzmi.get() as { host: string } | undefined; }
  iduca(host: string): { id: number; url: string } | undefined { return this.#u.iduca.get(host) as { id: number; url: string } | undefined; }
  gotova(id: number, host: string, ishod: "spremljeno" | "preskoceno" | "greska"): void { this.#u.gotova.run(ishod, id); if (ishod === "spremljeno") this.#u.plus.run(host); }
  /** Naslovnica se upisuje tek nakon provjere zabrane rudarenja, pa pokazuje da je host vec otvoren. */
  otvoren(host: string): boolean { return Boolean(this.#b.prepare("SELECT 1 FROM adresa WHERE url = ?").get(`https://${host}/`)); }
  vrati(host: string, stanje: "ceka" | "gotov" | "odbio" | "kvar", razlog: string | null = null): void { this.#u.stanje.run(stanje, razlog?.slice(0, 200) ?? null, host); }
  /** Host koji se nije javljao mozda sada radi; onaj koji je odbio ne proba se ponovno. */
  ponoviKvar(): void { this.#b.exec("UPDATE host SET stanje = 'ceka', razlog = NULL WHERE stanje = 'kvar'"); }
  stanje(): Record<string, number> {
    const m = (q: string) => (this.#b.prepare(q).all() as { k: string; n: number }[]).map((x) => [x.k, x.n]);
    return Object.fromEntries([...m("SELECT 'host ' || stanje AS k, count(*) AS n FROM host GROUP BY 1"), ...m("SELECT 'adresa ' || coalesce(ishod, 'ceka') AS k, count(*) AS n FROM adresa GROUP BY 1")]);
  }
  razlozi(): { host: string; razlog: string }[] { return this.#b.prepare("SELECT host, razlog FROM host WHERE razlog IS NOT NULL ORDER BY host").all() as { host: string; razlog: string }[]; }
  zatvori(): void { this.#b.close(); }
}

const adreseMape = (xml: string) => [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/gi)].map((m) => m[1].replaceAll("&amp;", "&"));
const poveznice = (html: string, od: string) => [...html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#][^"']*)["'][^>]*>/gi)].filter((m) => !/\brel=["'][^"']*nofollow/i.test(m[0])).map((m) => cistaAdresa(m[1].replaceAll("&amp;", "&"), od)).filter((x) => x !== undefined);
const uTekst = (b: Uint8Array) => (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b, { maxOutputLength: 60_000_000 }) : Buffer.from(b)).toString("utf8");

export interface OpcijeSkupljanja { red: Red; pamcenje: Pick<Pamcenje, "zapamti">; mreza: Mreza; hostova?: number; poHostu?: number; rokMs?: number; /** Trajno zaustavlja posao, npr. kad ponestane diska. */ stani?: () => boolean }

export async function skupi({ red, pamcenje, mreza, hostova = 100, poHostu = 200, rokMs = Infinity, stani = () => false }: OpcijeSkupljanja): Promise<Napredak> {
  const kraj = performance.now() + rokMs, isteklo = () => performance.now() >= kraj || stani(), n: Napredak = { hostova: 0, spremljeno: 0, preskoceno: 0, gresaka: 0 };
  let radi = 0;
  const uVremenu = <T>(p: Promise<T>): Promise<T> => {
    let t: NodeJS.Timeout | undefined;
    // Dodatak od 5 ms: sat smije okinuti malo prije roka, pa bi se istek roka zapisao kao kvar hosta.
    p.catch(() => {});
    return Promise.race([p, new Promise<never>((_, ne) => { t = setTimeout(() => ne(new Prespor("prespor ili traži predugu pauzu")), Math.max(0, Math.min(NAJDULJE_MS, kraj - performance.now() + 5))); })]).finally(() => clearTimeout(t));
  };

  /** Prvi dolazak: zabrana rudarenja, mapa stranica i naslovnica. */
  async function otvoriHost(host: string): Promise<void> {
    const m = mreza(host), osnova = `https://${host}/`, probaj = (u: string) => uVremenu(m.dohvati(u)).then(uTekst).catch((g) => { if (g instanceof HostOdbio || g instanceof Prespor) throw g; return ""; });
    if (/"tdm-reservation"\s*:\s*"?1/.test(await probaj(`${osnova}.well-known/tdmrep.json`))) throw new RobotsZabranjuje("tdmrep.json: rudarenje teksta pridržano");
    red.dodaj([osnova], host);
    const uRobots = [...(await probaj(`${osnova}robots.txt`)).matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((x) => x[1]), mape = uRobots.length ? uRobots : [`${osnova}sitemap.xml`];
    for (let i = 0; i < mape.length && i < NAJVISE_MAPA && !isteklo(); i++) {
      if (!URL.canParse(mape[i], osnova) || new URL(mape[i], osnova).host !== host) continue;
      const xml = await probaj(new URL(mape[i], osnova).href.replace(/^http:/, "https:")), adrese = adreseMape(xml);
      if (/<sitemapindex\b/i.test(xml)) mape.push(...adrese);
      else red.dodaj(adrese.map((a) => cistaAdresa(a)).filter((a) => a !== undefined), host);
    }
  }

  async function obidi(host: string): Promise<void> {
    const citac = new Citac(mreza);
    let kvarova = 0, stranica = 0, rijeci = 0;
    // Bez adresa na cekanju: prvi dolazak, ili je prosli prekinut dok se mapa jos citala.
    if (!red.iduca(host) || !red.otvoren(host)) await otvoriHost(host);
    for (let i = 0; i < poHostu && !isteklo(); i++) {
      const a = red.iduca(host);
      if (!a) { red.vrati(host, "gotov"); return; }
      // Adrese upisane prije nego sto je pravilo postrozeno ne trose zahtjev.
      if (!cistaAdresa(a.url)) { red.gotova(a.id, host, "preskoceno"); n.preskoceno++; i--; continue; }
      try {
        const sve = await uVremenu(citac.tekst(a.url)), html = citac.html.get(a.url), pdf = citac.pdf.has(a.url), naslov = citac.naslovi.get(a.url);
        kvarova = 0;
        if (html) red.dodaj(poveznice(html, a.url), host);
        stranica++;
        const tekst = html && !pdf ? glavniTekst(html) : sve, dobro = !(html && zabranjuje(html)) && tekst.split(" ").length >= NAJMANJE_RIJECI && hrvatski(tekst);
        if (dobro) { pamcenje.zapamti(a.url, tekst, naslov); rijeci += tekst.split(" ").length; }
        red.gotova(a.id, host, dobro ? "spremljeno" : "preskoceno");
        if (dobro) n.spremljeno++; else n.preskoceno++;
      } catch (g) {
        if (g instanceof HostOdbio || g instanceof Prespor) throw g;
        red.gotova(a.id, host, g instanceof RobotsZabranjuje ? "preskoceno" : "greska");
        if (g instanceof RobotsZabranjuje) { n.preskoceno++; continue; }
        n.gresaka++;
        if (++kvarova >= KVAROVA) { red.vrati(host, "kvar", (g as Error).message); return; }
      } finally { citac.pusti(a.url); citac.naslovi.delete(a.url); }
    }
    red.ocijeni(host, stranica, rijeci);
    red.vrati(host, "ceka");
  }

  await Promise.all(Array.from({ length: hostova }, async () => {
    while (!isteklo()) {
      const h = red.uzmiHost();
      // Novi hostovi stizu iz poveznica dok drugi rade.
      if (!h) { if (!radi) return; await new Promise((r) => setTimeout(r, 200)); continue; }
      n.hostova++; radi++;
      try { await obidi(h.host); }
      catch (g) {
        if (g instanceof Prespor && isteklo()) { red.vrati(h.host, "ceka"); continue; }
        // Posluzitelj koji se ne javlja nije odbio. Domena bez www cesto uopce ne radi, pa se proba i s njim.
        const kvar = nedostupna(g) || !(g instanceof HostOdbio || g instanceof RobotsZabranjuje);
        red.vrati(h.host, kvar ? "kvar" : "odbio", kvar && g instanceof HostOdbio ? `ne javlja se (${g.status})` : (g as Error).message);
        if (kvar && !(g instanceof Prespor) && !h.host.startsWith("www.")) red.dodajHost(`www.${h.host}`);
      }
      finally { radi--; }
    }
  }));
  return n;
}
