import { provjeriManifest } from "./veritas-manifest.ts";
import { usporediSnimkeVeritasa } from "./veritas-promjene.ts";

export interface IzvozVeritasa {
  snimka: Uint8Array;
  manifest: unknown;
}

// Za daljnju obradu koristimo samo provjerene vrijednosti. Izvorni objekt
// manifesta ni ulazni međuspremnik ne čitamo ponovno nakon provjere.
function provjereniRedci({ snimka, manifest }: IzvozVeritasa) {
  return provjeriManifest(snimka, manifest).map(({ izvor: source, url, naslov: title, datum: date, doi }) =>
    JSON.stringify({ source, url, title, date, ...(source === "OpenAlex" && { doi }) }));
}

/**
 * Oba para moraju biti konzistentna. Verzije se predaju kronološki jer
 * manifest v1 ne sadrži vrijeme izrade. Izlaz je isključivo zbirni.
 * Brojevi promijenjenih polja mogu se preklapati unutar jednog zapisa.
 */
export function usporediManifeste(stari: IzvozVeritasa, novi: IzvozVeritasa) {
  const x = usporediSnimkeVeritasa(provjereniRedci(stari), provjereniRedci(novi));
  const datumi = { precizniji: 0, "manje-precizan": 0, proturjecan: 0 };
  let naslovi = 0, doi = 0;
  for (const promjena of x.izmjene) {
    if (promjena.promjenaDatuma) datumi[promjena.promjenaDatuma]++;
    if (promjena.izmijenjenNaslov) naslovi++;
    if (promjena.izmijenjenDoi) doi++;
  }
  return {
    dodani: x.dodani.length,
    nedostajuZaPregled: x.nedostajuZaPregled.length,
    nepromijenjeni: x.nepromijenjenih,
    izmijenjeni: x.izmjene.length,
    promjenePolja: { naslovi, doi, datumi },
    povlacenje: "nepoznato" as const,
    dopustenoIndeksiratiTekst: false as const,
  };
}
