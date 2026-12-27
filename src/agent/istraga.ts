// Istraga jednog rada: isti se agent pokrene u onoliko primjeraka koliko treba, a svi uzimaju
// odlomke iz istog reda. Redoslijed ide od najjeftinijeg: pamcenje, izravna pretraga izvora,
// pa tek onda model. Svaka se otvorena stranica usporedi s cijelim radom, zato jedan nalaz
// zatvara i druge odlomke. U izvjestaj ulazi samo ono sto je motor podudario.
import { popisLiterature, type Raspon } from "../navodi.ts";
import { nizovi, type Kandidat, type Trazilica } from "../pretraga-izvora.ts";
import { odaberiIzvore } from "./izbor.ts";
import { naViseJezgri, usporedivac } from "./usporedba.ts";
import { adreseIStavke, izLiterature, nazivi, propisi, ustaljeno, type Izdvojeno } from "../izdvajanje.ts";
import { kaoSrpski } from "../srodni.ts";
import type { Kategorija, Podudaranje } from "../provjera.ts";
import { nemaStranice } from "../uvoz/mreza.ts";
import type { Pamcenje, Spremljena } from "./pamcenje.ts";

export interface IzvorPretrage extends Trazilica { /** Bez toga trazilica dobiva svaki odlomak. */ prikladna?: (odlomak: string) => boolean }
/** Pretraga cijelog weba, npr. Haiku; vraca samo adrese, nikad zakljucak. */
export interface OpcaPretraga { naziv: string; trazi(odlomak: string): Promise<string[]> }
export interface Nalaz { url: string; pocetak: number; kraj: number; rijeci: number; kategorija: Kategorija; izPamcenja: boolean }
/** Velika gotova zbirka (src/zbirke/ormar.ts). Samo predlaze i daje tekst; o podudaranju odlucuje isti motor. */
export interface Zbirke { kandidati(rad: string): Promise<{ dio: string; dokument: number }[]>; dokument(dio: string, i: number): Promise<{ url: string; tekst: string; naslov?: string; uvezeno: number }> }
export interface OpcijeIstrage {
  zbirke?: Zbirke;
  /** Broj jezgri za usporedbu sa zbirkom; zadano sve osim jedne. */
  jezgri?: number;
  pamcenje: Pamcenje; otvori: (url: string) => Promise<string>;
  /** Nakon roka ne pocinje nista novo, a odlomci do kojih se nije stiglo broje se kao nepretrazeni. */
  rokMs?: number;
  /** Stranica bez nalaza vise ne treba. */
  pusti?: (url: string) => void;
  /** Naslov otvorene stranice, da ostane uz njezin tekst u pamcenju. */
  naslov?: (url: string) => string | undefined;
  /** Zapamcena stranica s podudaranjem otvori se ponovno: dokaz je tada danasnji i ima izgled izvornika. Ako se ne da otvoriti, vrijedi spremljeni tekst. */
  osvjezi?: (url: string) => boolean;
  /** Dohvat navedene literature; ide usporedno s pretragom, a stranice koje preda ne trose njezinu granicu. */
  literatura?: (pogledaj: (url: string) => Promise<void>) => Promise<void>;
  trazilice?: IzvorPretrage[]; opca?: OpcaPretraga;
  agenata?: number; najviseUpita?: number; najviseOpcih?: number; najviseStranica?: number; naOdlomku?: number;
}
export interface Istraga {
  nalazi: Nalaz[];
  /** Tekst stranica s nalazom, za izvjestaj i oznacene kopije. `spremljeno` ima samo stranica koja je uzeta iz pamcenja. */
  izvori: { url: string; tekst: string; spremljeno?: Pick<Spremljena, "procitano" | "naslov"> }[];
  /** Izvori izostavljeni jer im svako mjesto u radu vec pokazuju tri bolja izvora. */
  ponovljenih: number;
  /** Propisi, ustaljene formulacije i adrese, odredjeni iz svih nadenih izvora. */
  izdvojeno: Izdvojeno[];
  odlomaka: number; rijeseno: number;
  /** Odlomci do kojih se nije stiglo zbog granice potrosnje; nepoznato nije cisto. */
  nepretrazeno: number;
  /** Moguci izvori iz rezultata pretrage koji zbog roka ili granice stranica nisu otvoreni. */
  neprocitano: number;
  trosak: { upita: number; upitaIzPamcenja: number; opcih: number; opcihIzPamcenja: number; otvoreno: number; izPamcenja: number; ms: number };
  greske: Record<string, number>;
}

const NAJVISE_SRODNIH = 60;
/** Rad bez popisa literature, u komadima od 30 do 80 rijeci na granici recenice. */
export function podijeli(tekst: string): Raspon[] {
  const literatura = popisLiterature(tekst), izlaz: Raspon[] = [];
  let od = -1, do_ = 0, n = 0;
  const zatvori = () => { if (od >= 0 && n >= 8) izlaz.push([od, do_]); od = -1; n = 0; };
  for (const m of tekst.matchAll(/[^\n.!?]+(?:[.!?]+(?=\s|$)|[.!?]+|\n|$)/g)) {
    const a = m.index, b = a + m[0].length;
    if (literatura.some(([x, y]) => a < y && b > x)) { zatvori(); continue; }
    if (od < 0) od = a;
    do_ = b; n += m[0].split(/\s+/).filter(Boolean).length;
    if (n >= 80 || (n >= 30 && /[.!?\n]\s*$/.test(m[0]))) zatvori();
  }
  zatvori();
  return izlaz;
}

export async function istrazi(rad: string, o: OpcijeIstrage): Promise<Istraga> {
  const { pamcenje, trazilice = [], opca, agenata = 8, najviseUpita = 600, najviseOpcih = 30, najviseStranica = 200, naOdlomku = 10 } = o;
  const pocetak = performance.now(), odlomci = podijeli(rad), nalazi: Nalaz[] = [], greske: Record<string, number> = {};
  const trosak = { upita: 0, upitaIzPamcenja: 0, opcih: 0, opcihIzPamcenja: 0, otvoreno: 0, izPamcenja: 0, ms: 0 };
  const videno = new Map<string, Promise<void>>(), nestiglo = new Set<Raspon>(), izvori: Istraga["izvori"] = [];
  const greska = (g: unknown) => { const k = (g as Error).message.slice(0, 80); greske[k] = (greske[k] ?? 0) + 1; };

  const kraj = o.rokMs === undefined ? Infinity : pocetak + o.rokMs, isteklo = () => performance.now() >= kraj;
  const uRoku = <T>(p: Promise<T>): Promise<T> => {
    if (kraj === Infinity) return p;
    let t: NodeJS.Timeout | undefined;
    // Brojac zna okinuti djelic milisekunde prije roka, pa bi krenuo jos jedan upit.
    return Promise.race([p, new Promise<never>((_, ne) => { t = setTimeout(() => ne(new Error("isteklo vrijeme")), Math.max(0, Math.ceil(kraj - performance.now()) + 1)); })]).finally(() => clearTimeout(t));
  };

  const usporediTekst = usporedivac(rad), izracunato = new Map<string, Podudaranje[]>();
  const podudara = (tekst: string): boolean => usporediTekst(tekst).length > 0;
  function usporedi(url: string, tekst: string, izPamcenja: boolean, spremljeno?: Pick<Spremljena, "procitano" | "naslov">): void {
    upisi(url, tekst, usporediTekst(tekst), izPamcenja, spremljeno);
  }
  function upisi(url: string, tekst: string, podudaranja: readonly Podudaranje[], izPamcenja: boolean, spremljeno?: Pick<Spremljena, "procitano" | "naslov">): void {
    if (podudaranja.length) izvori.push({ url, tekst, ...(spremljeno && { spremljeno }) }); else o.pusti?.(url);
    for (const p of podudaranja)
      nalazi.push({ url, pocetak: p.pocetak, kraj: p.kraj, rijeci: p.rijeci, kategorija: p.kategorija, izPamcenja });
  }
  // Pola odlomka mora biti pokriveno dokazom; ostatak moze doci iz drugog izvora.
  function rijesen([a, b]: Raspon): boolean {
    const dijelovi = nalazi.filter((n) => n.pocetak < b && n.kraj > a).map((n) => [Math.max(a, n.pocetak), Math.min(b, n.kraj)]).sort((x, y) => x[0] - y[0]);
    let zbroj = 0, dokle = a;
    for (const [x, y] of dijelovi) { zbroj += Math.max(0, y - Math.max(x, dokle)); dokle = Math.max(dokle, y); }
    return zbroj * 2 >= b - a;
  }
  function pogledaj(url: string, izPamcenja = false, navedena = false): Promise<void> {
    let p = videno.get(url);
    if (p) return p;
    videno.set(url, p = (async () => {
      try {
        const otvori = async (): Promise<string> => {
          if (!navedena && trosak.otvoreno >= najviseStranica) throw new Error("dosegnuta granica stranica");
          if (isteklo()) throw new Error("isteklo vrijeme");
          if (!navedena) trosak.otvoreno++;
          const t = await uRoku(o.otvori(url));
          pamcenje.zapamti(url, t, o.naslov?.(url));
          return t;
        };
        const s = pamcenje.spremljena(url);
        if (!s) { usporedi(url, await otvori(), izPamcenja); return; }
        trosak.izPamcenja++;
        const zapamceno = izracunato.get(url) ?? usporediTekst(s.tekst);
        const svjez = o.osvjezi?.(url) && zapamceno.length > 0 ? await otvori().catch((g) => { if (nemaStranice(g)) throw g; greska(g); }) : undefined;
        // Promijenjena stranica na kojoj podudaranja vise nema ne brise ono sto je na njoj procitano.
        if (svjez !== undefined && podudara(svjez)) usporedi(url, svjez, izPamcenja);
        else upisi(url, s.tekst, zapamceno, izPamcenja, { procitano: s.procitano, naslov: s.naslov });
      } catch (g) { if (nemaStranice(g)) pamcenje.povuci(url); greska(g); }
    })());
    return p;
  }
  const uRedu = async <T>(posao: readonly T[], radi: (x: T) => Promise<void>) => {
    const red = [...posao];
    await Promise.all(Array.from({ length: Math.min(agenata, red.length) }, async () => { for (let x; (x = red.shift()) !== undefined;) await radi(x); }));
  };

  // Zapamcene stranice usporeduju se na vise jezgri. Sto tako ne uspije, usporedit ce `pogledaj`.
  const izPamcenja = pamcenje.kandidati(rad);
  if (izPamcenja.length >= 6) {
    const jezgre = naViseJezgri(rad, o.jezgri);
    try {
      await uRedu(izPamcenja, async ({ url }) => {
        const s = pamcenje.spremljena(url);
        if (s && !isteklo()) await uRoku(Promise.resolve(jezgre.usporedi(s.tekst))).then((p) => { izracunato.set(url, p); }, () => {});
      });
    } finally { jezgre.zatvori(); }
  }
  await uRedu(izPamcenja, (k) => pogledaj(k.url, true));
  if (o.zbirke) {
    const zbirke = o.zbirke, jezgre = naViseJezgri(rad, o.jezgri), nadeno: (() => void)[] = [];
    try {
      // Nedostupan indeks je zabiljezena greska; provjera interneta svejedno ide dalje.
      const nadi = (t: string) => uRoku(zbirke.kandidati(t)).catch((g) => { greska(g); return []; });
      // Drugo trazenje pise rad ekavicom, jer srpski izvor s hrvatskim oblicima dijeli premalo nizova da bi ga prvo predlozilo.
      const prvi = await nadi(rad), poznati = new Set(prvi.map((k) => `${k.dio}/${k.dokument}`));
      const kandidati = [...prvi, ...(await nadi(kaoSrpski(rad))).filter((k) => !poznati.has(`${k.dio}/${k.dokument}`)).slice(0, NAJVISE_SRODNIH)];
      await uRedu(kandidati.map((k, i) => ({ ...k, i })), async ({ dio, dokument, i }) => {
        if (isteklo()) return;
        try {
          const d = await uRoku(zbirke.dokument(dio, dokument));
          if (videno.has(d.url)) return;
          // Tekst iz zbirke se ne osvjezava: stotine stranica potrosile bi granicu otvaranja koju treba pretraga interneta.
          videno.set(d.url, Promise.resolve());
          const p = await uRoku(Promise.resolve(jezgre.usporedi(d.tekst)));
          trosak.izPamcenja++;
          nadeno[i] = () => upisi(d.url, d.tekst, p, true, { procitano: d.uvezeno, naslov: d.naslov });
        } catch (g) { greska(g); }
      });
    } finally { jezgre.zatvori(); }
    for (const f of nadeno) f?.(); // redom kandidata, da je izvjestaj svaki put isti
  }

  const literatura = o.literatura?.((url) => pogledaj(url, false, true)).catch(greska);
  /** Stranice iz odgovora trazilice. `pamti`: smije li se odgovor zapamtiti uz upit. */
  async function izOdgovora(k: readonly Kandidat[]): Promise<{ adrese: string[]; pamti: boolean }> {
    let samoTekst = false;
    const adrese: string[] = [];
    for (const x of k) {
      if (x.tekst === undefined) { adrese.push(x.url); continue; }
      // Tekst iz trazilice odlucuje isplati li se stranica otvoriti; pokazuje se prava stranica, a tekst samo kad se ona ne da procitati.
      if (!podudara(x.tekst)) continue;
      adrese.push(x.url);
      await pogledaj(x.url);
      if (izvori.some((i) => i.url === x.url)) continue;
      samoTekst = true;
      usporedi(x.url, x.tekst, false);
    }
    // Nalaz bez otvorene stranice ne moze se ponoviti iz adrese, pa se takav upit ne pamti.
    return { adrese, pamti: !samoTekst };
  }
  let neprocitano = 0;
  const cekaju = new Map<string, { odlomci: Set<Raspon>; glasova: number }>(), zauzeti = new Map<string, Promise<void>>();
  /**
   * Isti posluzitelj daje jednu stranicu svakih nekoliko sekundi. Zato se s njega prvo cita stranica koju je vratilo najvise
   * upita, i to do kraja s PDF-om, a stranica ciji su odlomci u medjuvremenu rijeseni preskace se.
   */
  function citaj(adrese: readonly string[], zaOdlomke: readonly Raspon[]): void {
    for (const u of new Set(adrese)) {
      if (videno.has(u) || !URL.canParse(u)) continue;
      const c = cekaju.get(u) ?? { odlomci: new Set<Raspon>(), glasova: 0 };
      cekaju.set(u, c); c.glasova++;
      for (const r of zaOdlomke) c.odlomci.add(r);
      const h = new URL(u).host;
      if (!zauzeti.has(h)) zauzeti.set(h, citajRedom(h).finally(() => zauzeti.delete(h)));
    }
  }
  async function citajRedom(host: string): Promise<void> {
    await Promise.resolve();
    for (;;) {
      let naj: string | undefined;
      for (const [u, c] of cekaju) if (new URL(u).host === host && (naj === undefined || c.glasova > cekaju.get(naj)!.glasova)) naj = u;
      if (naj === undefined) return;
      const { odlomci: za } = cekaju.get(naj)!;
      cekaju.delete(naj);
      if ([...za].every(rijesen)) continue;
      if (isteklo() || trosak.otvoreno >= najviseStranica) neprocitano++; else await pogledaj(naj);
    }
  }
  const procitane = async () => { while (zauzeti.size) await Promise.all(zauzeti.values()); };
  /** Prvi upit svih odlomaka, pa drugi upit svih, i tako redom: kad vrijeme istekne, nijedan dio rada nije ostao bez pretrage. */
  async function skupno(s: IzvorPretrage & { skupno: NonNullable<IzvorPretrage["skupno"]> }): Promise<void> {
    const moji = odlomci.map((r) => ({ r, t: rad.slice(...r) })).filter((x) => s.prikladna?.(x.t) ?? true).map(({ r, t }) => ({ r, upiti: s.upiti?.(t) ?? nizovi(t, 2) }));
    for (let k = 0; moji.some((m) => m.upiti.length > k); k++) {
      const novi = new Map<string, Raspon[]>();
      for (const { r, upiti } of moji) {
        if (upiti[k] === undefined || rijesen(r)) continue;
        const adrese = pamcenje.upit(s.naziv, upiti[k]);
        if (adrese) { trosak.upitaIzPamcenja++; citaj(adrese, [r]); } else novi.set(upiti[k], [...novi.get(upiti[k]) ?? [], r]);
      }
      const redom = [...novi], skupine = Array.from({ length: Math.ceil(redom.length / s.skupno.najvise) }, (_, i) => redom.slice(i * s.skupno.najvise, (i + 1) * s.skupno.najvise));
      await uRedu(skupine, async (sk) => {
        // Odlomak ciji je prvi upit stigao vrijedi kao pretrazen; ostali upiti samo prosiruju pretragu.
        const ostalo = () => { if (k === 0) for (const [, rr] of sk) for (const r of rr) nestiglo.add(r); };
        if (sk.every(([, rr]) => rr.every(rijesen))) return;
        if (trosak.upita >= najviseUpita || isteklo()) { ostalo(); return; }
        trosak.upita++;
        try {
          const { adrese, pamti } = await izOdgovora(await uRoku(s.skupno.trazi(sk.map(([n]) => n))));
          for (const [n] of pamti ? sk : []) pamcenje.zapamtiUpit(s.naziv, n, adrese);
          citaj(adrese, sk.flatMap(([, rr]) => rr));
        } catch (g) { greska(g); ostalo(); }
      });
    }
    await procitane();
  }
  const zajedno = trazilice.filter((s): s is IzvorPretrage & { skupno: NonNullable<IzvorPretrage["skupno"]> } => s.skupno !== undefined).map(skupno);
  await uRedu(odlomci, async (r) => {
    const t = rad.slice(...r);
    for (const s of trazilice.filter((x) => !x.skupno && (x.prikladna?.(t) ?? true))) for (const niz of s.upiti?.(t) ?? [...new Set([...nizovi(t, 2), ...nizovi(t, 2, 4)])]) {
      if (rijesen(r)) return;
      let adrese = pamcenje.upit(s.naziv, niz);
      if (adrese) trosak.upitaIzPamcenja++;
      else {
        if (trosak.upita >= najviseUpita || isteklo()) { nestiglo.add(r); return; }
        trosak.upita++;
        try {
          const o = await izOdgovora(await uRoku(s.trazi(niz)));
          adrese = o.adrese;
          if (o.pamti) pamcenje.zapamtiUpit(s.naziv, niz, adrese);
        } catch (g) { greska(g); continue; }
      }
      for (const url of adrese.slice(0, naOdlomku)) { if (rijesen(r)) return; if (isteklo()) nestiglo.add(r); await pogledaj(url); }
    }
  });

  await Promise.all(zajedno);
  if (opca) await uRedu(odlomci, async (r) => {
    if (rijesen(r)) return;
    const t = rad.slice(...r).trim();
    let adrese = pamcenje.upit(opca.naziv, t);
    if (adrese) trosak.opcihIzPamcenja++;
    else {
      if (trosak.opcih >= najviseOpcih || isteklo()) { nestiglo.add(r); return; }
      trosak.opcih++;
      try { pamcenje.zapamtiUpit(opca.naziv, t, adrese = await uRoku(opca.trazi(t))); } catch (g) { greska(g); nestiglo.add(r); return; }
      nestiglo.delete(r);
    }
    // Usporedno, jer su adrese redom s razlicitih hostova.
    await Promise.all(adrese.slice(0, naOdlomku).map((u) => pogledaj(u)));
    if (isteklo()) nestiglo.add(r);
  });

  await literatura;
  trosak.ms = Math.round(performance.now() - pocetak);
  nalazi.sort((a, b) => a.pocetak - b.pocetak || b.rijeci - a.rijeci);
  const izdvojeno = [...adreseIStavke(rad), ...propisi(rad, nalazi), ...ustaljeno(nalazi), ...izLiterature(rad, nalazi), ...nazivi(rad, nalazi)];
  const ostaju = odaberiIzvore(nalazi, rad.length);
  for (const i of izvori) if (!ostaju.has(i.url)) o.pusti?.(i.url);
  return { nalazi: nalazi.filter((n) => ostaju.has(n.url)), izvori: izvori.filter((i) => ostaju.has(i.url)), ponovljenih: izvori.length - ostaju.size, izdvojeno, odlomaka: odlomci.length, rijeseno: odlomci.filter(rijesen).length, nepretrazeno: [...nestiglo].filter((r) => !rijesen(r)).length, neprocitano, trosak, greske };
}

/** Propisi: jedina trazilica s ogranicenim podrucjem, pa joj idu samo odlomci pravnog jezika. */
export const pravniTekst = (t: string): boolean => /(?:^|[^\p{L}])(?:zakon|član(?:ak|k)|pravilnik|uredb|odluk|stav(?:ak|k)|propis|narodn\p{L}* novin|točk\p{L}* \d)/iu.test(t);
