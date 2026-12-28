import { procitajVeritas, type VeritasMetapodaci } from "./veritas-metapodaci.ts";

type PromjenaDatuma = "precizniji" | "manje-precizan" | "proturjecan";
export interface RazlikeVeritasa {
  dodani: VeritasMetapodaci[];
  nedostajuZaPregled: VeritasMetapodaci[];
  izmjene: {
    prije: VeritasMetapodaci;
    sada: VeritasMetapodaci;
    izmijenjenNaslov: boolean;
    izmijenjenDoi: boolean;
    promjenaDatuma: PromjenaDatuma | null;
  }[];
  nepromijenjenih: number;
}

function usporediDatum(a: string, b: string): PromjenaDatuma | null {
  if (a === b) return null;
  if (b.startsWith(a + "-")) return "precizniji";
  if (a.startsWith(b + "-")) return "manje-precizan";
  return "proturjecan";
}

function snimka(redci: Iterable<string>) {
  const zapisi = procitajVeritas(redci);
  if (!zapisi.length) throw new Error("Prazna snimka Veritasa nije dovoljna za usporedbu");
  return new Map(zapisi.map(m => [m.url, m]));
}

/**
 * Oba ulaza su redci javnog inventory.jsonl. Usporedba nema učinka na bazu.
 * Izvoz izostavlja obrisane zapise i filtrira kandidate. Izostanak može biti i
 * posljedica nepotpune snimke. Ne potvrđuje povlačenje rada niti dopušta brisanje.
 * Promjena URL-a čak i za isti DOI ostaje par izostavljenog i novog zapisa.
 */
export function usporediSnimkeVeritasa(stara: Iterable<string>, nova: Iterable<string>): RazlikeVeritasa {
  const a = snimka(stara), b = snimka(nova);
  const razlike: RazlikeVeritasa = { dodani: [], nedostajuZaPregled: [], izmjene: [], nepromijenjenih: 0 };
  for (const url of [...new Set([...a.keys(), ...b.keys()])].sort()) {
    const prije = a.get(url), sada = b.get(url);
    if (!sada && prije) razlike.nedostajuZaPregled.push(prije);
    else if (!prije && sada) razlike.dodani.push(sada);
    else if (prije && sada) {
      const izmijenjenNaslov = prije.naslov !== sada.naslov;
      const izmijenjenDoi = prije.doi !== sada.doi;
      const promjenaDatuma = usporediDatum(prije.datum, sada.datum);
      if (izmijenjenNaslov || izmijenjenDoi || promjenaDatuma)
        razlike.izmjene.push({ prije, sada, izmijenjenNaslov, izmijenjenDoi, promjenaDatuma });
      else razlike.nepromijenjenih++;
    }
  }
  return razlike;
}
