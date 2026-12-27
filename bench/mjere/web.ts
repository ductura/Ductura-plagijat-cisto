// Čisti dijelovi mjerenja web-pretrage: odlomci, izmišljeni radovi i ocjena pogotka.
import { podijeliRecenice } from "../../src/javni.ts";
import { normalizeWords } from "../../src/plagijat.ts";

export const VRSTE_IZVORA = ["wikipedija", "hrcak-sazetak", "hrcak-pdf", "narodne-novine"] as const;
export type VrstaIzvora = (typeof VRSTE_IZVORA)[number];
export const PREINAKE = ["doslovno", "kratko", "izmijenjeno"] as const;
export type Preinaka = (typeof PREINAKE)[number];
export interface Izvor { id: string; vrsta: VrstaIzvora; adrese: string[]; tekst: string }
export interface Odlomak { izvor: string; vrsta: VrstaIzvora; preinaka: Preinaka; tekst: string }
export interface Rad { id: string; tekst: string; odlomci: Odlomak[] }

export const RADOVA_S_ODLOMCIMA = 24, CISTIH_RADOVA = 6, ODLOMAKA_PO_RADU = 3;
/** Najviše izvora po vrsti: 24 rada x 3 odlomka / 4 vrste. Kad ih je manje (6 ili 12), izvor daje više odlomaka, svaki s drugom preinakom. */
export const IZVORA_PO_VRSTI = (RADOVA_S_ODLOMCIMA * ODLOMAKA_PO_RADU) / VRSTE_IZVORA.length;
export const NAJMANJE_IZVORA = IZVORA_PO_VRSTI / PREINAKE.length;

export function slucajni(sjeme: number): () => number {
  let s = sjeme >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}

export function hrvatski(tekst: string): boolean {
  const r = normalizeWords(tekst), n = r.filter((x) => ["je", "su", "se", "koji", "koja", "koje", "od", "za", "na", "što", "kao"].includes(x)).length;
  const strane = r.filter((x) => ["the", "and", "of", "није", "што"].includes(x)).length;
  return r.length >= 40 && n / r.length > 0.06 && strane / r.length < 0.02;
}

const broj = (r: string) => normalizeWords(r).length;
const upotrebljiva = (r: string) => broj(r) >= 10 && broj(r) <= 45 && /^\p{Lu}/u.test(r) && /[.!?]$/.test(r) && (r.match(/\d/g) ?? []).length < 8 && !/https?:|\.{3}|[|=]|\b(?:the|and|of)\b/i.test(r);

/** Uzastopne rečenice: `kratko` je jedna od 10 do 22 riječi, ostalo 40 do 80 riječi. */
export function izdvoji(tekst: string, preinaka: Preinaka, sl: () => number): string | null {
  const re = podijeliRecenice(tekst), kandidati: string[] = [];
  for (let i = 0; i < re.length; i++) {
    if (preinaka === "kratko") { if (upotrebljiva(re[i]) && broj(re[i]) <= 22) kandidati.push(re[i]); continue; }
    let j = i, n = 0;
    while (j < re.length && n < 40 && upotrebljiva(re[j])) n += broj(re[j++]);
    if (n >= 40 && n <= 80) kandidati.push(re.slice(i, j).join(" "));
  }
  const o = kandidati[Math.floor(sl() * kandidati.length)];
  return o === undefined ? null : preinaka === "izmijenjeno" ? izmijeni(o) : o;
}

/** Mehanička izmjena: u svakih devet riječi jedna ispada, a dvije susjedne mijenjaju mjesto. Rečenice ostaju. */
export function izmijeni(t: string): string {
  return podijeliRecenice(t).map((recenica) => {
    const r = recenica.replace(/[.!?]$/, "").split(/\s+/), out: string[] = [];
    for (let i = 0; i < r.length; i++) {
      if (i % 9 === 4 && r.length > 9) continue;
      if (i % 9 === 7 && i + 1 < r.length) out.push(r[i + 1], r[i++]); else out.push(r[i]);
    }
    const s = out.join(" ");
    return s[0].toUpperCase() + s.slice(1) + ".";
  }).join(" ");
}

const POPUNE: Record<string, string[]> = {
  m: ["Vrbograd", "Lipovčan", "Suhodolac", "Jasenprug", "Kamenovrh", "Brijestovik", "Donji Grabrak", "Malopoljac"],
  u: ["udruga Sjeverna klupa", "zadruga Plavi most", "zaklada Tihi rub", "radionica Drvena zvona", "knjižnica Na zavoju", "klub Stara vaga"],
  t: ["dijeljenje alata", "noćne autobusne linije", "školski vrtovi", "popravljanje bicikala", "ulična rasvjeta", "zajedničke kuhinje", "razmjena sjemena"],
  s: ["umirovljeni vozači", "mlađi stanari", "voditelji smjena", "povremeni volonteri", "roditelji prvašića", "vlasnici kioska"],
  p: ["neočekivano oprezno", "s vidljivim olakšanjem", "uz mnogo šale", "bez većeg zanimanja", "tek nakon trećeg poziva", "vrlo različito"],
  g: ["proljetnom", "jesenskom", "zimskom", "ljetnom"],
};
const RECENICE = [
  "U mjestu {m} tema {t} otvorena je kada je {u} u {g} ciklusu pozvala stanare na šest kratkih razgovora.",
  "Sugovornici iz skupine {s} odgovarali su {p}, pa je bilježnica s terena na kraju bila dulja od samog upitnika.",
  "Prvi obilazak naselja {m} pokazao je da se natpis za temu {t} nalazi iza ormara koji nitko ne otvara.",
  "Kada je {u} promijenila boju pozivnica, {s} su dolazili {p} i ostajali barem jednu šalicu čaja dulje.",
  "Zamišljeni proračun za {t} podijeljen je na tri omotnice, a četvrtu je {u} čuvala za kišne utorke.",
  "Bilješke koje su vodili {s} opisuju {g} sastanak kao miran, premda je klupa pred vratima dvaput popravljana.",
  "Za ovaj je rad važno da {m} nema vlastiti odbor za {t}, nego se dogovara preko oglasne ploče u pekari.",
  "Jedna je sudionica rekla da {t} pamti po zvuku kolica, a ne po odlukama koje je potpisala {u}.",
  "Usporedba s naseljem {m} nije potpuna jer su {s} ondje upitnik ispunjavali {p} i običnom olovkom.",
  "Zato se zaključak o temi {t} odnosi samo na {g} razdoblje i na ljude koje je {u} uspjela nazvati.",
  "Na karti koju je nacrtala {u} naselje {m} izgleda manje, ali su staze prema dvorištima ucrtane točnije.",
  "Nakon trećeg susreta {s} su predložili da se {t} raspravlja stojeći, što je skratilo dnevni red za polovicu.",
];

/** Izmišljena rečenica o izmišljenim mjestima; takva ne postoji na webu. */
export function izmisljenaRecenica(i: number, sl: () => number): string {
  const r = RECENICE[i % RECENICE.length].replace(/\{(\w)\}/g, (_, k: string) => POPUNE[k][Math.floor(sl() * POPUNE[k].length)]);
  return r[0].toUpperCase() + r.slice(1);
}

/** Vrste izvora i preinake ravnomjerno: svaka kombinacija šest puta. */
export function slozi(izvori: readonly Izvor[], sjeme = 20261226, vrste: readonly VrstaIzvora[] = VRSTE_IZVORA): Rad[] {
  const sl = slucajni(sjeme), poVrsti = new Map(vrste.map((v) => {
    const svi = izvori.filter((i) => i.vrsta === v), n = Math.min(IZVORA_PO_VRSTI, Math.floor(svi.length / NAJMANJE_IZVORA) * NAJMANJE_IZVORA);
    if (n === 0) throw new Error(`premalo izvora: ${v}`);
    return [v, svi.slice(0, n)];
  }));
  const radovi: Rad[] = [];
  for (let n = 0; n < RADOVA_S_ODLOMCIMA + CISTIH_RADOVA; n++) {
    const odlomci: Odlomak[] = [];
    for (let k = 0; n < RADOVA_S_ODLOMCIMA && k < ODLOMAKA_PO_RADU; k++) {
      const p = n * ODLOMAKA_PO_RADU + k, vrsta = vrste[p % vrste.length], red = poVrsti.get(vrsta)!, j = Math.floor(p / vrste.length);
      const i = red[j % red.length], preinaka = PREINAKE[(j + Math.floor(j / red.length)) % PREINAKE.length], tekst = izdvoji(i.tekst, preinaka, sl);
      if (!tekst) throw new Error(`izvor bez odlomka: ${i.id}`);
      odlomci.push({ izvor: i.id, vrsta, preinaka, tekst });
    }
    const dijelovi: string[] = [];
    for (let k = 0; k <= ODLOMAKA_PO_RADU; k++) {
      dijelovi.push([0, 1, 2].map((x) => izmisljenaRecenica(n + k * 3 + x, sl)).join(" "));
      if (odlomci[k]) dijelovi.push(odlomci[k].tekst);
    }
    radovi.push({ id: `rad-${n + 1}`, tekst: dijelovi.join("\n\n"), odlomci });
  }
  return radovi;
}

export function istaAdresa(a: string, b: string): boolean { return kljucAdrese(a) === kljucAdrese(b); }
/** Zapis i datoteke sa stranice članka na Hrčku; hrčak brojeve u adresama ne veže međusobno. */
export function zapisHrcka(html: string): { zapis: string; datoteke: string[] } {
  return { zapis: /href="https:\/\/hrcak\.srce\.hr\/(\d+)">https:\/\/hrcak\.srce\.hr\/\1</.exec(html)?.[1] ?? "",
    datoteke: [...new Set([...html.matchAll(/https:\/\/hrcak\.srce\.hr\/file\/\d+/g)].map((m) => m[0]))] };
}
function kljucAdrese(a: string): string {
  try {
    const u = new URL(a);
    let put = u.pathname;
    try { put = decodeURIComponent(put); } catch { /* ostaje kako jest */ }
    // Isti tekst Narodnih novina ima i ELI adresu: godina/broj/oznaka.
    const nn = /^\/clanci\/sluzbeni\/(?:full\/)?(\d{4})_\d\d_(\d+)_(\d+)\.html$/.exec(put) ?? /^\/eli\/sluzbeni\/(\d{4})\/(\d+)\/(\d+)(?:\/|$)/.exec(put);
    if (nn && u.host.endsWith("narodne-novine.nn.hr")) return `nn/${nn[1]}/${nn[2]}/${nn[3]}`;
    // Hrčak istu datoteku nudi na /file/N i /clanak/N.
    if (u.host === "hrcak.srce.hr") put = put.replace(/^\/clanak\//, "/file/");
    return u.host.replace(/^www\./, "").replace(/^(\w+)\.m\.wikipedia/, "$1.wikipedia") + put.replace(/^\/(?:en|hr)(?=\/)/, "").replace(/\/$/, "").replace(/ /g, "_");
  } catch { return a; }
}

/** Najmanje osam istih riječi zaredom u isječku tražilice i zadanom tekstu. */
export function istiNiz(isjecak: string, tekst: string, n = 8): boolean {
  const nizovi = (t: string) => { const r = normalizeWords(t); return Array.from({ length: Math.max(0, r.length - n + 1) }, (_, i) => r.slice(i, i + n).join(" ")); };
  const s = new Set(nizovi(tekst));
  return isjecak.split("\n").some((d) => nizovi(d).some((x) => s.has(x)));
}
