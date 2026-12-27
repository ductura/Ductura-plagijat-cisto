// Citanje isjecaka datoteka s diska ili iz privatne arhive. Kljuc ide samo adresi arhive; potpisana adresa na koju
// ona preusmjeri dobiva zahtjev bez kljuca i pamti se, pa sljedeca citanja iste datoteke ne prolaze kroz arhivu.
import { closeSync, existsSync, openSync, readSync } from "node:fs";
import { join } from "node:path";

export interface Arhiva { adresa: string; kljuc?: string; dohvati?: typeof fetch }
const PAMTI_MS = 10 * 60_000, POKUSAJA = 3;

export class Citac {
  #mapa: string; #a?: Arhiva; #f = new Map<string, number>(); #adrese = new Map<string, { adresa: Promise<string>; do: number }>();
  constructor(mapa: string, arhiva?: Arhiva) { this.#mapa = mapa; this.#a = arhiva; }
  /** Tocno `n` bajtova od mjesta `od`; krace je greska, nikad tih manjak. */
  async citaj(put: string, od: number, n: number): Promise<Buffer> {
    if (n === 0) return Buffer.alloc(0);
    const d = this.#disk(put);
    if (d === undefined) return this.#daljina(put, od, n);
    const b = Buffer.allocUnsafeSlow(n);
    if (readSync(d, b, 0, n, od) !== n) throw new Error(`${put} je krnji`);
    return b;
  }
  naDisku(put: string): boolean { return this.#disk(put) !== undefined; }
  #disk(put: string): number | undefined {
    let f = this.#f.get(put);
    if (f === undefined && existsSync(join(this.#mapa, put))) this.#f.set(put, f = openSync(join(this.#mapa, put), "r"));
    return f;
  }
  async #daljina(put: string, od: number, n: number): Promise<Buffer> {
    if (!this.#a) throw new Error("tekst nije na disku, a arhiva nije zadana");
    const { dohvati = fetch } = this.#a, headers = { range: `bytes=${od}-${od + n - 1}` };
    for (let i = 1; ; i++) {
      let stanje: string;
      try {
        const o = await dohvati(await this.#adresa(put), { headers });
        if (o.status === 206) {
          const b = Buffer.from(await o.arrayBuffer());
          if (b.length !== n) throw new Error("krnji odgovor");
          return b;
        }
        await o.body?.cancel(); stanje = `HTTP ${o.status}`;
        // Istekla potpisana adresa trazi novu; ostale odbijenice se ne ponavljaju.
        if (o.status !== 403 && o.status < 500) i = POKUSAJA;
      } catch (g) { stanje = (g as Error).message; }
      this.#adrese.delete(put);
      if (i >= POKUSAJA) throw new Error(`arhiva: ${stanje}`);
    }
  }
  #adresa(put: string): Promise<string> {
    const z = this.#adrese.get(put);
    if (z && z.do > Date.now()) return z.adresa;
    const { adresa, kljuc, dohvati = fetch } = this.#a!, u = `${adresa}/${put}`;
    const p = (async () => {
      const o = await dohvati(u, { method: "HEAD", redirect: "manual", headers: kljuc ? { authorization: `Bearer ${kljuc}` } : {} });
      await o.body?.cancel();
      const kamo = o.headers.get("location");
      if (o.status < 300 || o.status >= 400 || !kamo) throw new Error(`HTTP ${o.status}`);
      return new URL(kamo, u).href;
    })();
    this.#adrese.set(put, { adresa: p, do: Date.now() + PAMTI_MS });
    return p;
  }
  zatvori(): void { for (const f of this.#f.values()) closeSync(f); this.#f.clear(); }
}
