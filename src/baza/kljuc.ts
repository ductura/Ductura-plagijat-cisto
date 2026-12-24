// Otisci s tajnim kljucem. Bez kljuca se iz baze ne moze provjeriti sadrzi li
// neki rad zadanu recenicu, a otisci dviju ustanova ne mogu se usporediti.
import { createHash, createHmac, hkdfSync } from "node:crypto";

export const JAVNO = "javni-izvori";

export class Kljucevi {
  readonly verzija: number;
  #glavni: Buffer;
  #izvedeni = new Map<string, Buffer>();

  constructor(glavni: Uint8Array, verzija: number) {
    if (glavni.length < 32) throw new Error("glavni kljuc mora imati barem 32 bajta");
    if (!Number.isInteger(verzija) || verzija < 1) throw new Error("neispravna verzija kljuca");
    this.#glavni = Buffer.from(glavni);
    this.verzija = verzija;
  }

  /** Otisak za jednu ustanovu ili za JAVNO, kao 64-bitni broj za Postgres. */
  otisak(prostor: string, hash: string): string {
    prostor = prostor.toLowerCase(); // ista ustanova i kad je UUID zapisan velikim slovima
    let k = this.#izvedeni.get(prostor);
    if (!k) this.#izvedeni.set(prostor, k = Buffer.from(hkdfSync("sha256", this.#glavni, "", `podudarnost:${this.verzija}:${prostor}`, 32)));
    return createHmac("sha256", k).update(hash).digest().readBigInt64BE(0).toString();
  }
  /** Otisak cijelog teksta: po njemu se zna da izvor nije zamijenjen nakon upisa. */
  otisakCijelog(prostor: string, tekst: string): string {
    return this.otisak(prostor, `cijeli:${createHash("sha256").update(tekst).digest("hex")}`);
  }
}
