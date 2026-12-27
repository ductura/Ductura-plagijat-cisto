// Dijelovi koje mnogi radovi s razlogom imaju iste: propisi, ustaljene formulacije, adrese i stavke literature izvan popisa.
// Ne ulaze u postotak, ali se u izvjestaju uvijek vide s mjestom, pa ih nastavnik moze pogledati. Nista se ne izostavlja presutno.
import type { Raspon } from "./navodi.ts";

export type VrstaIzdvojenog = "propis" | "ustaljeno" | "adresa";
export interface Izdvojeno { vrsta: VrstaIzdvojenog; pocetak: number; kraj: number }
export interface MjestoNalaza { url: string; pocetak: number; kraj: number; rijeci: number }

/** Dulji jednak odlomak na vise adresa moze biti i cesto preuzet tekst, pa se ne izdvaja. */
const USTALJENO_RIJECI = 25, USTALJENO_HOSTOVA = 5;
const SLUZBENI = /^(?:www\.)?(?:narodne-novine\.nn\.hr|nn\.hr|zakon\.hr|eur-lex\.europa\.eu|usud\.hr|sudskapraksa\.csp\.vsrh\.hr)$/;
const ADRESA = /(?:https?:\/\/|www\.)[^\s<>"„”]+/giu;
/** "PREZIME, I.: Naslov" ili "Prezime, I. (2020). Naslov" na pocetku retka. */
const STAVKA = /^[ \t]*(?:\[?\d{1,3}[.\])][ \t]*)?\p{Lu}[\p{L}'’-]+(?:[ -]\p{Lu}[\p{L}'’-]+)?,[ \t]*(?:\p{Lu}\p{Ll}{0,2}\.[ -]?){1,3}[^\n]{0,80}?(?::|\(\d{4}[a-z]?\)|,[ \t]*\d{4})[^\n]{10,400}$/gmu;
const CLANAK = /(?<!\p{L})(?:[čČ]lan(?:ak|ka|ku|kom)|stav(?:ak|ka|ku|kom))\s+\d|^\s*\(\d{1,2}\)\s/mu, AKT = /(?<!\p{L})(?:zakon|pravilnik|uredb|ustav(?!n)|direktiv)\p{L}{0,4}(?!\p{L})|(?<!\p{L})NN\s*\d|narodn\p{L}+ novin/iu;

/** Adrese i stavke literature vide se iz samog rada, bez usporedbe. */
export function adreseIStavke(tekst: string): Izdvojeno[] {
  const r = [...tekst.matchAll(STAVKA), ...tekst.matchAll(ADRESA)].map((m): Raspon => [m.index, m.index + m[0].length]);
  return spoji(r).map(([pocetak, kraj]) => ({ vrsta: "adresa", pocetak, kraj }));
}
/** Tekst propisa: izvor je sluzbena stranica, ili odlomak ima oblik clanka, a rad uz njega imenuje propis. */
export function propisi(tekst: string, nalazi: readonly MjestoNalaza[]): Izdvojeno[] {
  const r = nalazi.filter((n) => {
    const odlomak = tekst.slice(n.pocetak, n.kraj);
    return SLUZBENI.test(new URL(n.url).host) || (CLANAK.test(odlomak) && AKT.test(tekst.slice(Math.max(0, n.pocetak - 300), n.kraj + 100)));
  }).map((n): Raspon => [n.pocetak, n.kraj]);
  return spoji(r).map(([pocetak, kraj]) => ({ vrsta: "propis", pocetak, kraj }));
}
/** Kratak odlomak koji jednako stoji na barem pet razlicitih hostova. Trazi se prije izbora najboljih izvora, koji ostavlja po tri. */
export function ustaljeno(nalazi: readonly MjestoNalaza[]): Izdvojeno[] {
  const r: Raspon[] = [], kratki = nalazi.filter((n) => n.rijeci <= USTALJENO_RIJECI);
  for (const n of kratki) {
    const hostovi = new Set<string>();
    for (const m of nalazi) if (m.pocetak < n.kraj && n.pocetak < m.kraj && (Math.min(m.kraj, n.kraj) - Math.max(m.pocetak, n.pocetak)) >= 0.9 * (n.kraj - n.pocetak)) hostovi.add(new URL(m.url).host.replace(/^www\./, ""));
    if (hostovi.size >= USTALJENO_HOSTOVA) r.push([n.pocetak, n.kraj]);
  }
  return spoji(r).map(([pocetak, kraj]) => ({ vrsta: "ustaljeno", pocetak, kraj }));
}
function spoji(r: readonly Raspon[]): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of [...r].sort((x, y) => x[0] - y[0])) { const z = out.at(-1); if (z && a <= z[1]) z[1] = Math.max(z[1], b); else out.push([a, b]); }
  return out;
}
