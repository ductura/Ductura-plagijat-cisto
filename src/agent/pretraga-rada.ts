// Pretraga interneta za jedan rad, za servis i za naredbu. Vraca stranice s podudaranjem, kakve su procitane.
import { izvornikPdf } from "../citanje/index.ts";
import { narodneNovine, openAire, openAlex, type Dohvat } from "../pretraga-izvora.ts";
import { NAJMANJA_PAUZA_S, PristojnaMreza } from "../uvoz/mreza.ts";
import { Arhiva } from "./arhiva.ts";
import { Citac } from "./citac.ts";
import { istrazi, pravniTekst, type Istraga, type IzvorPretrage, type OpcaPretraga, type Zbirke } from "./istraga.ts";
import { dohvatiLiteraturu, type StavkaLiterature } from "./literatura.ts";
import type { Pamcenje } from "./pamcenje.ts";

/** Sucelja koja se smiju pitati bez modela i bez kljuca; najsire i najjeftinije ide prvo. */
export const izravne = (dohvati: Dohvat): IzvorPretrage[] => [openAire(dohvati), openAlex(dohvati), { ...narodneNovine(dohvati), prikladna: pravniTekst }];

/** Stranica u trenutku citanja. `pomak` je pocetak teksta PDF-a u `tekst`, a `stranice` su poceci stranica u tekstu PDF-a. */
export interface WebIzvor {
  url: string; tekst: string; procitano: string; naslov?: string; html?: string;
  pdf?: { adresa: string; datoteka: Uint8Array; pomak: number; stranice: number[] };
}
/** `cijeliWeb`: false kad su pretrazene samo izravne trazilice i pamcenje. `dohvat`: stanje svake stavke literature, s polozajima u cijelom tekstu rada. */
export interface WebIshod { izvori: WebIzvor[]; odlomaka: number; nepretrazeno: number; neprocitano?: number; cijeliWeb: boolean; dohvat?: StavkaLiterature[] }
/** Dijelovi teksta idu vanjskim trazilicama, pa o ukljucivanju odlucuje onaj tko ugradjuje servis. `prvi` dobiva stranice iz pamcenja cim su procitane, prije pretrage. */
export type WebPretraga = (tekst: string, prvi?: (w: WebIshod) => Promise<void>, /** Cijeli rad s popisom literature; bez njega se navedeni radovi ne traze. */ cijeli?: string) => Promise<WebIshod>;

export interface PostavkePretrage { pamcenje: Pamcenje; zbirke?: Zbirke; opca?: OpcaPretraga; agenata?: number; najviseOpcih?: number; rokMs?: number; citac?: () => Citac }

/** Prvi rezultat ceka tudje posluzitelje samo ovoliko; ostalo stigne u drugom koraku. */
export const PRVI_KORAK = { rokMs: 30_000, najviseStranica: 30 };
/** Wikipedija dolazi iz sluzbene kopije, a datoteke repozitorija Dabra traze potvrdu covjeka: te se adrese ne obilaze. */
export const osvjezi = (url: string): boolean => { const u = new URL(url); return !u.host.endsWith(".wikipedia.org") && !u.pathname.includes("/islandora/object/"); };
const OSVJEZI_MREZU_MS = 3_600_000;

/** Stranica procitana u prvom koraku ne otvara se ponovno u drugom. */
export function jednom(otvori: (url: string) => Promise<string>): (url: string) => Promise<string> {
  const m = new Map<string, Promise<string>>();
  return (url) => { let p = m.get(url); if (!p) m.set(url, p = otvori(url)); return p; };
}

/** Pauza po posluzitelju vrijedi za sve radove zajedno. Host koji je odbio ponovno se pita tek nakon sat vremena. */
export function zajednickeMreze(nova: () => PristojnaMreza = () => new PristojnaMreza(), sada: () => number = Date.now): (host: string) => PristojnaMreza {
  const m = new Map<string, { mreza: PristojnaMreza; od: number }>();
  return (host) => {
    let x = m.get(host);
    if (!x || sada() - x.od > OSVJEZI_MREZU_MS) m.set(host, x = { mreza: nova(), od: sada() });
    return x.mreza;
  };
}

/** Stranice iz pamcenja gledaju se odmah, a pretraga interneta ide jedan po jedan rad u procesu, s pauzom izmedju. */
export function napraviPretragu({ citac, ...o }: PostavkePretrage): (tekst: string, prvi?: (w: WebIshod) => Promise<void>, cijeli?: string) => Promise<{ web: WebIshod; istraga: Istraga }> {
  let red: Promise<unknown> = Promise.resolve();
  const mreze = zajednickeMreze(), novi = citac ?? (() => new Citac(mreze, new Arhiva()));
  return (tekst, prvi, cijeli) => {
    let dohvat: StavkaLiterature[] | undefined;
    const citac = novi(), procitano = new Date().toISOString(), otvori = jednom(citac.tekst), naslov = (url: string) => citac.naslovi.get(url);
    const ishod = (i: Istraga): WebIshod => ({ odlomaka: i.odlomaka, nepretrazeno: i.nepretrazeno, ...(i.neprocitano && { neprocitano: i.neprocitano }), cijeliWeb: Boolean(o.opca), izvori: i.izvori.map((x): WebIzvor => {
      // Uz spremljeni tekst ne ide danasnji izgled stranice: mogao se u medjuvremenu promijeniti.
      if (x.spremljeno) return { url: x.url, tekst: x.tekst, procitano: new Date(x.spremljeno.procitano).toISOString(), naslov: x.spremljeno.naslov };
      const p = citac.pdf.get(x.url), izvornik = p && izvornikPdf(p.rad, p.datoteka);
      return { url: x.url, tekst: x.tekst, procitano, naslov: citac.naslovi.get(x.url), html: citac.html.get(x.url), pdf: p && izvornik && { adresa: p.adresa, pomak: p.pomak, ...izvornik } };
    }) });
    const brzo = prvi && istrazi(tekst, { pamcenje: o.pamcenje, zbirke: o.zbirke, agenata: o.agenata, otvori, naslov, pusti: citac.pusti, ...PRVI_KORAK })
      .then((i) => i.izvori.length ? prvi({ ...ishod(i), cijeliWeb: false, nepretrazeno: i.odlomaka }) : undefined);
    const moj = Promise.all([red, brzo]).then(async () => {
      const istraga = await istrazi(tekst, { ...o, otvori, naslov, osvjezi, pusti: citac.pusti, trazilice: izravne(citac.bajtovi),
        literatura: cijeli === undefined ? undefined : async (pogledaj) => { dohvat = await dohvatiLiteraturu(cijeli, { pamcenje: o.pamcenje, dohvati: citac.bajtovi, otvori, pogledaj }); } });
      return { istraga, web: { ...ishod(istraga), ...(dohvat && { dohvat }) } };
    });
    red = moj.catch(() => {}).then(() => new Promise((r) => setTimeout(r, NAJMANJA_PAUZA_S * 1000).unref()));
    return moj;
  };
}
