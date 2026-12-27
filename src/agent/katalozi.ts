// Hrcak i Dabar za bazu agenta. Iz otvorenih kataloga (OAI-PMH) uzima naslove i sazetke svih radova, a puni tekst samo
// s Hrcka. Repozitoriji Dabra traze potvrdu da datoteku preuzima covjek, pa se njihove datoteke ovdje ne diraju (docs/27).
// Uz svaki zapis pise licenca kad je izricita: zbirka servisa prima samo slobodne licence, i to pravilo ostaje.
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { dozvolaIzvora } from "../uvoz/dozvola.ts";
import { citajKatalog, KATALOZI, KatalogGreska, type Katalog } from "../uvoz/katalog.ts";
import { HostOdbio, nedostupna, type PristojnaMreza } from "../uvoz/mreza.ts";
import { adreseTeksta } from "../uvoz/uvoz.ts";
import type { JavniIzvor as OaiZapis } from "../javni.ts";
import type { RadPopisa } from "../popis-radova.ts";
import { Citac } from "./citac.ts";

const NAJMANJE_RIJECI = 30;
type Mreza = (host: string) => Pick<PristojnaMreza, "dohvati">;
export interface Spremnik { zapamti(url: string, tekst: string, naslov?: string, licenca?: string): void }
interface Stanje { nastavak: string | null; od: string | null; zadnji: string | null; ukupno: number | null; razlog: string | null }

/** Napredak je u istoj datoteci kao red skupljaca, pa se prekinut posao nastavlja. */
export class RedKataloga {
  #b: DatabaseSync;
  #u: Record<"stanje" | "spremi" | "zapis" | "promjena" | "datoteka" | "iduca" | "gotova" | "razlog", StatementSync>;
  constructor(put = ":memory:") {
    const b = this.#b = new DatabaseSync(put);
    b.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS katalog (ime TEXT PRIMARY KEY, nastavak TEXT, od TEXT, zadnji TEXT, ukupno INTEGER, razlog TEXT) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS rad (oznaka TEXT PRIMARY KEY, promijenjen TEXT NOT NULL) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS datoteka (id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, naslov TEXT, licenca TEXT, ishod TEXT) STRICT;
      CREATE INDEX IF NOT EXISTS datoteka_ceka ON datoteka (id) WHERE ishod IS NULL;`);
    this.#u = {
      stanje: b.prepare("SELECT nastavak, od, zadnji, ukupno, razlog FROM katalog WHERE ime = ?"),
      spremi: b.prepare("INSERT INTO katalog (ime, nastavak, od, zadnji, ukupno) VALUES (?, ?, ?, ?, ?) ON CONFLICT (ime) DO UPDATE SET nastavak = excluded.nastavak, od = excluded.od, zadnji = excluded.zadnji, ukupno = excluded.ukupno"),
      razlog: b.prepare("INSERT INTO katalog (ime, razlog) VALUES (?, ?) ON CONFLICT (ime) DO UPDATE SET razlog = excluded.razlog"),
      zapis: b.prepare("SELECT promijenjen FROM rad WHERE oznaka = ?"),
      promjena: b.prepare("INSERT INTO rad (oznaka, promijenjen) VALUES (?, ?) ON CONFLICT (oznaka) DO UPDATE SET promijenjen = excluded.promijenjen"),
      datoteka: b.prepare("INSERT OR IGNORE INTO datoteka (url, naslov, licenca) VALUES (?, ?, ?)"),
      // Najnoviji radovi prvi: njih je student vjerojatnije koristio.
      iduca: b.prepare("SELECT id, url, naslov, licenca FROM datoteka WHERE ishod IS NULL ORDER BY id DESC LIMIT 1"),
      gotova: b.prepare("UPDATE datoteka SET ishod = ? WHERE id = ?"),
    };
  }
  stanje(k: Katalog): Stanje { return (this.#u.stanje.get(k) as Stanje | undefined) ?? { nastavak: null, od: null, zadnji: null, ukupno: null, razlog: null }; }
  spremi(k: Katalog, s: Omit<Stanje, "razlog">): void { this.#u.spremi.run(k, s.nastavak, s.od, s.zadnji, s.ukupno); }
  odbio(k: Katalog, razlog: string): void { this.#u.razlog.run(k, razlog.slice(0, 200)); }
  /** Novi, prazan popis radova trazi jos jedan prolaz kataloga; spremljeni se sazetci pritom ne spremaju ponovno. */
  ispocetka(): void { this.#b.exec("UPDATE katalog SET nastavak = NULL, od = NULL, zadnji = NULL"); }
  /** Laz kad je ista inacica zapisa vec spremljena. */
  nov(oznaka: string, promijenjen: string): boolean { return (this.#u.zapis.get(oznaka) as { promijenjen: string } | undefined)?.promijenjen !== promijenjen; }
  zabiljezi(oznaka: string, promijenjen: string): void { this.#u.promjena.run(oznaka, promijenjen); }
  datoteka(url: string, naslov: string, licenca?: string): void { this.#u.datoteka.run(url, naslov.slice(0, 200), licenca ?? null); }
  iduca(): { id: number; url: string; naslov: string | null; licenca: string | null } | undefined { return this.#u.iduca.get() as { id: number; url: string; naslov: string | null; licenca: string | null } | undefined; }
  gotova(id: number, ishod: "spremljeno" | "greska"): void { this.#u.gotova.run(ishod, id); }
  imaTekst(url: string): boolean { return this.#b.prepare("SELECT 1 FROM datoteka WHERE url = ? AND ishod = 'spremljeno'").get(url) !== undefined; }
  /** Osoba je tekst preuzela sama, pa ga skupljac vise ne trazi. */
  preuzeto(url: string): void { this.#b.prepare("INSERT INTO datoteka (url, ishod) VALUES (?, 'spremljeno') ON CONFLICT (url) DO UPDATE SET ishod = 'spremljeno'").run(url); }
  skupa(radi: () => void): void { this.#b.exec("BEGIN"); try { radi(); this.#b.exec("COMMIT"); } catch (g) { this.#b.exec("ROLLBACK"); throw g; } }
  brojke(): { hrcak: number; dabar: number; tekstova: number; ceka: number } {
    const n = (q: string) => (this.#b.prepare(q).get() as { n: number }).n;
    return { hrcak: n("SELECT count(*) AS n FROM rad WHERE oznaka >= 'oai:hrcak' AND oznaka < 'oai:hrcal'"), dabar: n("SELECT count(*) AS n FROM rad WHERE oznaka >= 'oai:dabar' AND oznaka < 'oai:dabas'"),
      tekstova: n("SELECT count(*) AS n FROM datoteka WHERE ishod = 'spremljeno'"), ceka: n("SELECT count(*) AS n FROM datoteka WHERE ishod IS NULL") };
  }
  zatvori(): void { this.#b.close(); }
}

/** Stranica rada: na Hrcku iz zapisa, na Dabru adresa objekta u repozitoriju, a bez nje trajna oznaka URN. */
export function adresaRada(z: OaiZapis): string | undefined {
  const hrcak = z.identifikatori?.find((x) => /^https:\/\/hrcak\.srce\.hr\/\d+$/.test(x));
  if (hrcak) return hrcak;
  const datoteka = adreseTeksta(z).find((x) => x.endsWith("/FILE0")), urn = z.identifikatori?.find((x) => /^urn:nbn:hr:\d+:\d+$/.test(x));
  return datoteka ? datoteka.slice(0, -"/FILE0".length) : urn && `https://urn.nsk.hr/${urn}`;
}

export interface OpcijeKataloga { red: RedKataloga; spremnik: Spremnik; mreza: Mreza; stani: () => boolean; /** Popis za provjeru literature. */ popis?: { dodaj(radovi: Iterable<RadPopisa>): void }; danas?: () => string }

export async function skupiKatalog(k: Katalog, { red, spremnik, mreza, stani, popis, danas = () => new Date().toISOString().slice(0, 10) }: OpcijeKataloga): Promise<void> {
  const host = new URL(KATALOZI[k]).host;
  // Katalog koji nas je odbio ne dira se ponovno.
  if (red.stanje(k).razlog) return;

  const spremi = (z: OaiZapis) => {
    const promijenjen = z.promijenjen ?? "", url = adresaRada(z);
    if (!url || !red.nov(z.identifikator, promijenjen)) return;
    const naslovi = z.naslovi?.map((n) => n.tekst) ?? [z.naslov], tekst = [...naslovi, ...(z.opisi ?? [z.sazetak ?? ""])].join("\n").trim();
    const d = dozvolaIzvora(z.prava ?? []), licenca = d.ok ? d.licenca : undefined;
    if (tekst.split(/\s+/).length >= NAJMANJE_RIJECI) spremnik.zapamti(url, tekst, z.naslov, licenca);
    if (k === "hrcak" && !(d.ok === false && d.razlog === "zatvoren-pristup")) for (const a of adreseTeksta(z)) red.datoteka(a, z.naslov, licenca);
    red.zabiljezi(z.identifikator, promijenjen);
  };

  async function katalog(): Promise<void> {
    for (let pokusaja = 0; ; pokusaja++) {
      const s = red.stanje(k), od = s.od ?? undefined;
      // Prolaz je gotov kad nema nastavka, a `od` je dan kad je zapoceo; novi trazi samo promjene od tada.
      if (!s.nastavak && od === danas()) return;
      const pocetak = s.nastavak ? undefined : danas();
      let zadnji = s.zadnji, dan = pocetak ?? s.zadnji?.split("|")[1] ?? danas();
      try {
        for await (const str of citajKatalog(k, { dohvati: (u) => mreza(host).dohvati(u) }, { od, nastavak: s.nastavak ?? undefined })) {
          popis?.dodaj(str.zapisi.flatMap((z) => { const url = adresaRada(z); return url && z.naslov ? [{ naslov: z.naslov, autori: (z.autori ?? []).join("; "), godina: /^\d{4}/.test(z.izdano ?? "") ? Number(z.izdano!.slice(0, 4)) : undefined, url }] : []; }));
          red.skupa(() => {
            for (const z of str.zapisi) spremi(z);
            zadnji = `${str.zapisi.at(-1)?.promijenjen?.slice(0, 10) ?? zadnji?.split("|")[0] ?? ""}|${dan}`;
            red.spremi(k, { nastavak: str.nastavak ?? null, od: str.nastavak ? s.od : dan, zadnji, ukupno: s.ukupno ?? str.ukupno ?? null });
          });
          if (stani()) return;
        }
        if (red.stanje(k).nastavak === null) { red.spremi(k, { ...red.stanje(k), od: dan }); return; }
      } catch (g) {
        // Oznaka nastavka vrijedi jedan dan. Zapisi idu po danu promjene, pa se nastavlja od zadnjeg videnog dana.
        if (!(g instanceof KatalogGreska) || g.message !== "badResumptionToken" || pokusaja > 0) throw g;
        const v = red.stanje(k);
        red.spremi(k, { ...v, nastavak: null, od: v.zadnji?.split("|")[0] || null });
      }
    }
  }

  try {
    await katalog();
    const citac = new Citac(mreza);
    for (let kvarova = 0; k === "hrcak" && !stani();) {
      const d = red.iduca();
      if (!d) return;
      try {
        const tekst = await citac.tekst(d.url);
        spremnik.zapamti(d.url, tekst, d.naslov ?? undefined, d.licenca ?? undefined);
        red.gotova(d.id, "spremljeno");
        kvarova = 0;
      } catch (g) {
        if (g instanceof HostOdbio) throw g;
        // Kad posluzitelj ne radi, clanak se ne otpisuje.
        if (nedostupna(g) && !/ (?:404|410)$/.test((g as Error).message)) { if (++kvarova >= 5) return; continue; }
        red.gotova(d.id, "greska");
      } finally { citac.pusti(d.url); citac.naslovi.delete(d.url); }
    }
  } catch (g) {
    if (g instanceof HostOdbio && !nedostupna(g)) red.odbio(k, g.message);
    throw g;
  }
}
