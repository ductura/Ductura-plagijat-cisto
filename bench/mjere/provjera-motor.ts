// Omotac cijele provjere (src/provjera.ts) za mjerenje na mjernom skupu.
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../../src/provjera.ts";
import type { Otkriveno } from "./pan.ts";

export function provjeraMotor(izvori: readonly { id: string; tekst: string }[]) {
  const zbirka = new ZbirkaUMemoriji(izvori.map((i) => ({ ...i, vrsta: "izvor" })));
  return (tekst: string): Otkriveno[] => {
    const tocke = (do_: number) => Array.from(tekst.slice(0, do_)).length;
    return provjeriPodudarnost(tekst, zbirka).podudaranja.map((p) => ({
      izvor: p.izvorId,
      raspon: [tocke(p.pocetak), tocke(p.kraj)],
      upozorenje: p.kategorija !== "correctly-cited",
    }));
  };
}
