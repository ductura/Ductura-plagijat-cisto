// Prijenos novih radova iz zajednicke knjiznice Katedre i Ducture (Hrcak i Dabar) u pamcenje agenta. Samo cita.
import { createHash } from "node:crypto";

export interface RadKnjiznice { hash: string; url: string; title: string; body: string; stamp: string }
export interface Biljeg { stamp: string; hash: string }
export interface OpcijeKnjiznice {
  dohvati: (put: string, tijelo: unknown) => Promise<unknown>;
  spremi: (radovi: readonly RadKnjiznice[]) => void;
  /** Poziva se nakon svake spremljene stranice, pa se prekinut prijenos nastavlja. */
  zabiljezi: (b: Biljeg) => void;
  od?: Biljeg; stani?: () => boolean;
}

/** Upis koji je poceo ranije moze se pojaviti kasnije, pa se zadnjih deset minuta uvijek cita ponovno. */
const PREKLOP_MS = 600_000;
export const pocetak = (b?: Biljeg): Biljeg => b && !Number.isNaN(Date.parse(b.stamp)) ? { stamp: new Date(Date.parse(b.stamp) - PREKLOP_MS).toISOString(), hash: "" } : { stamp: "1970-01-01T00:00:00Z", hash: "" };

export async function prenesi({ dohvati, spremi, zabiljezi, od, stani = () => false }: OpcijeKnjiznice): Promise<{ procitano: number; odbijeno: number; kraj: boolean }> {
  let b = pocetak(od), procitano = 0, odbijeno = 0;
  while (!stani()) {
    const s = await dohvati("/v1/changes", b);
    if (!Array.isArray(s)) throw new Error("knjižnica: neočekivan odgovor");
    if (s.length === 0) return { procitano, odbijeno, kraj: true };
    const radovi = s as RadKnjiznice[], dobri = radovi.filter((r) => /^https:\/\//.test(r.url) && createHash("sha256").update(r.body).digest("hex") === r.hash), z = radovi.at(-1)!;
    if (z.stamp === b.stamp && z.hash === b.hash) throw new Error("knjižnica: prijenos ne napreduje");
    spremi(dobri);
    procitano += dobri.length; odbijeno += radovi.length - dobri.length;
    b = { stamp: z.stamp, hash: z.hash };
    zabiljezi(b);
  }
  return { procitano, odbijeno, kraj: false };
}
