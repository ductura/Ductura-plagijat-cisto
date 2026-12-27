// Pamcenje agenata: jedna SQLite datoteka koja raste s radom, bez posluzitelja.
// Za svaku otvorenu stranicu ostaju adresa, naslov, kontrolni zbroj, rijetki otisci (32 bita po
// otisku) i cijeli tekst, stisnut. Zato je pamcenje i baza izvora: isti se izvor sljedeci put
// nadje i dokaze bez mreze. Odluka vlasnika 27. 12. 2026.; `smijeTekst` moze iskljuciti adrese.
// O studentskom radu ne ostaje nista: upit se pamti samo kao kontrolni zbroj.
import { createHash } from "node:crypto";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { brotliCompressSync, brotliDecompressSync, constants } from "node:zlib";
import { brziNgramHashovi, brziOtisci } from "../brzi-indeks.ts";
import { normalizeWords } from "../plagijat.ts";

/** Zajednicki niz od N + W - 1 = 10 rijeci uvijek dijeli barem jedan otisak. */
const N = 5, W = 6, CEST = 200;
const DAN = 86_400_000, STRANICA = 2 ** 21;
const zbroj = (s: string): Buffer => createHash("sha256").update(s).digest().subarray(0, 16);

export interface Pogodak { url: string; pogodaka: number }
/** Stranica kakva je procitana u trenutku `procitano`. */
export interface Spremljena { tekst: string; procitano: number; naslov?: string }

export class Pamcenje {
  #b: DatabaseSync;
  #u: Record<"stranica" | "novaStranica" | "brisi" | "vidi" | "otisak" | "traziOtisak" | "adresa" | "verzija" | "povuci" | "tekst" | "dopuni" | "upit" | "noviUpit", StatementSync>;
  #smijeTekst: (url: string) => boolean;
  #sada: () => number;
  /** Otisci (h, s) skupnog upisa, kao jedan broj da se brzo sortiraju. */
  #skupa: number[] | null = null;

  constructor(put = ":memory:", o: { smijeTekst?: (url: string) => boolean; sada?: () => number } = {}) {
    this.#smijeTekst = o.smijeTekst ?? (() => true);
    this.#sada = o.sada ?? Date.now;
    const b = this.#b = new DatabaseSync(put);
    b.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA cache_size = -65536;
      CREATE TABLE IF NOT EXISTS stranica (id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, zbroj BLOB NOT NULL, rijeci INTEGER NOT NULL, vidjeno INTEGER NOT NULL, tekst BLOB) STRICT;
      CREATE TABLE IF NOT EXISTS otisak (h INTEGER NOT NULL, s INTEGER NOT NULL, PRIMARY KEY (h, s)) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS upit (k BLOB PRIMARY KEY, kad INTEGER NOT NULL, adrese TEXT NOT NULL) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS verzija (s INTEGER NOT NULL, od INTEGER NOT NULL, do INTEGER NOT NULL, zbroj BLOB NOT NULL, rijeci INTEGER NOT NULL) STRICT;
      CREATE INDEX IF NOT EXISTS verzija_s ON verzija (s);`);
    // Datoteke iz ranijih inacica nemaju ova tri stupca.
    const stupci = new Set((b.prepare("SELECT name FROM pragma_table_info('stranica')").all() as { name: string }[]).map((x) => x.name));
    for (const [s, t] of [["od", "INTEGER"], ["povuceno", "INTEGER"], ["naslov", "TEXT"]]) if (!stupci.has(s)) b.exec(`ALTER TABLE stranica ADD COLUMN ${s} ${t}`);
    this.#u = {
      stranica: b.prepare("SELECT id, zbroj, povuceno, tekst IS NOT NULL AS imaTekst FROM stranica WHERE url = ?"),
      novaStranica: b.prepare("INSERT INTO stranica (url, zbroj, rijeci, vidjeno, od, tekst, naslov) VALUES (?, ?, ?, ?4, ?4, ?5, ?6) ON CONFLICT (url) DO UPDATE SET zbroj = excluded.zbroj, rijeci = excluded.rijeci, vidjeno = excluded.vidjeno, od = CASE WHEN zbroj = excluded.zbroj THEN od ELSE excluded.od END, povuceno = NULL, tekst = excluded.tekst, naslov = coalesce(excluded.naslov, naslov) RETURNING id"),
      brisi: b.prepare("DELETE FROM otisak WHERE s = ?"),
      otisak: b.prepare("INSERT OR IGNORE INTO otisak (h, s) VALUES (?, ?)"),
      traziOtisak: b.prepare(`SELECT s FROM otisak WHERE h = ? LIMIT ${CEST + 1}`),
      adresa: b.prepare("SELECT url FROM stranica WHERE id = ?"),
      vidi: b.prepare("UPDATE stranica SET vidjeno = ?, naslov = coalesce(?, naslov) WHERE id = ?"),
      verzija: b.prepare("INSERT INTO verzija (s, od, do, zbroj, rijeci) SELECT id, coalesce(od, vidjeno), vidjeno, zbroj, rijeci FROM stranica WHERE id = ?"),
      povuci: b.prepare("UPDATE stranica SET povuceno = ?, tekst = NULL WHERE id = ? AND povuceno IS NULL"),
      tekst: b.prepare("SELECT tekst, vidjeno, naslov FROM stranica WHERE url = ?"),
      dopuni: b.prepare("UPDATE stranica SET tekst = ? WHERE id = ?"),
      upit: b.prepare("SELECT adrese FROM upit WHERE k = ? AND kad > ?"),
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
      const o: number[] = this.#skupa = [];
      try { radi(); } finally { this.#skupa = null; }
      // Otisak ima 32 bita, a redni broj stranice stane u preostalih 21.
      for (const x of Float64Array.from(o).sort()) this.#u.otisak.run(Math.floor(x / STRANICA), x % STRANICA);
    });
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
      if (stara) { if (!ista) this.#u.verzija.run(stara.id); this.#u.brisi.run(stara.id); }
      const { id } = this.#u.novaStranica.get(url, z, normalizeWords(tekst).length, this.#sada(), stisnut, naslov ?? null) as { id: number };
      // Redom po otisku: susjedni upisi padaju na iste listove stabla.
      const h = Uint32Array.from(brziOtisci(tekst, N, W), (o) => o.hash).sort();
      if (this.#skupa && id < STRANICA) for (const x of h) this.#skupa.push(x * STRANICA + id);
      else for (const x of h) this.#u.otisak.run(x, id);
    });
  }

  /** Stranica koja je uklonjena s interneta vise se ne nudi kao izvor; ostaju adresa i datum. Kad se vrati, ponovno se upisuje. */
  povuci(url: string): void {
    const s = this.#u.stranica.get(url) as { id: number } | undefined;
    if (!s) return;
    this.#transakcija(() => { this.#u.povuci.run(this.#sada(), s.id); this.#u.brisi.run(s.id); });
  }
  /** Prijasnje verzije redom i vrijeme uklanjanja, ako je stranica uklonjena. */
  povijest(url: string): { verzije: { od: number; do: number; rijeci: number }[]; povuceno: number | null } | undefined {
    const s = this.#u.stranica.get(url) as { id: number; povuceno: number | null } | undefined;
    return s && { verzije: (this.#b.prepare("SELECT od, do, rijeci FROM verzija WHERE s = ? ORDER BY rowid").all(s.id) as { od: number; do: number; rijeci: number }[]).map((v) => ({ ...v })), povuceno: s.povuceno };
  }

  /** Poznate stranice koje dijele nizove s radom, najvise pogodaka prvo. Opce fraze (vise od 200 stranica) ne broje se. */
  kandidati(rad: string, najvise = 30): Pogodak[] {
    const broj = new Map<number, number>();
    for (const h of new Set(brziNgramHashovi(normalizeWords(rad), N))) {
      const s = this.#u.traziOtisak.all(h) as { s: number }[];
      if (s.length <= CEST) for (const x of s) broj.set(x.s, (broj.get(x.s) ?? 0) + 1);
    }
    return [...broj].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, najvise)
      .map(([id, pogodaka]) => ({ url: (this.#u.adresa.get(id) as { url: string }).url, pogodaka }));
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

  stanje(): { stranica: number; sTekstom: number; promjena: number; povuceno: number; rijeci: number; otisaka: number; upita: number; bajtova: number } {
    const jedan = (q: string) => Object.values(this.#b.prepare(q).get()!)[0] as number;
    return { stranica: jedan("SELECT count(*) FROM stranica"), sTekstom: jedan("SELECT count(tekst) FROM stranica"), promjena: jedan("SELECT count(*) FROM verzija"), povuceno: jedan("SELECT count(povuceno) FROM stranica"), rijeci: jedan("SELECT coalesce(sum(rijeci), 0) FROM stranica"), otisaka: jedan("SELECT count(*) FROM otisak"), upita: jedan("SELECT count(*) FROM upit"),
      bajtova: jedan("SELECT page_count * page_size FROM pragma_page_count(), pragma_page_size()") };
  }
  zatvori(): void { this.#b.close(); }
}
