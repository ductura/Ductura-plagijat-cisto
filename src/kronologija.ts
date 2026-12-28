import type { VeritasMetapodaci } from "./veritas-metapodaci.ts";

// Potrošač može izostaviti datum koji nije potvrđen za tu verziju.
// Strogi format izvornog Veritas izvoza ostaje nepromijenjen.
type PovezaniIzvor = Pick<VeritasMetapodaci, "url" | "izvor"> & { datum?: string | null };
interface DatiraniIzvor {
  url: string;
  izvor: VeritasMetapodaci["izvor"];
  datum: string;
  preciznost: "godina" | "dan";
}
export interface Kronologija {
  moguciNajranijiDatirani: DatiraniIzvor[];
  nepoznatDatum: string[];
  napomena: string;
}

function preciznost(d: string): DatiraniIzvor["preciznost"] | null {
  if (/^[0-9]{4}$/.test(d) && d !== "0000") return "godina";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d.startsWith("0000") || !Number.isFinite(Date.parse(d))) return null;
  return new Date(d).toISOString().slice(0, 10) === d ? "dan" : null;
}

/** Samo za unaprijed povezane zapise. Ne zaključuje povezanost iz naslova ni DOI-ja.
 * Zapis može biti najraniji ako njegov najraniji mogući dan nije poslije
 * najmanje gornje granice svih poznatih datuma. Granice se ne prikazuju kao datumi.
 */
export function kronologija(izvori: Iterable<PovezaniIzvor>): Kronologija {
  const datirani: DatiraniIzvor[] = [];
  const nepoznatDatum: string[] = [];
  const vidjeni = new Map<string, string>();
  let granica = "9999-12-31";
  for (const { url, izvor, datum } of izvori) {
    const d = datum ?? "";
    if (vidjeni.has(url)) {
      if (vidjeni.get(url) !== d) throw new Error("Proturječni datumi istog zapisa");
      continue;
    }
    vidjeni.set(url, d);
    const p = preciznost(d);
    if (!p) { nepoznatDatum.push(url); continue; }
    const kraj = p === "godina" ? d + "-12-31" : d;
    if (kraj < granica) granica = kraj;
    datirani.push({ url, izvor, datum: d, preciznost: p });
  }
  const moguciNajranijiDatirani = datirani.filter(x =>
    (x.preciznost === "godina" ? x.datum + "-01-01" : x.datum) <= granica
  ).sort((a, b) => a.url < b.url ? -1 : a.url > b.url ? 1 : 0);
  return {
    moguciNajranijiDatirani,
    nepoznatDatum: nepoznatDatum.sort(),
    napomena: "Usporedba datuma vrijedi samo za povezane zapise u zbirci. Ne utvrđuje autorstvo ni smjer preuzimanja."
      + (nepoznatDatum.length ? " Zapisi bez pouzdanog datuma mogu biti raniji." : ""),
  };
}
