// Ulaz za glavnu Ducturu. Poziva ga samo njezin posluzitelj, s dogovorenom tajnom: on je vec provjerio
// prijavu i odnos, a uz svaki poziv salje i rad. Rad i procitane stranice ostaju samo u memoriji i istjecu.
import { createHash, timingSafeEqual } from "node:crypto";
import type { Pool } from "pg";
import type { Kljucevi } from "../baza/kljuc.ts";
import { uTransakciji } from "../baza/pg-zbirka.ts";
import { GRANICE } from "../citanje/rad.ts";
import { type Crossref, dopuniCrossrefom } from "../crossref.ts";
import type { StavkaLiterature } from "../agent/literatura.ts";
import { type PopisRadova, type ProvjeraLiterature, provjeriLiteraturu, stavkeLiterature } from "../popis-radova.ts";
import { napraviApi } from "./api.ts";
import type { Akter, Domacin, KljucKopija, Odnos, RadZaProvjeru, WebKopije } from "./domacin.ts";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const IZVOR = /^[0-9a-f]{16}$/;
const NAJVISE_RADOVA = 200;
const ROK_MS = 2 * 3_600_000;
const NAJVISE_TIJELA = Math.ceil(GRANICE.bajtova * 4 / 3) + 4096;

interface Poziv extends Akter { odnos: Odnos["odnos"]; predan: boolean; radId: string; datoteka: Uint8Array; izvor?: string; dio?: string }

/** Zapisi istjecu, a kad ih je previse, najstariji ispada. */
class Memorija<T> {
  readonly #m = new Map<string, { x: T; do: number }>();
  readonly #sat: () => number;
  constructor(sat: () => number) { this.#sat = sat; }
  stavi(k: string, x: T): void {
    this.#ocisti();
    this.#m.delete(k);
    this.#m.set(k, { x, do: this.#sat() + ROK_MS });
    while (this.#m.size > NAJVISE_RADOVA) this.#m.delete(this.#m.keys().next().value!);
  }
  uzmi(k: string): T | null { this.#ocisti(); return this.#m.get(k)?.x ?? null; }
  #ocisti(): void { for (const [k, v] of this.#m) if (v.do <= this.#sat()) this.#m.delete(k); }
}

export class UgradjeniDomacin implements Domacin {
  readonly #pozivi = new WeakMap<Request, Poziv>();
  readonly #radovi: Memorija<Uint8Array>;
  readonly #kopije: Memorija<WebKopije>;
  readonly #izvori: Pick<Domacin, "tekstIzvora" | "izvornik"> | null;
  readonly webKopije = {
    spremi: async (k: KljucKopija, x: WebKopije) => this.#kopije.stavi(kopija(k), x),
    citaj: async (k: KljucKopija) => this.#kopije.uzmi(kopija(k)),
  };
  constructor(izvori: Pick<Domacin, "tekstIzvora" | "izvornik"> | null = null, sat: () => number = Date.now) {
    this.#izvori = izvori; this.#radovi = new Memorija(sat); this.#kopije = new Memorija(sat);
  }
  primi(z: Request, p: Poziv): void { this.#pozivi.set(z, p); this.#radovi.stavi(`${p.ustanovaId}/${p.radId}`, p.datoteka); }
  async akter(z: Request): Promise<Akter | null> { return this.#pozivi.get(z) ?? null; }
  /** Odnos je utvrdio pozivatelj i vrijedi samo za rad iz istog poziva. */
  async odnos(a: Akter, radId: string): Promise<Odnos | null> {
    const p = a as Poziv;
    return p.radId === radId ? { odnos: p.odnos, predan: p.predan } : null;
  }
  async rad(ustanovaId: string, radId: string): Promise<RadZaProvjeru | null> {
    const datoteka = this.#radovi.uzmi(`${ustanovaId}/${radId}`);
    // Bez vremena predaje rad nikad ne ulazi u zbirku, pa se s njim ne usporedjuju drugi radovi (D-260, t. 5).
    return datoteka && { datoteka, studentId: "00000000-0000-4000-8000-000000000000", kolegij: "", akademskaGodina: "", predano: null };
  }
  async tekstIzvora(...a: Parameters<Domacin["tekstIzvora"]>) { return this.#izvori?.tekstIzvora(...a) ?? null; }
  async izvornik(...a: Parameters<Domacin["izvornik"]>) { return this.#izvori?.izvornik(...a) ?? null; }
}
const kopija = (k: KljucKopija) => JSON.stringify([k.ustanovaId, k.radId, k.prijePredaje]);

const greska = (status: number, kod: string) => Response.json({ greska: kod }, { status, headers: { "cache-control": "no-store" } });

/**
 * POST /ugradnja/v1/{stanje|provjera|izvor}. "stanje" vraca izvjestaj ili `{ stanje: "nema" }` i nista ne pokrece,
 * uz izvjestaj ide i "literatura": navedeni radovi pronadjeni u popisu, ili null kad popisa nema ili ne odgovara,
 * a strani se radovi (Crossref) dopunjuju u pozadini samo kad je za rad ukljucena pretraga interneta,
 * "provjera" pokrece novu, a "izvor" vraca procitanu stranicu ili PDF s crvenom oznakom.
 */
export function napraviUgradnju(pool: Pool, kljucevi: Kljucevi, domacin: UgradjeniDomacin, tajna: string, popis: PopisRadova | null = null, crossref: Crossref | null = null): (z: Request) => Promise<Response> {
  if (tajna.length < 32) throw new Error("Tajna ugradnje mora imati barem 32 znaka.");
  const api = napraviApi(pool, kljucevi, domacin), sazetak = (x: string) => createHash("sha256").update(x).digest(), ocekivano = sazetak(`Bearer ${tajna}`);
  const literature = new Memorija<ProvjeraLiterature>(Date.now);
  // Klijent pita iznova dok pretraga interneta traje, a tekst je isti, pa se popis pita jednom.
  const literatura = async (tekst: string, internet: boolean): Promise<ProvjeraLiterature | null> => {
    const k = sazetak(tekst).toString("hex");
    let prvi = literature.uzmi(k);
    if (!prvi && popis) {
      // Bez popisa izvjestaj i dalje vrijedi.
      try { prvi = await provjeriLiteraturu(tekst, popis); literature.stavi(k, prvi); } catch { prvi = null; }
    }
    if (!crossref || !internet) return prvi;
    const kStrani = `${k}/strani`, prije = literature.uzmi(kStrani);
    if (prije) return prije;
    const zasad: ProvjeraLiterature = { ...(prvi ?? { stavki: stavkeLiterature(tekst).length, nadeno: [] }), strani: "traje" };
    literature.stavi(kStrani, zasad);
    void dopuniCrossrefom(tekst, prvi, crossref).catch((): ProvjeraLiterature => ({ ...zasad, strani: "nepotpuno" })).then((l) => literature.stavi(kStrani, l));
    return zasad;
  };
  return async (z) => {
    if (!timingSafeEqual(sazetak(z.headers.get("authorization") ?? ""), ocekivano)) return greska(401, "potrebna-tajna");
    const radnja = /^\/ugradnja\/v1\/(stanje|provjera|izvor)$/.exec(new URL(z.url).pathname)?.[1];
    if (z.method !== "POST" || !radnja) return greska(404, "nije-pronadeno");
    const p = procitajPoziv(await z.text());
    if (!p || (radnja === "izvor" && !p.izvor)) return greska(400, "neispravan-zahtjev");
    const zovi = (metoda: string, put: string, tijelo?: unknown) => {
      const r = new Request(`http://ugradnja/api/v1/podudarnost/provjere${put}`, { method: metoda, signal: z.signal,
        ...(tijelo ? { body: JSON.stringify(tijelo), headers: { "content-type": "application/json" } } : {}) });
      domacin.primi(r, p);
      return api(r);
    };
    if (radnja === "provjera") {
      // Usporedba s drugim radovima ostaje iskljucena; rok vrijedi samo za zapis provjere.
      await pool.query("insert into podudarnost.ustanove (ustanova_id, rok_dana, usporedba_radova) values ($1, 30, false) on conflict do nothing", [p.ustanovaId]);
      return zovi("POST", "", { radId: p.radId });
    }
    const [t] = await uTransakciji(pool, "podudarnost_api", p.ustanovaId, async (c) =>
      (await c.query("select id from podudarnost.provjere where rad_id = $1 and prije_predaje = $2", [p.radId, !p.predan])).rows as { id: string }[]);
    if (!t) return radnja === "stanje" ? Response.json({ stanje: "nema" }, { headers: { "cache-control": "no-store" } }) : greska(404, "nije-pronadeno");
    if (radnja === "stanje") {
      const o = await zovi("GET", `/${t.id}`), x = o.ok ? await o.clone().json() as { tekst?: unknown; izvjestaj?: unknown; web?: { dohvat?: StavkaLiterature[] } | null } : {};
      if (!x.izvjestaj || typeof x.tekst !== "string") return o;
      const l = await literatura(x.tekst, x.web != null), dohvat = x.web?.dohvat;
      return Response.json({ ...x, literatura: dohvat ? { ...(l ?? { stavki: dohvat.length, nadeno: [] }), dohvat } : l }, { headers: { "cache-control": "no-store" } });
    }
    return zovi("GET", `/${t.id}/original/${p.izvor}?dio=${p.dio ?? "stranica"}`);
  };
}

function procitajPoziv(t: string): Poziv | null {
  if (t.length > NAJVISE_TIJELA) return null;
  let x: Record<string, unknown>;
  try { x = JSON.parse(t); } catch { return null; }
  if (x === null || typeof x !== "object") return null;
  const { ustanovaId, osobaId, odnos, predan, radId, datoteka, izvor, dio } = x;
  const tekst = (y: unknown): y is string => typeof y === "string";
  if (!tekst(ustanovaId) || !UUID.test(ustanovaId) || !tekst(osobaId) || !UUID.test(osobaId) || (odnos !== "autor" && odnos !== "nastavnik")
    || typeof predan !== "boolean" || !tekst(radId) || radId === "" || radId.length > 500 || !tekst(datoteka) || datoteka === ""
    || (izvor !== undefined && (!tekst(izvor) || !IZVOR.test(izvor))) || (dio !== undefined && dio !== "pdf" && dio !== "stranica")) return null;
  return { ustanovaId, osobaId, odnos, predan, radId, datoteka: Buffer.from(datoteka, "base64"), izvor, dio };
}
