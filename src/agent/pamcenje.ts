// Pamcenje agenata: jedna SQLite datoteka koja raste s radom, bez posluzitelja.
// Za svaku otvorenu stranicu ostaju adresa, naslov, kontrolni zbroj, rijetki otisci (32 bita po
// otisku) i cijeli tekst, stisnut. Zato je pamcenje i baza izvora: isti se izvor sljedeci put
// nadje i dokaze bez mreze. Odluka vlasnika 27. 12. 2026.; `smijeTekst` moze iskljuciti adrese.
// O studentskom radu ne ostaje nista: upit se pamti samo kao kontrolni zbroj.
import { createHash } from "node:crypto";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { brotliCompressSync, brotliDecompressSync, constants } from "node:zlib";
import { brziNgramHashovi, brziOtisci } from "../brzi-indeks.ts";
import { korijenRijeci, STOP_RIJECI } from "../parafraza.ts";
import { normalizeWords } from "../plagijat.ts";
import type { Navod } from "./literatura.ts";

/** Zajednicki niz od N + W - 1 = 10 rijeci uvijek dijeli barem jedan otisak. */
const N = 5, W = 6, CEST = 200;
const DAN = 86_400_000, STRANICA = 2 ** 21;
/** Drugi indeks: tri korijena zaredom, bez sitnih rijeci. Motor istim nizom prepoznaje izmijenjeni tekst; upisuje se svaki UZORAK-ti. */
const UZORAK = 3, PROZOR = 100, NAJMANJE_TROJKI = 2, INDEKS = 1;
const poznati = new Map<string, string>();
function trojke(tekst: string): { h: number; mjesto: number }[] {
  const k: string[] = [], mjesta: number[] = [];
  normalizeWords(tekst, true).forEach((r, i) => {
    if (STOP_RIJECI.has(r)) return;
    let x = poznati.get(r);
    if (x === undefined) { if (poznati.size > 200_000) poznati.clear(); poznati.set(r, x = korijenRijeci(r)); }
    if (x) { k.push(x); mjesta.push(i); }
  });
  const izlaz: { h: number; mjesto: number }[] = [];
  brziNgramHashovi(k, 3).forEach((h, i) => { if (h % UZORAK === 0) izlaz.push({ h, mjesto: mjesta[i] }); });
  return izlaz;
}
const zbroj = (s: string): Buffer => createHash("sha256").update(s).digest().subarray(0, 16);

export interface Pogodak { url: string; pogodaka: number }
/** Stranica kakva je procitana u trenutku `procitano`. */
export interface Spremljena { tekst: string; procitano: number; naslov?: string }

export class Pamcenje {
  #b: DatabaseSync;
  #u: Record<"stranica" | "novaStranica" | "brisi" | "vidi" | "otisak" | "traziOtisak" | "trojka" | "traziTrojku" | "brisiTrojke" | "adresa" | "verzija" | "povuci" | "tekst" | "dopuni" | "upit" | "noviUpit" | "navod" | "noviNavod", StatementSync>;
  #smijeTekst: (url: string) => boolean;
  #sada: () => number;
  /** Otisci (h, s) skupnog upisa, kao jedan broj da se brzo sortiraju. */
  #skupa: { otisak: number[]; trojka: number[] } | null = null;

  constructor(put = ":memory:", o: { smijeTekst?: (url: string) => boolean; sada?: () => number } = {}) {
    this.#smijeTekst = o.smijeTekst ?? (() => true);
    this.#sada = o.sada ?? Date.now;
    const b = this.#b = new DatabaseSync(put);
    b.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA cache_size = -65536;
      CREATE TABLE IF NOT EXISTS stranica (id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, zbroj BLOB NOT NULL, rijeci INTEGER NOT NULL, vidjeno INTEGER NOT NULL, tekst BLOB) STRICT;
      CREATE TABLE IF NOT EXISTS otisak (h INTEGER NOT NULL, s INTEGER NOT NULL, PRIMARY KEY (h, s)) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS trojka (h INTEGER NOT NULL, s INTEGER NOT NULL, PRIMARY KEY (h, s)) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS upit (k BLOB PRIMARY KEY, kad INTEGER NOT NULL, adrese TEXT NOT NULL) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS verzija (s INTEGER NOT NULL, od INTEGER NOT NULL, do INTEGER NOT NULL, zbroj BLOB NOT NULL, rijeci INTEGER NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS navod (k BLOB PRIMARY KEY, kad INTEGER NOT NULL, zapis TEXT NOT NULL) STRICT, WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS verzija_s ON verzija (s);`);
    // Datoteke iz ranijih inacica nemaju ova tri stupca.
    const stupci = new Set((b.prepare("SELECT name FROM pragma_table_info('stranica')").all() as { name: string }[]).map((x) => x.name));
    for (const [s, t] of [["od", "INTEGER"], ["povuceno", "INTEGER"], ["naslov", "TEXT"]]) if (!stupci.has(s)) b.exec(`ALTER TABLE stranica ADD COLUMN ${s} ${t}`);
    // Prazna baza odmah ima oba indeksa; starijoj drugi izgradi `dopuniIndeks`.
    if (!b.prepare("SELECT 1 FROM stranica LIMIT 1").get()) b.exec(`PRAGMA user_version = ${INDEKS}`);
    this.#u = {
      stranica: b.prepare("SELECT id, zbroj, povuceno, tekst IS NOT NULL AS imaTekst FROM stranica WHERE url = ?"),
      novaStranica: b.prepare("INSERT INTO stranica (url, zbroj, rijeci, vidjeno, od, tekst, naslov) VALUES (?, ?, ?, ?4, ?4, ?5, ?6) ON CONFLICT (url) DO UPDATE SET zbroj = excluded.zbroj, rijeci = excluded.rijeci, vidjeno = excluded.vidjeno, od = CASE WHEN zbroj = excluded.zbroj THEN od ELSE excluded.od END, povuceno = NULL, tekst = excluded.tekst, naslov = coalesce(excluded.naslov, naslov) RETURNING id"),
      brisi: b.prepare("DELETE FROM otisak WHERE s = ?"),
      otisak: b.prepare("INSERT OR IGNORE INTO otisak (h, s) VALUES (?, ?)"),
      traziOtisak: b.prepare(`SELECT s FROM otisak WHERE h = ? LIMIT ${CEST + 1}`),
      trojka: b.prepare("INSERT OR IGNORE INTO trojka (h, s) VALUES (?, ?)"),
      traziTrojku: b.prepare(`SELECT s FROM trojka WHERE h = ? LIMIT ${CEST + 1}`),
      brisiTrojke: b.prepare("DELETE FROM trojka WHERE s = ?"),
      adresa: b.prepare("SELECT url FROM stranica WHERE id = ?"),
      vidi: b.prepare("UPDATE stranica SET vidjeno = ?, naslov = coalesce(?, naslov) WHERE id = ?"),
      verzija: b.prepare("INSERT INTO verzija (s, od, do, zbroj, rijeci) SELECT id, coalesce(od, vidjeno), vidjeno, zbroj, rijeci FROM stranica WHERE id = ?"),
      povuci: b.prepare("UPDATE stranica SET povuceno = ?, tekst = NULL WHERE id = ? AND povuceno IS NULL"),
      tekst: b.prepare("SELECT tekst, vidjeno, naslov FROM stranica WHERE url = ?"),
      dopuni: b.prepare("UPDATE stranica SET tekst = ? WHERE id = ?"),
      upit: b.prepare("SELECT adrese FROM upit WHERE k = ? AND kad > ?"),
      navod: b.prepare("SELECT kad, zapis FROM navod WHERE k = ?"),
      noviNavod: b.prepare("INSERT OR REPLACE INTO navod (k, kad, zapis) VALUES (?, ?, ?)"),
      noviUpit: b.prepare("INSERT OR REPLACE INTO upit (k, kad, adrese) VALUES (?, ?, ?)"),
    };
  }

  #transakcija(radi: () => void): void {
    if (this.#skupa) { radi(); return; }
    this.#b.exec("BEGIN IMMEDIATE");
    try { radi(); this.#b.exec("COMMIT"); } catch (g) { this.#b.exec("ROLLBACK"); throw g; }
  }
  /**
   * Vise upisa u jednoj transakciji, za punjenje iz datoteke; pad vraca sve upise iz `radi`. Otisci se upisuju
   * na kraju, sortirani: inace svaka stranica dira listove po cijelom stablu, pa upis usporava kako baza raste.
   * Ista adresa smije doci samo jednom po skupini.
   */
  skupa(radi: () => void): void {
    this.#transakcija(() => {
      const o = this.#skupa = { otisak: [] as number[], trojka: [] as number[] };
      try { radi(); } finally { this.#skupa = null; }
      // Otisak ima 32 bita, a redni broj stranice stane u preostalih 21.
      for (const t of ["otisak", "trojka"] as const) for (const x of Float64Array.from(o[t]).sort()) this.#u[t].run(Math.floor(x / STRANICA), x % STRANICA);
    });
  }
  #upisi(tablica: "otisak" | "trojka", hashovi: Uint32Array, id: number): void {
    // Redom po otisku: susjedni upisi padaju na iste listove stabla.
    hashovi.sort();
    if (this.#skupa && id < STRANICA) for (const x of hashovi) this.#skupa[tablica].push(x * STRANICA + id);
    else for (const x of hashovi) this.#u[tablica].run(x, id);
  }
  #brisiOtiske(id: number): void { this.#u.brisi.run(id); this.#u.brisiTrojke.run(id); }
  /** Bazi iz ranije inacice iz spremljenih tekstova izgradi indeks za izmijenjeni tekst. Vraca broj obradjenih stranica. */
  dopuniIndeks(): number {
    if ((this.#b.prepare("PRAGMA user_version").get() as { user_version: number }).user_version >= INDEKS) return 0;
    const dio = this.#b.prepare("SELECT id, tekst FROM stranica WHERE id > ? AND tekst IS NOT NULL ORDER BY id LIMIT 2000");
    let zadnja = 0, n = 0;
    for (let r; (r = dio.all(zadnja) as { id: number; tekst: Uint8Array }[]).length;) {
      this.skupa(() => { for (const x of r) this.#upisi("trojka", Uint32Array.from(trojke(brotliDecompressSync(x.tekst).toString("utf8")), (t) => t.h), x.id); });
      zadnja = r.at(-1)!.id; n += r.length;
    }
    this.#b.exec(`PRAGMA user_version = ${INDEKS}`);
    return n;
  }

  /** Nepromijenjena stranica ne pise se ponovno, a od promijenjene ostaje zapis prijasnje verzije (zbroj i razdoblje, bez teksta). */
  zapamti(url: string, tekst: string, naslov?: string): void {
    const z = zbroj(tekst), stara = this.#u.stranica.get(url) as { id: number; zbroj: Uint8Array; povuceno: number | null; imaTekst: number } | undefined, ista = stara && z.equals(stara.zbroj);
    const stisni = () => this.#smijeTekst(url) ? brotliCompressSync(tekst, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT } }) : null;
    if (stara && ista && stara.povuceno === null) {
      this.#u.vidi.run(this.#sada(), naslov ?? null, stara.id);
      // Stranice zapamcene dok se tekst nije cuvao dobiju ga pri sljedecem otvaranju.
      if (!stara.imaTekst) this.#u.dopuni.run(stisni(), stara.id);
      return;
    }
    const stisnut = stisni();
    this.#transakcija(() => {
      if (stara) { if (!ista) this.#u.verzija.run(stara.id); this.#brisiOtiske(stara.id); }
      const { id } = this.#u.novaStranica.get(url, z, normalizeWords(tekst).length, this.#sada(), stisnut, naslov ?? null) as { id: number };
      this.#upisi("otisak", Uint32Array.from(brziOtisci(tekst, N, W), (o) => o.hash), id);
      this.#upisi("trojka", Uint32Array.from(trojke(tekst), (t) => t.h), id);
    });
  }

  /** Stranica koja je uklonjena s interneta vise se ne nudi kao izvor; ostaju adresa i datum. Kad se vrati, ponovno se upisuje. */
  povuci(url: string): void {
    const s = this.#u.stranica.get(url) as { id: number } | undefined;
    if (!s) return;
    this.#transakcija(() => { this.#u.povuci.run(this.#sada(), s.id); this.#brisiOtiske(s.id); });
  }
  /** Prijasnje verzije redom i vrijeme uklanjanja, ako je stranica uklonjena. */
  povijest(url: string): { verzije: { od: number; do: number; rijeci: number }[]; povuceno: number | null } | undefined {
    const s = this.#u.stranica.get(url) as { id: number; povuceno: number | null } | undefined;
    return s && { verzije: (this.#b.prepare("SELECT od, do, rijeci FROM verzija WHERE s = ? ORDER BY rowid").all(s.id) as { od: number; do: number; rijeci: number }[]).map((v) => ({ ...v })), povuceno: s.povuceno };
  }

  /**
   * Poznate stranice koje dijele nizove s radom, najvise pogodaka prvo, a za njima do `izmijenjenih` stranica s malo
   * promijenjenim tekstom. Nizovi koje dijeli vise od 200 stranica ne broje se.
   */
  kandidati(rad: string, najvise = 30, izmijenjenih = Math.min(80, Math.max(20, Math.round(rad.length / 1_500)))): Pogodak[] {
    const broj = new Map<number, number>();
    for (const h of new Set(brziNgramHashovi(normalizeWords(rad), N))) {
      const s = this.#u.traziOtisak.all(h) as { s: number }[];
      if (s.length <= CEST) for (const x of s) broj.set(x.s, (broj.get(x.s) ?? 0) + 1);
    }
    const red = (m: Map<number, number>, koliko: number) => [...m].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, koliko);
    const doslovni = red(broj, najvise), vec = new Set(doslovni.map((x) => x[0]));
    // Preuzet odlomak drzi pogotke blizu u radu, a slucajni su rasuti, pa se gleda najgusci prozor. Niz koji ima malo
    // stranica vrijedi vise: u velikoj bazi cesti nizovi inace istisnu pravi izvor.
    const mjesta = new Map<number, Map<number, { mjesto: number; tezina: number }>>();
    for (const { h, mjesto } of trojke(rad)) {
      const s = this.#u.traziTrojku.all(h) as { s: number }[], tezina = Math.log2((2 * CEST) / s.length);
      if (s.length <= CEST) for (const x of s) if (!vec.has(x.s)) { const m = mjesta.get(x.s) ?? new Map(); if (!m.has(h)) m.set(h, { mjesto, tezina }); mjesta.set(x.s, m); }
    }
    const gusto: { id: number; n: number; tezina: number; dio: number }[] = [];
    for (const [id, m] of mjesta) {
      if (m.size < NAJMANJE_TROJKI) continue;
      const p = [...m.values()], g = { id, n: 0, tezina: 0, dio: 0 };
      for (let a = 0, b = 0, t = 0; b < p.length; b++) {
        t += p[b].tezina;
        while (p[b].mjesto - p[a].mjesto > PROZOR) t -= p[a++].tezina;
        if (b - a + 1 >= NAJMANJE_TROJKI && t > g.tezina) { g.n = b - a + 1; g.tezina = t; g.dio = Math.floor(p[a].mjesto / PROZOR); }
      }
      if (g.n) gusto.push(g);
    }
    gusto.sort((a, b) => b.tezina - a.tezina || a.id - b.id);
    // Vise stranica s istim tekstom ne smije zauzeti mjesta ostalim odlomcima.
    const poDijelu = new Map<number, number>(), izmijenjeni = gusto.filter((g) => { const n = poDijelu.get(g.dio) ?? 0; poDijelu.set(g.dio, n + 1); return n < 3; }).slice(0, izmijenjenih);
    return [...doslovni, ...izmijenjeni.map((g): [number, number] => [g.id, g.n])].map(([id, pogodaka]) => ({ url: (this.#u.adresa.get(id) as { url: string }).url, pogodaka }));
  }

  /** Sve stranice s tekstom, osim povucenih, za prijenos u arhivu. */
  *tekstovi(): Generator<{ url: string; naslov?: string; tekst: string }> {
    for (const { url } of this.#b.prepare("select url from stranica where tekst is not null and povuceno is null order by id").all() as { url: string }[]) {
      const s = this.spremljena(url);
      if (s) yield { url, ...(s.naslov && { naslov: s.naslov }), tekst: s.tekst };
    }
  }
  spremljena(url: string): Spremljena | undefined {
    const r = this.#u.tekst.get(url) as { tekst: Uint8Array | null; vidjeno: number; naslov: string | null } | undefined;
    return r?.tekst ? { tekst: brotliDecompressSync(r.tekst).toString("utf8"), procitano: r.vidjeno, ...(r.naslov && { naslov: r.naslov }) } : undefined;
  }

  /** Isti upit u roku od 30 dana ne placa se dvaput, ni kad nije nasao nista. */
  upit(trazilica: string, upit: string, dana = 30): string[] | undefined {
    const r = this.#u.upit.get(zbroj(`${trazilica}\n${upit}`), this.#sada() - dana * DAN) as { adrese: string } | undefined;
    return r && JSON.parse(r.adrese);
  }
  zapamtiUpit(trazilica: string, upit: string, adrese: readonly string[]): void {
    this.#u.noviUpit.run(zbroj(`${trazilica}\n${upit}`), this.#sada(), JSON.stringify(adrese));
  }

  /** Navedeni rad iz ranijih provjera. Preuzet tekst vrijedi trajno, a neuspjeh se nakon 30 dana pokusa ponovno. */
  navod(kljuc: string, dana = 30): Navod | undefined {
    const r = this.#u.navod.get(zbroj(kljuc)) as { kad: number; zapis: string } | undefined, n = r && JSON.parse(r.zapis) as Navod;
    return n && (n.stanje === "tekst" || r.kad > this.#sada() - dana * DAN) ? n : undefined;
  }
  zapamtiNavod(kljuc: string, n: Navod): void { this.#u.noviNavod.run(zbroj(kljuc), this.#sada(), JSON.stringify(n)); }

  stanje(): { stranica: number; sTekstom: number; promjena: number; povuceno: number; rijeci: number; otisaka: number; upita: number; bajtova: number } {
    const jedan = (q: string) => Object.values(this.#b.prepare(q).get()!)[0] as number;
    return { stranica: jedan("SELECT count(*) FROM stranica"), sTekstom: jedan("SELECT count(tekst) FROM stranica"), promjena: jedan("SELECT count(*) FROM verzija"), povuceno: jedan("SELECT count(povuceno) FROM stranica"), rijeci: jedan("SELECT coalesce(sum(rijeci), 0) FROM stranica"), otisaka: jedan("SELECT count(*) FROM otisak"), upita: jedan("SELECT count(*) FROM upit"),
      bajtova: jedan("SELECT page_count * page_size FROM pragma_page_count(), pragma_page_size()") };
  }
  zatvori(): void { this.#b.close(); }
}
