// Adrese koje su vec u velikim zbirkama, kao Bloomov filtar: oko 10 bitova po adresi. Najvise oko 1 % novih adresa
// zbog toga izgleda poznato i preskoci se; poznata nikad ne izgleda nova.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const BITOVA = 10, PROLAZA = 7;
/** Isti zapis za http i https, s www i bez njega te s kosom crtom na kraju i bez nje. */
export function otisakAdrese(url: string): Buffer {
  const u = new URL(url);
  return createHash("sha1").update(u.host.replace(/^www\./, "") + u.pathname.replace(/\/$/, "") + u.search).digest().subarray(0, 8);
}

export class Poznato {
  #b: Uint8Array;
  constructor(bitovi: Uint8Array) { if (!bitovi.length) throw new Error("prazan popis poznatih adresa"); this.#b = bitovi; }
  static za(adresa: number): Poznato { return new Poznato(new Uint8Array(Math.max(8, Math.ceil(adresa * BITOVA / 8)))); }
  static procitaj(put: string): Poznato { return new Poznato(readFileSync(put)); }
  spremi(put: string): void { writeFileSync(put, this.#b); }
  *#mjesta(o: Buffer): Generator<number> {
    const m = this.#b.length * 8, a = o.readUInt32LE(0), b = (o.readUInt32LE(4) | 1) >>> 0;
    for (let i = 0; i < PROLAZA; i++) yield (a + i * b) % m;
  }
  dodaj(otisak: Buffer): void { for (const i of this.#mjesta(otisak)) this.#b[i >>> 3] |= 1 << (i & 7); }
  ima(url: string): boolean { for (const i of this.#mjesta(otisakAdrese(url))) if (!(this.#b[i >>> 3] & (1 << (i & 7)))) return false; return true; }
}
