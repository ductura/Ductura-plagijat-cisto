// Omotac osnovnog motora (src/plagijat.ts) za mjerenje: rijeci u raspone znakova.
import { MemoryIndex } from "../../src/plagijat.ts";
import { pripremiTekst } from "../../src/tekst.ts";
import type { Otkriveno } from "./pan.ts";

/** Rasponi rijeci u kodnim tockama, istim redom kao normalizeWords. */
export function polozajiRijeci(tekst: string): [number, number][] {
  let jedinica = 0, tocka = 0;
  const uTocke = (do_: number) => {
    tocka += Array.from(tekst.slice(jedinica, do_)).length;
    jedinica = do_;
    return tocka;
  };
  return pripremiTekst(tekst).rijeci.map((r) => [uTocke(r.pocetak), uTocke(r.kraj)]);
}

export function osnovniMotor(izvori: readonly { id: string; tekst: string }[]) {
  const indeks = new MemoryIndex();
  for (const i of izvori) indeks.add(i.id, i.tekst);
  return (tekst: string): Otkriveno[] => {
    const polozaji = polozajiRijeci(tekst);
    return indeks.check(tekst).matches.map((m) => ({
      izvor: m.sourceId,
      raspon: [polozaji[m.startWord][0], polozaji[m.endWord][1]],
      upozorenje: true, // osnovni motor ne razlikuje uredan citat
    }));
  };
}
