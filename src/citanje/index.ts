// Ulaz za datoteke: prepoznaje format po sadrzaju, cita ga i provjerava.
import { createHash } from "node:crypto";
import { provjeriPodudarnost, type IzvjestajPodudarnosti, type OpcijeProvjere, type Zbirka } from "../provjera.ts";
import { uProcesu } from "./proces.ts";
import { imaPrepoznavanje } from "./slika-stranice.ts";
import { GRANICE, SLIKE, type Citanje, type ProcitanRad } from "./rad.ts";

export { oznaciUProcesu } from "./proces.ts";
export { izvornikPdf, mjestaRaspona } from "./rad.ts";
export type { Citanje, Dio, Izvornik, Mjesto, ProcitanRad, RazlogNecitanja } from "./rad.ts";

const pocinje = (b: Uint8Array, z: number[]) => z.every((x, i) => b[i] === x);

const sken = new Map<string, Promise<Citanje>>(), ZAPAMCENO = 20;
/** Skenirane stranice citaju se samo kad ih datoteka ima, a rezultat se pamti: ista se datoteka u servisu cita vise puta. */
async function pdfSaSlikama(b: Uint8Array): Promise<Citanje> {
  const c = await uProcesu("pdf", b), nedostaje = c.ok ? c.rad.neprocitaneStranice.length > 0 : c.razlog === "bez-teksta";
  if (!nedostaje || !imaPrepoznavanje()) return c;
  const k = createHash("sha256").update(b).digest("hex");
  let p = sken.get(k);
  if (!p) {
    sken.set(k, p = uProcesu("pdf", b, { ...GRANICE, vrijemeMs: SLIKE.vrijemeMs }, SLIKE.stranica).then((s) => s.ok ? s : c));
    if (sken.size > ZAPAMCENO) sken.delete(sken.keys().next().value!);
  }
  return p;
}

export async function procitajRad(b: Uint8Array): Promise<Citanje> {
  if (b.length === 0) return { ok: false, razlog: "bez-teksta" };
  if (b.length > GRANICE.bajtova) return { ok: false, razlog: "prevelika-datoteka" };
  if (pocinje(b, [0x50, 0x4b])) return uProcesu("docx", b);
  // Stari .doc ili DOCX s lozinkom: oba su u istom spremniku.
  if (pocinje(b, [0xd0, 0xcf, 0x11, 0xe0])) return { ok: false, razlog: "zasticena-datoteka" };
  if (new TextDecoder("latin1").decode(b.subarray(0, 1024)).includes("%PDF-")) return pdfSaSlikama(b);
  if (b.includes(0) && !pocinje(b, [0xff, 0xfe]) && !pocinje(b, [0xfe, 0xff])) return { ok: false, razlog: "nepoznat-format" };
  let tekst: string;
  try { tekst = new TextDecoder(b[0] === 0xff ? "utf-16le" : b[0] === 0xfe ? "utf-16be" : "utf-8", { fatal: true }).decode(b); }
  catch { tekst = new TextDecoder("windows-1250").decode(b); } // stariji hrvatski Windows
  if (tekst.length > GRANICE.znakova) return { ok: false, razlog: "prevelika-datoteka" };
  if (/^\s*<(?:!doctype html|html|\?xml)\b/i.test(tekst)) return { ok: false, razlog: "nepoznat-format" };
  if (tekst.trim() === "") return { ok: false, razlog: "bez-teksta" };
  return { ok: true, rad: { format: "tekst", tekst, dijelovi: [], tijeloDo: tekst.length, blokCitati: [], biljeskeSIzvorom: [], zapazanja: [], neprocitaneStranice: [] } };
}

/** Provjera procitanog rada. Neprocitana stranica nikad ne prolazi kao provjerena. */
export function provjeriRad(rad: ProcitanRad, zbirka: Zbirka, opcije: OpcijeProvjere = {}): IzvjestajPodudarnosti {
  const r = provjeriPodudarnost(rad.tekst, zbirka, {
    ...opcije,
    blokCitati: [...(opcije.blokCitati ?? []), ...rad.blokCitati],
    tijeloDo: rad.tijeloDo,
    izuzmi: rad.biljeskeSIzvorom,
  });
  return {
    ...r,
    stanje: r.stanje === "provjeren" && rad.neprocitaneStranice.length > 0 ? "djelomicno-provjeren" : r.stanje,
    zapazanja: [...r.zapazanja, ...rad.zapazanja],
    neprocitaneStranice: rad.neprocitaneStranice, ...(rad.prepoznateStranice && { prepoznateStranice: rad.prepoznateStranice }),
  };
}
