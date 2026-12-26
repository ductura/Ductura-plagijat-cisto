// Otvaranje stranica za vise agenata odjednom: razliciti hostovi idu usporedno,
// isti host jedan po jedan uz robots.txt i pauzu, a ista adresa samo jednom.
import { isIP } from "node:net";
import { procitajRad, type ProcitanRad } from "../citanje/index.ts";
import { PristojnaMreza } from "../uvoz/mreza.ts";
import type { ProcitanPdf } from "./izvjestaj.ts";

const ZNAKOVI: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", scaron: "š", Scaron: "Š", ndash: "\u2013", mdash: "\u2014", bdquo: "„", ldquo: "\u201c", rdquo: "\u201d", hellip: "…" };
export function tekstIzHtmla(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<\/?(?:b|i|em|strong|a|span|sup|sub|u|font|mark)\b[^>]*>/gi, "").replace(/<[^>]+>/g, " ")
    .replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi, (m, x, d, ime) => { const k = x ? parseInt(x, 16) : d ? Number(d) : 0; return ime ? ZNAKOVI[ime] ?? m : k > 0 && k <= 0x10ffff ? String.fromCodePoint(k) : " "; })
    .replace(/\s+/g, " ").trim();
}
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
  pusti = (url: string): void => { this.pdf.delete(url); };
  otvoreno = 0;
  #nova: () => Pick<PristojnaMreza, "dohvati">;
  constructor(nova: () => Pick<PristojnaMreza, "dohvati"> = () => new PristojnaMreza()) { this.#nova = nova; }

  bajtovi = (url: string): Promise<Uint8Array> => {
    if (!javnaAdresa(url)) return Promise.reject(new Error("adresa nije javna"));
    const h = new URL(url).host;
    if (!this.#mreze.has(h)) this.#mreze.set(h, this.#nova() as PristojnaMreza);
    return this.#mreze.get(h)!.dohvati(url);
  };
  tekst = (url: string): Promise<string> => {
    let p = this.#uTijeku.get(url);
    if (!p) { this.#uTijeku.set(url, p = this.#procitaj(url)); p.finally(() => this.#uTijeku.delete(url)).catch(() => {}); }
    return p;
  };
  async #procitaj(url: string): Promise<string> {
    const b = await this.bajtovi(url);
    this.otvoreno++;
    if (Buffer.from(b.subarray(0, 4)).toString("latin1") !== "%PDF") {
      // Casopisi i repozitoriji na stranici imaju samo sazetak, a puni tekst navode u ovoj oznaci.
      const html = dekodiraj(b), oznaka = /<meta\b[^>]*\bname=["']citation_pdf_url["'][^>]*>/i.exec(html)?.[0], adresa = oznaka && /\bcontent=["']([^"']+)["']/i.exec(oznaka)?.[1];
      const pdf = adresa && URL.canParse(adresa, url) ? new URL(adresa.replaceAll("&amp;", "&"), url).href.replace(/^http:/, "https:") : undefined;
      const tekst = tekstIzHtmla(html.replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>/i, " ")), naslov = tekstIzHtmla(/<title\b[^>]*>([\s\S]*?)<\/title/i.exec(html)?.[1] ?? "");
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
