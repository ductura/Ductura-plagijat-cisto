// Provjera podudarnosti: jedan ulaz za cijeli tijek.
// priprema teksta -> kandidati po zajednickim nizovima -> poravnanje s mjestom
// -> kategorija -> postotak. Isti ulaz uvijek daje isti izvjestaj, pa ga student
// i nastavnik vide jednako. Podudaranje je cinjenica o tekstu, ne zakljucak.
import { createHash } from "node:crypto";
import { korijenRijeci, STOP_RIJECI } from "./parafraza.ts";
import { jednakiNizovi, lanci, type Par, type PostavkeLanca } from "./poravnanje.ts";
import { imaNavod, navodnici, popisLiterature, uvuceniOdlomci, type Raspon } from "./navodi.ts";
import type { Izdvojeno, VrstaIzdvojenog } from "./izdvajanje.ts";
import { PREDLOZAK_FRAZE } from "./predlozak.ts";
import { STOP_FRAZE, stopPolozaji } from "./stop.ts";
import { pripremiTekst, type RijecTeksta, type Zapazanje } from "./tekst.ts";

export const VERZIJA_PROVJERE = "podudarnost-v4";
/** Ista vrijednost kao MIN_MATCH_WORDS na serveru. */
export const NAJMANJE_RIJECI = 8;
const N = 5;
// Manje izmjene: tri korijena zaredom za kandidate, najvise tri promijenjena
// korijena izmedju jednakih dijelova. Vrijednosti su mjerene u docs/22.
const LANAC: PostavkeLanca = { n: 3, razmak: 3, najmanjeJednakih: 6, najmanjiUdio: 0.6 };
// Kad je promijenjena svaka peta rijec, tri ista korijena zaredom su rijetka. Lanac parova hvata i takav odlomak,
// ali trazi vise jednakih korijena, jer se par lakse ponovi slucajno.
const LANAC_PAROVA: PostavkeLanca = { n: 2, razmak: 3, najmanjeJednakih: 10, najmanjiUdio: 0.5 };
/** Vise ponavljanja istog otiska u jednom izvoru ne donosi nista, a usporava. */
const NAJVISE_PONAVLJANJA = 32;

// Iste kategorije i isto znacenje kao server/domain/similarity-categories.
export const KATEGORIJE = ["correctly-cited", "cited-without-quotes", "uncited", "own-earlier"] as const;
export type Kategorija = (typeof KATEGORIJE)[number];

export interface IzvorZbirke { id: string; vrsta: "izvor" | "vlastiti-raniji"; tekst: string }
/** Polozaj je redni broj otiska, a [od, do) rijeci izvora koje otisak pokriva. */
export interface Pogodak { izvorId: string; polozaj: number; od: number; do: number }
/** Zbirka zna samo otiske i polozaje; tekst izvora provjeri ne treba. */
export interface Zbirka {
  trazi(otisci: readonly string[]): Map<string, readonly Pogodak[]>;
  vrsta(izvorId: string): IzvorZbirke["vrsta"];
  /** Zbirka zna i parove korijena. Baza ih nema: ondje bi udvostrucili broj zapisa. */
  readonly parovi?: boolean;
}

const DIJAKRITIK: Record<string, string> = { č: "c", ć: "c", ž: "z", š: "s", đ: "d" };
const oblik = (r: RijecTeksta) => r.rijec.replace(/[čćžšđ]/g, (z) => DIJAKRITIK[z]);

const hash = (x: string) => createHash("sha256").update(x).digest("hex").slice(0, 32);

interface Korijen { korijen: string; rijec: number }
export interface Otisak { hash: string; polozaj: number; od: number; do: number }
interface Otisci { rijeci: Otisak[]; korijeni: Otisak[]; parovi: Otisak[] }
const nizKorijena = (k: readonly Korijen[], n: number, oznaka: string): Otisak[] =>
  Array.from({ length: Math.max(0, k.length - n + 1) }, (_, i) => ({
    hash: oznaka + k.slice(i, i + n).map((x) => x.korijen).join(" "), polozaj: i, od: k[i].rijec, do: k[i + n - 1].rijec + 1,
  }));

const poznati = new Map<string, string>();
function korijen(rijec: string): string {
  let k = poznati.get(rijec);
  if (k === undefined) {
    k = korijenRijeci(rijec);
    if (poznati.size > 200_000) poznati.clear();
    poznati.set(rijec, k);
  }
  return k;
}
const korijeni = (rijeci: RijecTeksta[]): Korijen[] =>
  rijeci.map((r, rijec) => ({ oblik: oblik(r), rijec })).filter((x) => !STOP_RIJECI.has(x.oblik))
    .map((x) => ({ korijen: korijen(x.oblik), rijec: x.rijec })).filter((x) => x.korijen);

/** Otisci rada ili izvora: nizovi rijeci i nizovi korijena, u odvojenim prostorima. */
function otisci(rijeci: RijecTeksta[], k = korijeni(rijeci)): Otisci {
  const o = rijeci.map(oblik);
  return {
    rijeci: Array.from({ length: Math.max(0, o.length - N + 1) }, (_, i) =>
      ({ hash: hash(o.slice(i, i + N).join(" ")), polozaj: i, od: i, do: i + N })),
    korijeni: nizKorijena(k, LANAC.n, "k:").map((x) => ({ ...x, hash: hash(x.hash) })),
    parovi: nizKorijena(k, LANAC_PAROVA.n, "p:"), // samo u memoriji, zato bez sazetka
  };
}

/** Otisci izvora za upis u zbirku, bez popisa literature. */
export function otisciIzvora(tekst: string, parovi = false): { rijeci: number; otisci: Otisak[] } {
  const rijeci = bezRaspona(pripremiTekst(tekst).rijeci, popisLiterature(tekst));
  const o = otisci(rijeci);
  const ponavljanja = new Map<string, number>();
  return { rijeci: rijeci.length, otisci: [...o.rijeci, ...o.korijeni, ...(parovi ? o.parovi : [])].filter(({ hash: h }) => {
    const n = ponavljanja.get(h) ?? 0;
    ponavljanja.set(h, n + 1);
    return n < NAJVISE_PONAVLJANJA;
  }) };
}

/** Podudarni dio izvora kao tekst. Raspon rijeci je onaj iz `uIzvoru`. */
export function odlomakIzvora(tekst: string, raspon: { od: number; do: number }): string {
  return tekst.slice(...rasponIzvora(tekst, raspon));
}
/** Raspon rijeci izvora kao raspon znakova njegova teksta. */
export function rasponIzvora(tekst: string, raspon: { od: number; do: number }): [number, number] { return rasponiIzvora(tekst)(raspon); }
/** Isto za vise nalaza u istom izvoru: knjiga se priprema jednom, a ne za svaki nalaz. */
export function rasponiIzvora(tekst: string): (raspon: { od: number; do: number }) => [number, number] {
  const rijeci = bezRaspona(pripremiTekst(tekst).rijeci, popisLiterature(tekst));
  return ({ od, do: do_ }) => {
    const r = rijeci.slice(od, do_);
    return r.length === 0 ? [0, 0] : [r[0].pocetak, r[r.length - 1].kraj];
  };
}

/** Svi otisci koje provjera rada moze traziti, za dohvat iz baze odjednom. */
export function otisciRada(tekst: string, opcije: Pick<OpcijeProvjere, "tijeloDo" | "izuzmi"> = {}): Set<string> {
  const o = otisci(rijeciZaUsporedbu(tekst, pripremiTekst(tekst).rijeci, opcije).rijeci);
  return new Set([...o.rijeci, ...o.korijeni].map((x) => x.hash));
}

function rijeciZaUsporedbu(tekst: string, sve: RijecTeksta[], opcije: Pick<OpcijeProvjere, "tijeloDo" | "izuzmi">) {
  const literatura = popisLiterature(tekst.slice(0, opcije.tijeloDo));
  const bezPopisa = bezRaspona(sve, literatura), biljeske = [...(opcije.izuzmi ?? [])].sort((a, b) => a[0] - b[0]);
  return { rijeci: bezRaspona(bezPopisa, biljeske), bezPopisa, literatura, biljeske };
}

export class ZbirkaUMemoriji implements Zbirka {
  readonly parovi = true;
  private poOtisku = new Map<string, Pogodak[]>();
  private vrste = new Map<string, IzvorZbirke["vrsta"]>();

  constructor(izvori: readonly IzvorZbirke[] = []) { for (const i of izvori) this.dodaj(i); }

  dodaj(i: IzvorZbirke): void {
    if (this.vrste.has(i.id)) throw new Error(`izvor ${i.id} je vec u zbirci`);
    this.vrste.set(i.id, i.vrsta);
    for (const { hash: h, ...mjesto } of otisciIzvora(i.tekst, true).otisci) {
      const p = this.poOtisku.get(h);
      const pogodak = { izvorId: i.id, ...mjesto };
      if (p) p.push(pogodak); else this.poOtisku.set(h, [pogodak]);
    }
  }
  trazi(trazeni: readonly string[]): Map<string, readonly Pogodak[]> {
    const out = new Map<string, readonly Pogodak[]>();
    for (const o of trazeni) { const p = this.poOtisku.get(o); if (p) out.set(o, p); }
    return out;
  }
  vrsta(id: string): IzvorZbirke["vrsta"] {
    const v = this.vrste.get(id);
    if (!v) throw new Error(`nepoznat izvor ${id}`);
    return v;
  }
}

export interface Podudaranje {
  izvorId: string;
  kategorija: Kategorija;
  /** Mjesto u radu: UTF-16, kraj iskljucen. */
  pocetak: number;
  kraj: number;
  rijeci: number;
  uNavodnicima: boolean;
  /** Jednake rijeci unutar odlomka; ostalo je u radu promijenjeno i ne broji se. */
  jednako: Raspon[];
  /** Redni brojevi rijeci cijelog odlomka u izvoru, za prikaz. */
  uIzvoru: { od: number; do: number };
}
export interface IzvjestajPodudarnosti {
  verzija: string;
  /** "nije-provjeren" nikad nema postotak: nepoznato nije nula. */
  stanje: "provjeren" | "djelomicno-provjeren" | "nije-provjeren";
  razlog?: "premalo-teksta";
  postotak: number | null;
  rijeciRada: number;
  /** Nazivnik: rijeci bez popisa literature i predloska. */
  brojeneRijeci: number;
  podudarneRijeci: number;
  poKategoriji: Record<Kategorija, number>;
  podudaranja: Podudaranje[];
  izvori: { izvorId: string; rijeci: number; postotak: number }[];
  /** Koliko je kratkih podudaranja izostavljeno uz `bezPokrivenih`. */
  pokrivenih?: number;
  /** Koliko rijeci nije usporedjeno i gdje su; nikad se ne izostavlja presutno. */
  izuzeto: { literatura: number; biljeske: number; predlozak: number; /** Rijeci iz `OpcijeProvjere.izdvojeno`. */ izdvojeno?: Record<VrstaIzdvojenog, number>; mjesta: { vrsta: "literatura" | "biljeska" | "predlozak" | VrstaIzdvojenog; pocetak: number; kraj: number }[] };
  zapazanja: Zapazanje[];
  /** Stranice PDF-a bez citljivog teksta; postotak ih ne pokriva. */
  neprocitaneStranice: number[];
  /** Skenirane stranice procitane prepoznavanjem teksta. */
  prepoznateStranice?: number[];
  postavke: { najmanjeRijeci: number };
}
export interface OpcijeProvjere {
  najmanjeRijeci?: number;
  /** Tekst zadatka ili obrasca koji je zadao nastavnik; ne broji se. */
  predlosci?: readonly string[];
  /** Propisi, ustaljene formulacije i adrese (izdvajanje.ts); ne broje se, a u izvjestaju stoje s mjestom. */
  izdvojeno?: readonly Izdvojeno[];
  /** Blok-citati poznati iz datoteke (uvlaka u DOCX-u ili PDF-u). */
  blokCitati?: readonly Raspon[];
  /** Kraj glavnog teksta; popis literature trazi se samo do njega. */
  tijeloDo?: number;
  /** Dijelovi koji se ne usporedjuju, npr. biljeske s podacima o izvoru. */
  izuzmi?: readonly Raspon[];
  /**
   * Izostavlja kratka podudaranja koja u cijelosti pokriva dulji neprekinuti nalaz iste kategorije iz drugog izvora.
   * Postotak ostaje isti, krace je samo popis izvora. Tko naknadno izuzima izvore, mora racunati bez ovoga.
   */
  bezPokrivenih?: boolean;
  /** Prima kategoriju svake podudarne rijeci, po njezinu pocetku; treba prikazu koji postotak racuna uz druge postavke. */
  rijeciPoKategoriji?: Map<number, Kategorija>;
}
/** Najvise rijeci kratkog podudaranja i koliko dulji nalaz mora biti dulji. */
const KRATKO = 12, DULJE = 3;
function pokriveno(p: Podudaranje, svi: readonly Podudaranje[]): boolean {
  return p.rijeci <= KRATKO && svi.some((q) => q.izvorId !== p.izvorId && q.kategorija === p.kategorija && q.jednako.length === 1
    && q.pocetak <= p.pocetak && q.kraj >= p.kraj && q.rijeci >= p.rijeci + DULJE);
}

const bezRaspona = (r: RijecTeksta[], x: readonly Raspon[]) => {
  let i = 0; // rasponi su redom
  return r.filter((w) => { while (i < x.length && w.pocetak >= x[i][1]) i++; return i === x.length || w.pocetak < x[i][0]; });
};

/** Po izvoru: pogoci nad rijecima i pogoci nad korijenima. */
interface Pogoci { rijeci: Par[]; korijeni: Par[]; parovi: Par[]; mjesta: Map<number, readonly [number, number]>; krajevi: Map<number, readonly [number, number]> }
function pogociPoIzvoru(otisci: Otisci, zbirka: Zbirka): Map<string, Pogoci> {
  const out = new Map<string, Pogoci>();
  const vrste = zbirka.parovi ? ["rijeci", "korijeni", "parovi"] as const : ["rijeci", "korijeni"] as const;
  const nadeno = zbirka.trazi([...new Set(vrste.flatMap((v) => otisci[v].map((o) => o.hash)))]);
  for (const vrsta of vrste) {
    for (const o of otisci[vrsta]) for (const p of nadeno.get(o.hash) ?? []) {
      let l = out.get(p.izvorId);
      if (!l) out.set(p.izvorId, l = { rijeci: [], korijeni: [], parovi: [], mjesta: new Map(), krajevi: new Map() });
      l[vrsta].push([o.polozaj, p.polozaj]);
      // Prvi i zadnji par ili trojka lanca kazu gdje on u izvoru pocinje i zavrsava.
      if (vrsta === "korijeni") l.mjesta.set(p.polozaj, [p.od, p.do]);
      if (vrsta === "parovi") l.krajevi.set(p.polozaj, [p.od, p.do]);
    }
  }
  return out;
}

/** Podudaran odlomak u rednim brojevima rijeci. Dijelovi su jednake rijeci unutar njega. */
interface Odlomak { od: number; do: number; izvorOd: number; izvorDo: number; dijelovi: [number, number][] }

/** Jednaki nizovi i odlomci s manjim izmjenama; preklopljeni se spajaju u jedan. */
function odlomci(p: Pogoci, k: readonly Korijen[], najmanje: number): Odlomak[] {
  const izLanaca = (pogoci: [number, number][], mjesta: Pogoci["mjesta"], postavke: PostavkeLanca): Odlomak[] => lanci(pogoci, postavke).map((l) => ({
    od: k[l.od].rijec, do: k[l.do - 1].rijec + 1,
    izvorOd: mjesta.get(l.izvorOd)![0], izvorDo: mjesta.get(l.izvorDo - postavke.n)![1],
    dijelovi: l.dijelovi.map(([a, b]) => [k[a].rijec, k[b - 1].rijec + 1] as [number, number]),
  }));
  const svi: Odlomak[] = [...izLanaca(p.korijeni, p.mjesta, LANAC), ...izLanaca(p.parovi, p.krajevi, LANAC_PAROVA)];
  for (const n of jednakiNizovi(p.rijeci, N, najmanje)) {
    svi.push({ od: n.od, do: n.do, izvorOd: n.izvorOd, izvorDo: n.izvorOd + n.do - n.od, dijelovi: [[n.od, n.do]] });
  }
  svi.sort((a, b) => a.od - b.od || b.do - a.do);
  const out: Odlomak[] = [];
  for (const o of svi) {
    const z = out[out.length - 1];
    // Spaja se samo ono sto je i u izvoru na istom mjestu.
    if (z && o.od < z.do && o.izvorOd < z.izvorDo && z.izvorOd < o.izvorDo) {
      z.do = Math.max(z.do, o.do);
      z.izvorOd = Math.min(z.izvorOd, o.izvorOd);
      z.izvorDo = Math.max(z.izvorDo, o.izvorDo);
      z.dijelovi = spoji([...z.dijelovi, ...o.dijelovi]);
    } else out.push({ ...o, dijelovi: spoji(o.dijelovi) });
  }
  return out;
}

function spoji(d: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of [...d].sort((x, y) => x[0] - y[0])) {
    const z = out[out.length - 1];
    if (z && a <= z[1]) z[1] = Math.max(z[1], b); else out.push([a, b]);
  }
  return out;
}

function rijeciPredloska(rijeci: RijecTeksta[], predlosci: readonly string[]): Set<number> {
  const out = stopPolozaji(rijeci.map((r) => r.rijec), [...STOP_FRAZE, ...PREDLOZAK_FRAZE]);
  const zbirka = new ZbirkaUMemoriji(predlosci.map((tekst, i) => ({ id: String(i), vrsta: "izvor", tekst })));
  for (const pogoci of pogociPoIzvoru(otisci(rijeci), zbirka).values()) {
    for (const n of jednakiNizovi(pogoci.rijeci, N, N)) for (let i = n.od; i < n.do; i++) out.add(i);
  }
  return out;
}

/** Dijelovi teksta iz predloska ili ustaljene fraze; ne usporedjuju se ni po znacenju. */
export function rasponiPredloska(tekst: string, predlosci: readonly string[] = []): Raspon[] {
  const { rijeci } = pripremiTekst(tekst);
  const p = [...rijeciPredloska(rijeci, predlosci)].map((i): [number, number] => [i, i + 1]);
  return spoji(p).map(([a, b]) => [rijeci[a].pocetak, rijeci[b - 1].kraj]);
}

/** Dijeli niz na dijelove unutar i izvan navodnika; dio do 3 rijeci ide uz susjeda. */
function podijeli(n: Odlomak, oznaka: (i: number) => number): { od: number; do: number; navodnik: number }[] {
  const d: { od: number; do: number; navodnik: number }[] = [];
  for (let i = n.od; i < n.do; i++) {
    const o = oznaka(i), z = d[d.length - 1];
    if (z && z.navodnik === o) z.do = i + 1; else d.push({ od: i, do: i + 1, navodnik: o });
  }
  while (d.length > 1) {
    const k = d.findIndex((x) => x.do - x.od < 4);
    if (k < 0) break;
    const s = k === 0 ? 1 : k === d.length - 1 || d[k - 1].do - d[k - 1].od >= d[k + 1].do - d[k + 1].od ? k - 1 : k + 1;
    d[s].od = Math.min(d[s].od, d[k].od);
    d[s].do = Math.max(d[s].do, d[k].do);
    d.splice(k, 1);
  }
  for (let i = d.length - 1; i > 0; i--) {
    if (d[i].navodnik === d[i - 1].navodnik) { d[i - 1].do = d[i].do; d.splice(i, 1); }
  }
  return d;
}

function priprema(tekst: string, opcije: Pick<OpcijeProvjere, "tijeloDo" | "izuzmi">) {
  const { rijeci: sve, zapazanja } = pripremiTekst(tekst), z = rijeciZaUsporedbu(tekst, sve, opcije), k = korijeni(z.rijeci);
  return { sve, zapazanja, ...z, k, otisci: otisci(z.rijeci, k), navodi: navodnici(tekst), uvuceno: uvuceniOdlomci(tekst) };
}
/** Agent isti rad usporeduje s vise stotina izvora, jedan po jedan: zadnja se priprema pamti i samo se cita. */
let zadnja: { tekst: string; p: ReturnType<typeof priprema> } | undefined;
function pripremiRad(tekst: string, opcije: OpcijeProvjere): ReturnType<typeof priprema> {
  if (opcije.tijeloDo !== undefined || opcije.izuzmi) return priprema(tekst, opcije);
  if (zadnja?.tekst !== tekst) zadnja = { tekst, p: priprema(tekst, {}) };
  return zadnja.p;
}

export function provjeriPodudarnost(tekst: string, zbirka: Zbirka, opcije: OpcijeProvjere = {}): IzvjestajPodudarnosti {
  const najmanje = Math.max(N, opcije.najmanjeRijeci ?? NAJMANJE_RIJECI);
  const { sve, zapazanja, rijeci, literatura, biljeske, bezPopisa, k, otisci: otisciRada, navodi, uvuceno } = pripremiRad(tekst, opcije);
  const predlozak = rijeciPredloska(rijeci, opcije.predlosci ?? []);
  const stalno = new Set(predlozak), izdvojenih: Record<VrstaIzdvojenog, number> = { propis: 0, ustaljeno: 0, adresa: 0 };
  for (const x of opcije.izdvojeno ?? []) rijeci.forEach((r, i) => { if (r.pocetak >= x.pocetak && r.kraj <= x.kraj && !predlozak.has(i)) { predlozak.add(i); izdvojenih[x.vrsta]++; } });
  const izvjestaj: IzvjestajPodudarnosti = {
    verzija: VERZIJA_PROVJERE, stanje: "provjeren", postotak: 0,
    rijeciRada: sve.length, brojeneRijeci: rijeci.length - predlozak.size, podudarneRijeci: 0,
    poKategoriji: { "correctly-cited": 0, "cited-without-quotes": 0, uncited: 0, "own-earlier": 0 },
    podudaranja: [], izvori: [],
    izuzeto: { literatura: sve.length - bezPopisa.length, biljeske: bezPopisa.length - rijeci.length, predlozak: stalno.size, ...(opcije.izdvojeno && { izdvojeno: izdvojenih }), mjesta: [
      ...literatura.map(([pocetak, kraj]) => ({ vrsta: "literatura" as const, pocetak, kraj })),
      ...biljeske.map(([pocetak, kraj]) => ({ vrsta: "biljeska" as const, pocetak, kraj })),
      ...(opcije.izdvojeno ?? []).map(({ vrsta, pocetak, kraj }) => ({ vrsta, pocetak, kraj })),
      ...spoji([...stalno].map((i) => [i, i + 1])).map(([a, b]) => ({ vrsta: "predlozak" as const, pocetak: rijeci[a].pocetak, kraj: rijeci[b - 1].kraj })),
    ].sort((a, b) => a.pocetak - b.pocetak) },
    zapazanja, neprocitaneStranice: [], postavke: { najmanjeRijeci: najmanje },
  };
  // Kraci tekst od najkraceg podudaranja ne moze se usporediti.
  // Ako je sve izuzeto, nista nije usporedjeno, pa to nije 0 %.
  if (sve.length < najmanje || izvjestaj.brojeneRijeci === 0) {
    return { ...izvjestaj, stanje: "nije-provjeren", razlog: "premalo-teksta", postotak: null };
  }

  const blokovi = [...(opcije.blokCitati ?? []), ...uvuceno];
  const navodeno = [...navodi, ...blokovi];
  const oznaka = (i: number) => navodeno.findIndex(([a, b]) => rijeci[i].pocetak >= a && rijeci[i].kraj <= b);
  const brojene = (od: number, do_: number) => {
    let n = 0;
    for (let i = od; i < do_; i++) if (!predlozak.has(i)) n++;
    return n;
  };
  // Rijec pripada kategoriji jednom, i kad je u vise izvora; izvor ima prednost pred ranijim radom.
  const kategorijaRijeci = new Map<number, Kategorija>(), rijeciNalaza = new Map<Podudaranje, number[]>();
  for (const [izvorId, pogoci] of pogociPoIzvoru(otisciRada, zbirka)) {
    const raniji = zbirka.vrsta(izvorId) === "vlastiti-raniji";
    for (const n of odlomci(pogoci, k, najmanje)) {
      if (n.dijelovi.reduce((a, [x, y]) => a + brojene(x, y), 0) < najmanje) continue; // samo uobicajena fraza ili obrazac
      for (const d of podijeli(n, oznaka)) {
        const jednako = n.dijelovi.map(([x, y]) => [Math.max(x, d.od), Math.min(y, d.do)] as const).filter(([x, y]) => x < y);
        if (jednako.length === 0) continue;
        // Umetnuta zagrada s navodom ili promijenjena rijec na rubu nije dio odlomka.
        const pocetak = rijeci[jednako[0][0]].pocetak, kraj = rijeci[jednako[jednako.length - 1][1] - 1].kraj;
        const uNavodnicima = d.navodnik >= 0;
        const s: Raspon = uNavodnicima ? navodeno[d.navodnik] : [pocetak, kraj];
        // U blok-citatu navod stoji unutar odlomka, na njegovu kraju.
        const navedeno = imaNavod(tekst, s) || (d.navodnik >= navodi.length && imaNavod(tekst, [pocetak, kraj]));
        const kategorija: Kategorija = raniji ? "own-earlier"
          : navedeno ? (uNavodnicima ? "correctly-cited" : "cited-without-quotes") : "uncited";
        const nalaz: Podudaranje = {
          izvorId, kategorija, pocetak, kraj, uNavodnicima,
          rijeci: jednako.reduce((a, [x, y]) => a + brojene(x, y), 0),
          jednako: jednako.map(([x, y]) => [rijeci[x].pocetak, rijeci[y - 1].kraj]),
          uIzvoru: { od: n.izvorOd, do: n.izvorDo },
        }, svoje: number[] = [];
        izvjestaj.podudaranja.push(nalaz);
        rijeciNalaza.set(nalaz, svoje);
        for (const [x, y] of jednako) for (let i = x; i < y; i++) {
          if (predlozak.has(i)) continue;
          if (kategorija !== "correctly-cited") svoje.push(i);
          const stara = kategorijaRijeci.get(i);
          if (stara === undefined || stara === "own-earlier") kategorijaRijeci.set(i, kategorija);
        }
      }
    }
  }
  if (opcije.bezPokrivenih) {
    const svi = izvjestaj.podudaranja;
    izvjestaj.podudaranja = svi.filter((p) => !pokriveno(p, svi));
    izvjestaj.pokrivenih = svi.length - izvjestaj.podudaranja.length;
  }
  const poIzvoru = new Map<string, Set<number>>();
  for (const p of izvjestaj.podudaranja) {
    const s = poIzvoru.get(p.izvorId) ?? new Set();
    poIzvoru.set(p.izvorId, s);
    for (const i of rijeciNalaza.get(p)!) s.add(i);
  }
  for (const [izvorId, s] of poIzvoru) if (s.size > 0) izvjestaj.izvori.push({ izvorId, rijeci: s.size, postotak: postotak(s.size, izvjestaj.brojeneRijeci) });
  for (const [i, k] of kategorijaRijeci) { izvjestaj.poKategoriji[k]++; opcije.rijeciPoKategoriji?.set(rijeci[i].pocetak, k); }
  izvjestaj.podudarneRijeci = kategorijaRijeci.size - izvjestaj.poKategoriji["correctly-cited"];
  izvjestaj.postotak = postotak(izvjestaj.podudarneRijeci, izvjestaj.brojeneRijeci);
  izvjestaj.podudaranja.sort((a, b) => a.pocetak - b.pocetak || b.kraj - a.kraj || (a.izvorId < b.izvorId ? -1 : 1));
  izvjestaj.izvori.sort((a, b) => b.rijeci - a.rijeci || (a.izvorId < b.izvorId ? -1 : 1));
  return izvjestaj;
}

/** Jedna decimala; malo podudaranje ne zaokruzuje se na nulu, ni gotovo cijelo na 100. */
export function postotak(dio: number, cijelo: number): number {
  if (dio === 0 || cijelo === 0) return 0;
  const p = Math.round((dio / cijelo) * 1000) / 10;
  if (p === 0) return 0.1;
  return p === 100 && dio < cijelo ? 99.9 : p;
}
