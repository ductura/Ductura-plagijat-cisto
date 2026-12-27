// Pretraga interneta za jedan rad, za servis i za naredbu. Vraca stranice s podudaranjem, kakve su procitane.
import { izvornikPdf } from "../citanje/index.ts";
import { narodneNovine, openAire, openAlex, type Dohvat } from "../pretraga-izvora.ts";
import { NAJMANJA_PAUZA_S } from "../uvoz/mreza.ts";
import { Arhiva } from "./arhiva.ts";
import { Citac } from "./citac.ts";
import { istrazi, pravniTekst, type Istraga, type IzvorPretrage, type OpcaPretraga } from "./istraga.ts";
import type { Pamcenje } from "./pamcenje.ts";

/** Sucelja koja se smiju pitati bez modela i bez kljuca; najsire i najjeftinije ide prvo. */
export const izravne = (dohvati: Dohvat): IzvorPretrage[] => [openAire(dohvati), openAlex(dohvati), { ...narodneNovine(dohvati), prikladna: pravniTekst }];

/** Stranica u trenutku citanja. `pomak` je pocetak teksta PDF-a u `tekst`, a `stranice` su poceci stranica u tekstu PDF-a. */
export interface WebIzvor {
  url: string; tekst: string; procitano: string; naslov?: string; html?: string;
  pdf?: { adresa: string; datoteka: Uint8Array; pomak: number; stranice: number[] };
}
/** `cijeliWeb`: false kad su pretrazene samo izravne trazilice i pamcenje. */
export interface WebIshod { izvori: WebIzvor[]; odlomaka: number; nepretrazeno: number; cijeliWeb: boolean }
/** Dijelovi teksta idu vanjskim trazilicama, pa o ukljucivanju odlucuje onaj tko ugradjuje servis. */
export type WebPretraga = (tekst: string) => Promise<WebIshod>;

export interface PostavkePretrage { pamcenje: Pamcenje; opca?: OpcaPretraga; agenata?: number; najviseOpcih?: number; rokMs?: number; citac?: () => Citac }

/** Jedan po jedan rad u procesu, s pauzom izmedju, da se isti host ne pita prebrzo. */
export function napraviPretragu({ citac: novi = () => new Citac(undefined, new Arhiva()), ...o }: PostavkePretrage): (tekst: string) => Promise<{ web: WebIshod; istraga: Istraga }> {
  let red: Promise<unknown> = Promise.resolve();
  return (tekst) => {
    const moj = red.then(async () => {
      const citac = novi(), procitano = new Date().toISOString();
      const istraga = await istrazi(tekst, { ...o, otvori: citac.tekst, pusti: citac.pusti, trazilice: izravne(citac.bajtovi) });
      const izvori = istraga.izvori.map((i): WebIzvor => {
        const p = citac.pdf.get(i.url), izvornik = p && izvornikPdf(p.rad, p.datoteka);
        return { ...i, procitano, naslov: citac.naslovi.get(i.url), html: citac.html.get(i.url), pdf: p && izvornik && { adresa: p.adresa, pomak: p.pomak, ...izvornik } };
      });
      return { istraga, web: { izvori, odlomaka: istraga.odlomaka, nepretrazeno: istraga.nepretrazeno, cijeliWeb: Boolean(o.opca) } };
    });
    red = moj.catch(() => {}).then(() => new Promise((r) => setTimeout(r, NAJMANJA_PAUZA_S * 1000).unref()));
    return moj;
  };
}
