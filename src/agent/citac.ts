// Otvaranje stranica za vise agenata odjednom: razliciti hostovi idu usporedno,
// isti host jedan po jedan uz robots.txt i pauzu, a ista adresa samo jednom.
import { isIP } from "node:net";

import { procitajRad, type ProcitanRad } from "../citanje/index.ts";
import { nedostupna, PristojnaMreza } from "../uvoz/mreza.ts";
import type { Arhiva } from "./arhiva.ts";
import { tekstIzHtmla } from "./html.ts";
import type { ProcitanPdf } from "./izvjestaj.ts";
import { datotekaDabra } from "./otvoreni.ts";

export { tekstIzHtmla };

function dekodiraj(b: Uint8Array): string {
  const kodna = /charset=["']?([\w-]+)/i.exec(Buffer.from(b.subarray(0, 2048)).toString("latin1"))?.[1] ?? "utf-8";
  try { return new TextDecoder(kodna).decode(b); } catch { return new TextDecoder().decode(b); }
}
/** Agent otvara adrese iz tudjih rezultata, pa unutarnja mreza ostaje nedostupna. */
export function javnaAdresa(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const u = new URL(url), h = u.hostname.replace(/^\[|\]$/g, "");
  return u.protocol === "https:" && !u.port && !u.username && !isIP(h) && h.includes(".") && !/\.(?:local|internal|localhost|lan)$/.test(h);
}

export class Citac {
  #mreze = new Map<string, PristojnaMreza>();
  #uTijeku = new Map<string, Promise<string>>();
  readonly naslovi = new Map<string, string>();
  /** PDF-ovi procitanih adresa, za oznacenu kopiju. Adresa bez nalaza pusta se s `pusti`. */
  readonly pdf = new Map<string, ProcitanPdf>();
  /** HTML procitanih stranica, za kopiju s istim izgledom. */
  readonly html = new Map<string, string>();
  pusti = (url: string): void => { this.pdf.delete(url); this.html.delete(url); };
  otvoreno = 0;
  #nova: (host: string) => Pick<PristojnaMreza, "dohvati">;
  #arhiva?: Pick<Arhiva, "dohvati">;
  /** S arhivom se nestala stranica cita iz javne snimke, a naslov to kaze. */
  constructor(nova: (host: string) => Pick<PristojnaMreza, "dohvati"> = () => new PristojnaMreza(), arhiva?: Pick<Arhiva, "dohvati">) { this.#nova = nova; this.#arhiva = arhiva; }

  bajtovi = (url: string): Promise<Uint8Array> => {
    if (!javnaAdresa(url)) return Promise.reject(new Error("adresa nije javna"));
    if (datotekaDabra(url)) return Promise.reject(new Error("datoteka iz Dabra se ne preuzima"));
    const h = new URL(url).host;
    if (!this.#mreze.has(h)) this.#mreze.set(h, this.#nova(h) as PristojnaMreza);
    return this.#mreze.get(h)!.dohvati(url);
  };
  tekst = (url: string): Promise<string> => {
    let p = this.#uTijeku.get(url);
    if (!p) { this.#uTijeku.set(url, p = this.#procitaj(url)); p.finally(() => this.#uTijeku.delete(url)).catch(() => {}); }
    return p;
  };
  async #procitaj(url: string): Promise<string> {
    let b: Uint8Array;
    try { b = await this.bajtovi(url); } catch (g) {
      const s = nedostupna(g) ? await this.#arhiva?.dohvati(url).catch(() => undefined) : undefined;
      if (!s) throw g;
      const t = await this.#obradi(url, s.bajtovi);
      this.naslovi.set(url, `${(this.naslovi.get(url) ?? url.replace(/^https:\/\//, "")).slice(0, 130)} (javna arhiva Common Crawl, snimka od ${s.snimljeno.split("-").reverse().map(Number).join(". ")}.)`);
      return t;
    }
    return this.#obradi(url, b);
  }
  async #obradi(url: string, b: Uint8Array): Promise<string> {
    this.otvoreno++;
    if (Buffer.from(b.subarray(0, 4)).toString("latin1") !== "%PDF") {
      // Casopisi i repozitoriji na stranici imaju samo sazetak, a puni tekst navode u ovoj oznaci.
      const html = dekodiraj(b), oznaka = /<meta\b[^>]*\bname=["']citation_pdf_url["'][^>]*>/i.exec(html)?.[0], adresa = oznaka && /\bcontent=["']([^"']+)["']/i.exec(oznaka)?.[1];
      const pdf = adresa && URL.canParse(adresa, url) ? new URL(adresa.replaceAll("&amp;", "&"), url).href.replace(/^http:/, "https:") : undefined;
      this.html.set(url, html);
      const tekst = tekstIzHtmla(html), naslov = tekstIzHtmla(/<title\b[^>]*>([\s\S]*?)<\/title/i.exec(html)?.[1] ?? "");
      if (naslov) this.naslovi.set(url, naslov.slice(0, 200));
      if (!pdf || pdf === url) return tekst;
      const datoteka = await this.bajtovi(pdf).catch(() => undefined);
      if (!datoteka) return tekst;
      this.otvoreno++;
      const rad = await this.#rad(datoteka).catch(() => undefined);
      if (!rad) return tekst;
      this.pdf.set(url, { adresa: pdf, datoteka, rad, pomak: tekst.length + 1 });
      return `${tekst}\n${rad.tekst}`;
    }
    const rad = await this.#rad(b);
    this.pdf.set(url, { adresa: url, datoteka: b, rad, pomak: 0 });
    return rad.tekst;
  }
  async #rad(b: Uint8Array): Promise<ProcitanRad> {
    const c = await procitajRad(b);
    if (!c.ok) throw new Error(c.razlog);
    return c.rad;
  }
}
