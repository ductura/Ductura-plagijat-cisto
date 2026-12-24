// Uvoz radova koje je ustanova sama predala u mapi, npr. objavljeni zavrsni i
// diplomski radovi iz njezina repozitorija. Mreza se ne koristi, a pravila o
// dozvoli su ista kao za Hrcak i Dabar.
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { JavniIzvor } from "../baza/pg-zbirka.ts";
import { izvornikPdf, procitajRad, type Izvornik } from "../citanje/index.ts";
import { dozvolaIzvora } from "./dozvola.ts";
import { zabrojiPreskoceno, type IshodUvoza } from "./uvoz.ts";

/** Jedan redak datoteke popis.json. */
export interface StavkaPopisa { datoteka: string; id: string; naslov: string; autori?: string; godina?: number; poveznica: string; licenca: string }

export async function uveziMapu(
  mapa: string, baza: { upisi: (i: JavniIzvor, tekst: string, izvornik?: Izvornik) => Promise<void>; imaVec?: (id: string) => Promise<boolean> },
): Promise<IshodUvoza> {
  const popis = JSON.parse(await readFile(join(mapa, "popis.json"), "utf8")) as StavkaPopisa[];
  if (!Array.isArray(popis)) throw new Error("popis.json mora biti popis radova");
  const ishod: IshodUvoza = { pregledano: 0, uvezeno: 0, povuceno: 0, preskoceno: {} };
  const preskoci = zabrojiPreskoceno(ishod);
  for (const s of popis) {
    ishod.pregledano++;
    const d = dozvolaIzvora([s.licenca ?? ""]);
    if (!d.ok) { preskoci(d.razlog); continue; }
    if (![s.datoteka, s.id, s.naslov].every((x) => typeof x === "string" && x.trim() !== "") || !/^https?:\/\//.test(s.poveznica)) { preskoci("nepotpun-zapis"); continue; }
    // Popis smije imenovati samo datoteku iz iste mape.
    if (basename(s.datoteka) !== s.datoteka) { preskoci("datoteka-izvan-mape"); continue; }
    if (await baza.imaVec?.(s.id)) { preskoci("vec-u-bazi"); continue; }
    const b = await readFile(join(mapa, s.datoteka)).catch(() => null);
    if (!b) { preskoci("nema-datoteke"); continue; }
    const c = await procitajRad(b);
    if (!c.ok) { preskoci(c.razlog); continue; }
    if (c.rad.neprocitaneStranice.length > 0) { preskoci("djelomicno-citljiv"); continue; }
    await baza.upisi({ id: s.id, naslov: s.naslov, autori: s.autori, godina: s.godina, poveznica: s.poveznica, licenca: d.licenca }, c.rad.tekst.slice(0, c.rad.tijeloDo), izvornikPdf(c.rad, b));
    ishod.uvezeno++;
  }
  return ishod;
}
