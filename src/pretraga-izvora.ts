// Izravna pretraga tudjih izvora: tocan niz rijeci ide u trazilicu samog izvora,
// svi se kandidati otvore i usporede motorom. Tekst izvora ne sprema se nigdje.
// Koriste se samo trazilice koje robots.txt ili sluzbeni API dopustaju automatima.
import { tekstIzHtmla } from "./agent/html.ts";
import { izDabra, sazetak } from "./agent/otvoreni.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "./provjera.ts";

export interface Kandidat { url: string; /** Tekst koji je trazilica vec vratila; bez njega se stranica otvara. */ tekst?: string }
export interface Trazilica { naziv: string; trazi(niz: string): Promise<Kandidat[]>; /** Upiti za jedan odlomak, najbolji prvi; bez toga idu nizovi rijeci. */ upiti?: (odlomak: string) => string[];
  /** Vise upita u jednom zahtjevu, najvise `najvise`: rezultat je isti kao za sve upite zajedno, a posluzitelj dobije samo jedan. */
  skupno?: { najvise: number; trazi(nizovi: readonly string[]): Promise<Kandidat[]> } }
export type Dohvat = (url: string) => Promise<Uint8Array>;
export interface Dokaz { url: string; trazilica: string; podudarneRijeci: number; rijeci: number; udio: number }
export interface IshodIzravne { dokazi: Dokaz[]; upita: number; otvoreno: number; greske: string[] }

const dekodiraj = (b: Uint8Array): string => new TextDecoder().decode(b);
const json = async (dohvati: Dohvat, url: string): Promise<any> => JSON.parse(dekodiraj(await dohvati(url)));

/** Najdulje rijeci odlomka: prezive izmjenu redoslijeda, a rijetko se nadju zajedno u drugom radu. */
export const kljucneRijeci = (t: string, n: number, najkraca = 6): string => [...new Set(t.toLowerCase().match(/\p{L}+/gu) ?? [])].filter((r) => r.length >= najkraca).sort((a, b) => b.length - a.length).slice(0, n).join(" ");
/** Najdulje recenice: odlomak rada cesto uz prepisanu recenicu ima i vlastiti tekst, pa rijeci cijelog odlomka promase. */
const najduljeRecenice = (t: string, n = 2): string[] => t.split(/(?<=[.!?])\s+/).sort((a, b) => b.length - a.length).slice(0, n);
const navodnici = (t: string, duljina: number, najvise = 1): string[] => nizovi(t, najvise, duljina).map((x) => `"${x}"`);
const razliciti = (u: (string | undefined)[]): string[] => [...new Set(u.filter((x): x is string => Boolean(x)))];
/** Bez navodnika trazilica vraca propise u kojima su sve rijeci; presirok odgovor ne govori nista o odlomku. */
const NAJVISE_PROPISA = 60;
/** Narodne novine, sluzbeni dio (kategorija 1); oglasni dio robots.txt zabranjuje. Prvo tocan niz, pa sve dulje rijeci recenice, sto nadje i izmijenjen tekst. */
export function narodneNovine(dohvati: Dohvat): Trazilica {
  return { naziv: "narodne-novine", upiti: (t) => razliciti([...navodnici(t, 7, 2), ...najduljeRecenice(t, 3).map((r) => kljucneRijeci(r, 14, 4))]), async trazi(niz) {
    const p = new URLSearchParams({ upit: niz, naslovi: "ne", sortiraj: "1", kategorija: "1", rpp: "10", qtype: "3", pretraga: "da" });
    const html = dekodiraj(await dohvati(`https://narodne-novine.nn.hr/search.aspx?${p}`));
    if (!niz.startsWith('"') && Number(/([\d.]+)\s+dokumen/.exec(html)?.[1].replaceAll(".", "") ?? 0) > NAJVISE_PROPISA) return [];
    return [...new Set([...html.matchAll(/\/clanci\/sluzbeni\/\d{4}_\d\d_\d+_\d+\.html/g)].map((m) => m[0]))].map((x) => ({ url: `https://narodne-novine.nn.hr${x}` }));
  } };
}

/** Posluzitelji koji automatima zabranjuju ili odbijaju clanke; koriste se samo kad druge adrese nema. */
const ZATVORENI = /^https:\/\/(?:doaj\.org|(?:www\.|pubmed\.)?ncbi\.nlm\.nih\.gov|www\.croris\.hr|(?:www\.)?bib\.irb\.hr)\//;
/** Adrese istog rada, najbolja prva: Hrcak, druge otvorene stranice, DOI, pa zatvoreni posluzitelji; samo https. */
function straniceZapisa(adrese: readonly (string | null | undefined)[]): string[] {
  const red = (a: string) => (/^https:\/\/hrcak\.srce\.hr\/\d+$/.test(a) ? 0 : ZATVORENI.test(a) ? 3 : /^https:\/\/doi\.org\//.test(a) ? 2 : 1);
  return [...new Set(adrese.filter((a): a is string => Boolean(a)).map((a) => a.replace(/^http:/, "https:").replace("//dx.doi.org/", "//doi.org/")))].filter((a) => URL.canParse(a) && a.startsWith("https:")).sort((a, b) => red(a) - red(b));
}
/** Rijeci iz iste recenice blizu jedna drugoj, bilo kojim redom: nadje i tekst u kojem su rijeci ispustene ili premjestene. */
export function blizu(recenica: string, n = 4): string | undefined {
  const rijeci = recenica.match(/[\p{L}\p{N}-]+/gu) ?? [], izbor = new Set([...new Set(rijeci.filter((r) => /^\p{L}{5}/u.test(r)))].sort((a, b) => b.length - a.length).slice(0, n));
  return izbor.size < 3 ? undefined : `"${rijeci.filter((r) => izbor.delete(r)).join(" ")}"~25`;
}

/** OpenAIRE: sazeci iz CROSBI-ja, Hrcka, Dabra i drugih repozitorija. Sazetak stize s rezultatom, pa se stranica otvara tek uz podudaranje. */
export function openAire(dohvati: Dohvat): Trazilica {
  const trazi = async (niz: string, najvise: number): Promise<Kandidat[]> => {
    const j = await json(dohvati, `https://api.openaire.eu/graph/v2/researchProducts?${new URLSearchParams({ search: niz, pageSize: String(najvise) })}`);
    return (j.results ?? []).flatMap((r: any) => {
      const url = straniceZapisa((r.instances ?? []).flatMap((i: any) => i.urls ?? []))[0], tekst = (r.descriptions ?? []).map((d: string) => tekstIzHtmla(d)).join("\n");
      return url && tekst ? [{ url, tekst }] : [];
    });
  };
  return { naziv: "openaire", upiti: (t) => razliciti([kljucneRijeci(t, 4), ...navodnici(t, 7), ...najduljeRecenice(t).map((r) => kljucneRijeci(r, 4))]), trazi: (niz) => trazi(niz, 10),
    // Sucelje prima najvise cetiri logicka operatora.
    skupno: { najvise: 5, trazi: (n) => trazi(n.map((x) => `(${x})`).join(" OR "), 50) } };
}

/** Upit koji pogadja vise radova od ovoga nije o ovom odlomku, pa se stranice ne otvaraju. */
const NAJVISE_POGODAKA = 25;
/** OpenAlex upit s vise od pet operatora prima jednom u sekundi po kljucu, za sve radove u procesu zajedno. */
const NAJVISE_IZRAZA = 6, RAZMAK_TESKIH_MS = 1_100;
let teskiOd = 0;
export async function mjestoZaUpit(izraza: number): Promise<void> {
  if (izraza <= NAJVISE_IZRAZA) return;
  const sada = Date.now(), moje = Math.max(sada, teskiOd);
  teskiOd = moje + RAZMAK_TESKIH_MS;
  if (moje > sada) await new Promise((r) => setTimeout(r, moje - sada));
}
/** OpenAlex: puni tekst dijela radova u otvorenom pristupu. Vraca samo adrese, a clanak se otvara na izvoru, najvise dvije adrese po radu. Upit se broji u dnevnu kvotu (0,001 USD), pa su najvise tri po odlomku. */
export function openAlex(dohvati: Dohvat): Trazilica {
  const trazi = async (nizovi: readonly string[]): Promise<Kandidat[]> => {
    const poUpitu = nizovi.length > 1 ? 25 : 3;
    await mjestoZaUpit(nizovi.length);
    const j = await json(dohvati, `https://api.openalex.org/works?${new URLSearchParams({ search: nizovi.length > 1 ? nizovi.map((x) => `(${x})`).join(" OR ") : nizovi[0], "per-page": String(poUpitu), select: "id,locations,abstract_inverted_index" })}`);
    if (j.meta.count > NAJVISE_POGODAKA) {
      if (nizovi.length === 1) return [];
      // Jedan presirok upit ne smije odnijeti ostale.
      const p = nizovi.length >> 1;
      return [...await trazi(nizovi.slice(0, p)), ...await trazi(nizovi.slice(p))];
    }
    const radovi = (j.results ?? []).map((r: any) => {
      const adrese = straniceZapisa((r.locations ?? []).map((l: any) => l.landing_page_url ?? l.pdf_url)).slice(0, 2), tekst = sazetak(r.abstract_inverted_index);
      // Stranica zapisa ima samo sazetak, a on je vec u odgovoru: otvara se tek kad se podudara.
      return adrese.map((url): Kandidat => (tekst && (izDabra(url) || ZATVORENI.test(url)) ? { url, tekst } : { url }));
    }) as Kandidat[][];
    // Druga adresa ide tek nakon prvih adresa svih radova.
    return [0, 1].flatMap((n) => radovi.flatMap((a) => a[n] ? [a[n]] : []));
  };
  return { naziv: "openalex", upiti: (t) => razliciti(najduljeRecenice(t, 3).map((r) => blizu(r) ?? navodnici(r, 7)[0])), trazi: (niz) => trazi([niz]), skupno: { najvise: 16, trazi } };
}

/** DOAJ: sazeci clanaka iz casopisa u otvorenom pristupu, medju njima i s Hrcka. */
export function doaj(dohvati: Dohvat): Trazilica {
  return { naziv: "doaj", async trazi(niz) {
    const j = await json(dohvati, `https://doaj.org/api/search/articles/${encodeURIComponent(`bibjson.abstract:"${niz}"`)}?pageSize=10`);
    return (j.results ?? []).map((r: any) => ({ url: r.bibjson?.link?.find((l: any) => l.type === "fulltext")?.url ?? `https://doaj.org/article/${r.id}`, tekst: r.bibjson?.abstract }));
  } };
}

/** CORE: puni tekstovi iz repozitorija i casopisa. */
export function core(dohvati: Dohvat): Trazilica {
  return { naziv: "core", async trazi(niz) {
    const j = await json(dohvati, `https://api.core.ac.uk/v3/search/works?${new URLSearchParams({ q: `fullText:"${niz}"`, limit: "10" })}`);
    return (j.results ?? []).map((r: any) => ({ url: r.sourceFulltextUrls?.[0] ?? r.downloadUrl ?? `https://core.ac.uk/works/${r.id}`, tekst: [r.abstract, r.fullText].filter(Boolean).join("\n") || undefined }));
  } };
}

/** Nizovi uzastopnih rijeci bez interpunkcije, iz razlicitih dijelova odlomka; prednost imaju dulje rijeci. */
export function nizovi(tekst: string, najvise = 3, duljina = 7): string[] {
  let dijelovi = tekst.split(/[^\p{L}\p{N}\s-]+/u).map((d) => d.trim().split(/\s+/).filter(Boolean));
  // Popis kratkih stavki nema dovoljno dug komad; trazilice u navodnicima ionako zanemaruju zareze.
  if (!dijelovi.some((d) => d.length >= 4)) dijelovi = [dijelovi.flat()];
  const prozori: { d: number; od: number; do: number; niz: string; tezina: number }[] = [];
  for (const n of new Set([duljina, 5, 4].filter((x) => x <= duljina))) {
    dijelovi.forEach((r, d) => { for (let i = 0; i + n <= r.length; i++) { const niz = r.slice(i, i + n).join(" "); prozori.push({ d, od: i, do: i + n, niz, tezina: niz.length }); } });
    if (prozori.length) break;
  }
  const izbor: typeof prozori = [];
  for (const p of prozori.sort((a, b) => b.tezina - a.tezina)) {
    if (izbor.length === najvise) break;
    if (!izbor.some((x) => x.d === p.d && x.od < p.do && p.od < x.do)) izbor.push(p);
  }
  return izbor.map((p) => p.niz);
}

/** Pita redom i staje cim motor nadje dokaz; bez dokaza vraca najbolje sto je nasao. */
export async function provjeriIzravno(odlomak: string, trazilice: Trazilica[], otvori: (url: string) => Promise<string>, o: { najviseUpita?: number; najviseKandidata?: number; dovoljno?: number; kratki?: number } = {}): Promise<IshodIzravne> {
  const { najviseUpita = 3, najviseKandidata = 5, dovoljno = 0.5, kratki = 3 } = o, ishod: IshodIzravne = { dokazi: [], upita: 0, otvoreno: 0, greske: [] };
  // Kraci nizovi idu tek kad dulji ne uspiju: hvataju tekst u kojem je dio rijeci premjesten.
  const nizoviRijeci = [...new Set([...nizovi(odlomak, najviseUpita), ...(kratki ? nizovi(odlomak, kratki, 4) : [])])];
  await Promise.all(trazilice.map(async (t) => {
    const videno = new Set<string>();
    let nasao = false;
    for (const niz of t.upiti?.(odlomak) ?? nizoviRijeci) {
      if (nasao) return;
      let kandidati: Kandidat[];
      try { ishod.upita++; kandidati = await t.trazi(niz); } catch (g) { ishod.greske.push(`${t.naziv}: ${(g as Error).message}`); continue; }
      for (const k of kandidati.filter((x) => !videno.has(x.url)).slice(0, najviseKandidata)) {
        videno.add(k.url);
        try {
          if (k.tekst === undefined) ishod.otvoreno++;
          const r = provjeriPodudarnost(odlomak, new ZbirkaUMemoriji([{ id: "i", vrsta: "izvor", tekst: k.tekst ?? await otvori(k.url) }]));
          if (!r.podudarneRijeci) continue;
          const udio = r.podudarneRijeci / r.rijeciRada;
          ishod.dokazi.push({ url: k.url, trazilica: t.naziv, podudarneRijeci: r.podudarneRijeci, rijeci: r.rijeciRada, udio });
          if (udio >= dovoljno) nasao = true;
        } catch (g) { ishod.greske.push(`${k.url}: ${(g as Error).message}`); }
      }
    }
  }));
  ishod.dokazi.sort((a, b) => b.udio - a.udio);
  return ishod;
}
