// Sto servis trazi od aplikacije u koju se ugradjuje. Prijavu, pristup i tekst
// radova drzi ona; servis ih nikad ne sprema ni ne odlucuje sam.
import type { OpcijeProvjere } from "../provjera.ts";

export interface Akter { osobaId: string; ustanovaId: string }

/** Odnos osobe i rada. Uloga sama ne daje pristup. */
export interface Odnos { odnos: "autor" | "nastavnik"; predan: boolean }

export interface RadZaProvjeru {
  datoteka: Uint8Array;
  studentId: string;
  kolegij: string;
  akademskaGodina: string;
  /** Vrijeme predaje; bez njega se rad provjerava, ali ne ulazi u zbirku. */
  predano: Date | null;
  /** Oznake drugih zapisa istog rada, npr. kad ga je student ucitao ponovno; s njima se ne usporedjuje. */
  ostaleVerzije?: readonly string[];
  predlosci?: OpcijeProvjere["predlosci"];
}

export interface Domacin {
  akter(zahtjev: Request): Promise<Akter | null>;
  odnos(akter: Akter, radId: string): Promise<Odnos | null>;
  /** `radId` je stalna oznaka rada; vraca se njegova trenutacna inacica. */
  rad(ustanovaId: string, radId: string): Promise<RadZaProvjeru | null>;
  /** Tekst javnog izvora ili literature radi prikaza odlomka; null kad nije pohranjen. `stranice` samo uz pohranjen PDF. */
  tekstIzvora(ustanovaId: string, izvor: { vrsta: "javni-izvor" | "zadana-literatura"; vanjskiId: string }): Promise<{ tekst: string; stranice?: number[] } | null>;
  /** PDF javnog izvora sa slobodnom licencom. Literatura i tudji radovi nikad se ne traze. */
  izvornik(ustanovaId: string, vanjskiId: string): Promise<Uint8Array | null>;
}
