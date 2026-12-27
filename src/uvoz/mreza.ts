// Pristojan dohvat: robots.txt prije prvog zahtjeva, pauza izmedju zahtjeva na
// isti host i trajno odustajanje od hosta koji odbije. Zastita se ne zaobilazi.
import { parseRobots, type RobotsPravila } from "../baza-javnih.ts";

export const NAJMANJA_PAUZA_S = 5;
/** Sucelja namijenjena programima: OpenAIRE u zaglavlju odgovora dopusta 7200 upita na sat, a OpenAlex vise upita u sekundi. */
const SUCELJA: Record<string, number> = { "api.openalex.org": 0.2, "api.openaire.eu": 0.5 };
/** Host koji trazi duzu pauzu se ne koristi; pauza se nikad ne skracuje. */
export const NAJVECA_PAUZA_S = 3600;
/** Posluzitelj koji s 429 ili 503 kaze kad se vratiti dobije jos jedan zahtjev, ali samo jednom i tek nakon te pauze. */
const NAJDULJI_POVRATAK_S = 60, POVRATAK_SUCELJA_S = 10, POKUSAJA_SUCELJA = 3;
const NAJVISE_BAJTOVA = 60_000_000;
const AGENT = "podudarnost-uvoz";

/** Bez statusa je odbijanje; status od 500 navise znaci da posluzitelj ne radi. */
export class HostOdbio extends Error { readonly status?: number; constructor(poruka: string, status?: number) { super(poruka); this.status = status; } }
export class OdgovorGreska extends Error { readonly status: number; constructor(status: number) { super(`odgovor ${status}`); this.status = status; } }
export const nemaStranice = (g: unknown): boolean => g instanceof OdgovorGreska && (g.status === 404 || g.status === 410);
/** Stranica je nestala ili posluzitelj ne radi. Odbijanje (401, 403, 418, 429) i robots.txt nisu nedostupnost, pa se ne zaobilaze. */
export const nedostupna = (g: unknown): boolean => nemaStranice(g) || ((g instanceof OdgovorGreska || g instanceof HostOdbio) && (g.status ?? 0) >= 500)
  || (g instanceof TypeError && g.message === "fetch failed") || (g as Error)?.name === "TimeoutError";
export class RobotsZabranjuje extends Error {}

export interface OkolinaMreze {
  fetch: (url: string, o: { headers: Record<string, string>; redirect: "manual"; signal: AbortSignal }) => Promise<Response>;
  sada: () => number;
  cekaj: (ms: number) => Promise<void>;
}
const stvarna: OkolinaMreze = { fetch: (u, o) => fetch(u, o), sada: Date.now, cekaj: (ms) => new Promise((r) => setTimeout(r, ms)) };

export class PristojnaMreza {
  #o: OkolinaMreze;
  #hostovi = new Map<string, { pravila: RobotsPravila | null; slobodan: number; odbio: boolean; status?: number; cekanja?: number }>();
  #red: Promise<unknown> = Promise.resolve();
  constructor(o: OkolinaMreze = stvarna) { this.#o = o; }

  /** Jedan po jedan zahtjev, ukupno, da se pauza ne moze preskociti usporedno. */
  dohvati(url: string): Promise<Uint8Array> {
    const r = this.#red.then(() => this.#dohvati(url, 5));
    this.#red = r.catch(() => {});
    return r;
  }

  async #dohvati(url: string, skokova: number): Promise<Uint8Array> {
    const u = new URL(url);
    if (u.protocol !== "https:") throw new Error("dopusten je samo https");
    let h = this.#hostovi.get(u.host);
    if (!h) {
      this.#hostovi.set(u.host, h = { pravila: null, slobodan: 0, odbio: false });
      const r = await this.#robots(u.host, h).catch((g) => { h!.status = 599; throw g; });
      // Bez robots.txt nema zabrane; ako je nedostupan iz drugog razloga, ne zna se.
      if (r.ok) h.pravila = parseRobots(new TextDecoder().decode(await tijelo(r)), AGENT);
      else if (r.status === 404 || r.status === 410) h.pravila = parseRobots("");
      else { h.odbio = true; h.status = r.status; }
      const trazi = h.pravila?.crawlDelaySekunde ?? 0;
      if (trazi > NAJVECA_PAUZA_S) h.odbio = true;
      // Pauza vrijedi i za prvi zahtjev nakon robots.txt.
      h.slobodan += Math.max(0, trazi - (SUCELJA[u.host] ?? NAJMANJA_PAUZA_S)) * 1000;
    }
    if (h.odbio || !h.pravila) throw new HostOdbio(u.host, h.status);
    if (!h.pravila.dopusteno(u.pathname + u.search)) throw new RobotsZabranjuje(url);
    let r = await this.#zahtjev(url, h, u.host);
    // Sucelje za programe cesto ne kaze koliko cekati, a 429 mu je prolazan: ceka se svaki put dulje, najvise tri puta.
    const sucelje = u.host in SUCELJA;
    while (r.status === 429 || r.status === 503) {
      const n = h.cekanja ?? 0, povratak = Number(r.headers.get("retry-after") ?? (r.status === 429 && sucelje ? POVRATAK_SUCELJA_S * 2 ** n : NaN));
      if (n >= (sucelje ? POKUSAJA_SUCELJA : 1) || !(povratak > 0 && povratak <= NAJDULJI_POVRATAK_S)) break;
      h.cekanja = n + 1; h.slobodan = Math.max(h.slobodan, this.#o.sada() + povratak * 1000);
      await r.body?.cancel();
      r = await this.#zahtjev(url, h, u.host);
    }
    const cilj = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && cilj) {
      if (skokova === 0) throw new Error("previse preusmjeravanja");
      return this.#dohvati(new URL(cilj, url).href, skokova - 1);
    }
    if ([401, 403, 418, 429, 503].includes(r.status)) { h.odbio = true; h.status = r.status; throw new HostOdbio(`${u.host}: ${r.status}`, r.status); }
    if (!r.ok) throw new OdgovorGreska(r.status);
    // Sucelje je opet odgovorilo, pa se sljedece cekanje broji ispocetka.
    if (sucelje) h.cekanja = 0;
    return tijelo(r);
  }

  /** Preusmjeren robots.txt vrijedi za polazni host (RFC 9309, 2.3.1.2); tako ga objavljuje doi.org. */
  async #robots(host: string, h: { pravila: RobotsPravila | null; slobodan: number }): Promise<Response> {
    let url = `https://${host}/robots.txt`;
    for (let skokova = 5; ; skokova--) {
      const r = await this.#zahtjev(url, h, host), cilj = r.headers.get("location");
      if (r.status < 300 || r.status >= 400 || !cilj || skokova === 0) return r;
      const novi = new URL(cilj, url);
      if (novi.protocol !== "https:") return r;
      url = novi.href;
    }
  }

  async #zahtjev(url: string, h: { pravila: RobotsPravila | null; slobodan: number }, host: string): Promise<Response> {
    const ms = h.slobodan - this.#o.sada();
    if (ms > 0) await this.#o.cekaj(ms);
    try {
      return await this.#o.fetch(url, { headers: { "user-agent": `${AGENT}/0.1` }, redirect: "manual", signal: AbortSignal.timeout(60_000) });
    } finally {
      const pauza = Math.max(SUCELJA[host] ?? NAJMANJA_PAUZA_S, h.pravila?.crawlDelaySekunde ?? 0);
      h.slobodan = this.#o.sada() + pauza * 1000;
    }
  }
}

async function tijelo(r: Response): Promise<Uint8Array> {
  const dijelovi: Uint8Array[] = [];
  let n = 0;
  for await (const d of r.body ?? []) {
    if ((n += d.length) > NAJVISE_BAJTOVA) throw new Error("prevelika datoteka");
    dijelovi.push(d);
  }
  return Buffer.concat(dijelovi);
}
