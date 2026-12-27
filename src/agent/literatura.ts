// Dohvat navedene literature: za svaku stavku popisa nadje otvoreni tekst, preda ga usporedbi i zapamti za kasnije radove.
// Van idu samo naslov, DOI i poveznica iz stavke, nikad tekst rada. Naplata, prijava i robots.txt se ne zaobilaze,
// a datoteke iz Dabra se ne preuzimaju (docs/27): za takav rad ostaje poveznica.
import { doiStavke, mogucRad } from "../crossref.ts";
import { kljuc, mogucNaslov, pronadji, stavkeLiterature, type NadenRad, type ProvjeraLiterature, type RadPopisa } from "../popis-radova.ts";
import { mjestoZaUpit, type Dohvat } from "../pretraga-izvora.ts";
import { javnaAdresa } from "./citac.ts";
import { adresaTeksta, izDabra, sazetak, type Djelo } from "./otvoreni.ts";
import type { Pamcenje } from "./pamcenje.ts";

/** `tekst`: usporedjen je cijeli tekst; `sazetak`: samo sazetak; `bez-teksta`: rad postoji, ali otvorenog teksta nema; `nije-stiglo`: nije ni pokusano do kraja. */
export type StanjeStavke = "tekst" | "sazetak" | "bez-teksta" | "nije-nadeno" | "nije-stiglo";
export interface StavkaLiterature { pocetak: number; kraj: number; stanje: StanjeStavke; url?: string; naslov?: string }
/** Zapis u pamcenju; `naslov` i `autori` sluze da se ista literatura prepozna i kad je drukcije napisana. */
export interface Navod { stanje: Exclude<StanjeStavke, "nije-stiglo">; url?: string; naslov?: string; autori?: string; godina?: number; licenca?: string }
export interface OpcijeLiterature {
  pamcenje: Pamcenje; dohvati: Dohvat; otvori: (url: string) => Promise<string>;
  /** Usporedi rad s ovom stranicom i zapamti je. */
  pogledaj: (url: string) => Promise<void>;
  /** Radovi koje su vec nasli Hrcak, Dabar, Lekta ili Crossref. */
  prije?: Promise<ProvjeraLiterature | null | undefined>;
  /** Vlastite datoteke za izvore kojih nema na internetu; idu prije mreze. */
  prilozeno?: readonly { url: string; tekst: string }[];
  rokMs?: number; greska?: (g: unknown) => void;
}

const POLJA = "id,doi,title,publication_year,ids,authorships,locations,abstract_inverted_index", PO_DOI = 50, PO_NASLOVU = 8, NAJVISE_STAVKI = 200, USPOREDNO = 12;
/** Knjiznice s neovlastenim kopijama ne otvaraju se ni kad ih rad navodi. */
const NEOVLASTENE = /(?:^|\.)(?:sci-hub|libgen|booksc|bookzz|b-ok|z-lib|z-library|annas-archive)\./i;
/** Ispod ovoga je stranica rada samo sazetak; navedena web-stranica smije biti kratka. */
const PUN_RAD = 1500, PUNA_STRANICA = 120;
const brojRijeci = (t: string): number => t.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;

/** Poveznica iz stavke; DOI ima svoj put. */
export function poveznica(stavka: string): string | undefined {
  const u = /https?:\/\/[^\s"<>\])]+|\bwww\.[^\s"<>\])]+/i.exec(stavka)?.[0].replace(/[.,;:]+$/, "").replace(/^www\./i, "https://www.").replace(/^http:/i, "https:");
  return u && javnaAdresa(u) && !NEOVLASTENE.test(new URL(u).host) && !/^(?:dx\.)?doi\.org$/i.test(new URL(u).host) ? u : undefined;
}
const autori = (d: Djelo): string => (d.authorships ?? []).map((a) => { const r = (a.author?.display_name ?? "").trim().split(/\s+/); return r.length > 1 ? `${r.at(-1)}, ${r.slice(0, -1).join(" ")}` : r[0]; }).filter(Boolean).join("; ");
const kaoRad = (d: Djelo): RadPopisa => ({ naslov: (d.title ?? "").replace(/<[^>]*>/g, ""), autori: autori(d), ...(d.publication_year && { godina: d.publication_year }), url: d.doi ?? d.id });
/** Glavni naslov bez znakova koji u upitu nesto znace. */
const uUpit = (n: string): string => n.split(/\s*:\s|,\s+(?=\p{Lu})|\s\(|\s\/\/\s/u)[0].replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 14).join(" ");
/** Naslovi za katalog; kratak naslov nasao bi stotine tudjih radova. */
const zaUpit = (stavka: string): string[] => [...new Set(mogucNaslov(stavka).slice(0, 2).map(uUpit))].filter((n) => n.split(" ").length >= 3);
const kljucevi = (stavka: string): string[] => { const p = poveznica(stavka), d = doiStavke(stavka); return [...(d ? [`doi:${d.toLowerCase()}`] : []), ...mogucNaslov(stavka).map(kljuc), ...(p ? [p] : [])]; };

/** Je li otvoreni dokument bas navedeni rad: gotovo sve rijeci naslova stoje pri pocetku. */
export function jeTajRad(naslov: string, tekst: string): boolean {
  const pocetak = kljuc(tekst.slice(0, 12_000)), k = kljuc(naslov.split(/\s*:\s/)[0]);
  if (k.length >= 12 && pocetak.includes(k)) return true;
  const r = naslov.split(/\s+/).map(kljuc).filter((x) => x.length > 3);
  return r.length >= 4 && r.filter((x) => pocetak.includes(x)).length >= 0.85 * r.length;
}

/** Za svaki izvor stavka popisa u kojoj je naveden. Trazi naslov i prezime na pocetku izvora ili istu poveznicu, pa radi i bez mreze. */
export function navedeniIzvori(rad: string, izvori: readonly { url: string; tekst: string }[], dohvat: readonly StavkaLiterature[] = []): Map<string, [number, number]> {
  const izlaz = new Map<string, [number, number]>(), stavke = stavkeLiterature(rad).map(([a, b]) => { const t = rad.slice(a, b); return { a, b, veza: poveznica(t), naslovi: mogucNaslov(t).map((n) => kljuc(uUpit(n))).filter((n) => n.length >= 25), prezime: kljuc(/\p{Lu}[\p{L}’'-]{2,}/u.exec(t)?.[0] ?? "") }; });
  for (const { url, tekst } of izvori) {
    const d = dohvat.find((x) => x.url === url), pocetak = kljuc(tekst.slice(0, 3000));
    const s = d ? { a: d.pocetak, b: d.kraj } : stavke.find((x) => x.veza === url || (x.prezime && pocetak.includes(x.prezime) && x.naslovi.some((n) => pocetak.includes(n))));
    if (s) izlaz.set(url, [s.a, s.b]);
  }
  return izlaz;
}

/** Zapamceni navod vrijedi za stavku samo ako ga potvrdjuju naslov i autor, ili ista poveznica odnosno DOI. */
function izPamcenja(stavka: string, p: Pamcenje): Navod | undefined {
  for (const k of kljucevi(stavka)) {
    const n = p.navod(k);
    if (n && (/^(?:https:|doi:)/.test(k) || n.stanje === "nije-nadeno" || pronadji(stavka, [{ naslov: n.naslov ?? "", autori: n.autori ?? "", godina: n.godina, url: n.url ?? "" }]))) return n;
  }
  return undefined;
}

export async function dohvatiLiteraturu(tekst: string, o: OpcijeLiterature): Promise<StavkaLiterature[]> {
  const kraj = Date.now() + (o.rokMs ?? 180_000), isteklo = () => Date.now() >= kraj, greska = o.greska ?? (() => {});
  const uRoku = <T>(p: Promise<T>): Promise<T> => { let t: NodeJS.Timeout | undefined; return Promise.race([p, new Promise<never>((_, ne) => { t = setTimeout(() => ne(new Error("isteklo vrijeme")), Math.max(0, kraj - Date.now())); })]).finally(() => clearTimeout(t)); };
  const stavke = stavkeLiterature(tekst).map(([pocetak, k]) => ({ pocetak, kraj: k, tekst: tekst.slice(pocetak, k), stanje: "nije-stiglo" as StanjeStavke, url: undefined as string | undefined, naslov: undefined as string | undefined }));
  type Stavka = (typeof stavke)[number];
  const upisi = (s: Stavka, n: Navod, pamti = true): void => {
    s.stanje = n.stanje; s.url = n.url; s.naslov = n.naslov;
    if (pamti) for (const k of new Set([...kljucevi(s.tekst), ...(n.naslov && n.autori ? [kljuc(n.naslov)] : [])])) o.pamcenje.zapamtiNavod(k, n);
  };
  const posao: Stavka[] = [];
  const pogledaj = (url: string) => uRoku(o.pogledaj(url)).catch(greska);
  const ranije: Promise<void>[] = [];
  for (const p of o.prilozeno ?? []) ranije.push(pogledaj(p.url));
  for (const s of stavke.slice(0, NAJVISE_STAVKI)) {
    const moja = o.prilozeno?.find((p) => mogucNaslov(s.tekst).some((n) => kljuc(uUpit(n)).length >= 12 && jeTajRad(uUpit(n), p.tekst)));
    if (moja) { upisi(s, { stanje: "tekst", url: moja.url }, false); continue; }
    const n = izPamcenja(s.tekst, o.pamcenje);
    if (!n) { posao.push(s); continue; }
    upisi(s, n, false);
    if (n.url && (n.stanje === "tekst" || n.stanje === "sazetak")) ranije.push(pogledaj(n.url));
  }
  await Promise.all(ranije);

  /** Navedena poveznica zna voditi na naslovnicu ili drugu stranicu: tada se usporedi, ali se ne tvrdi da je izvor procitan. */
  const spominje = (s: Stavka, t: string): boolean => { const n = mogucNaslov(s.tekst), cijeli = kljuc(t); return n.length === 0 || n.some((x) => { const r = x.split(/\s+/).map(kljuc).filter((y) => y.length > 3); return r.filter((y) => cijeli.includes(y)).length >= 0.6 * r.length; }); };
  /** Otvori kandidata; `naslov` se provjerava samo za rad koji nije naveden vlastitom poveznicom. */
  const otvori = async (s: Stavka, url: string, naslov?: string): Promise<Navod["stanje"] | undefined> => {
    if (isteklo()) throw new Error("isteklo vrijeme");
    const t = o.pamcenje.spremljena(url)?.tekst ?? await uRoku(o.otvori(url));
    if (naslov && !jeTajRad(naslov, t)) return undefined;
    const n = brojRijeci(t);
    if (n < (naslov ? 60 : PUNA_STRANICA)) return undefined;
    await uRoku(o.pogledaj(url));
    return naslov ? (n < PUN_RAD ? "sazetak" : "tekst") : spominje(s, t) ? "tekst" : undefined;
  };
  const probaj = async (s: Stavka, url: string, naslov?: string): Promise<Navod["stanje"] | undefined> => { try { return await otvori(s, url, naslov); } catch (g) { greska(g); return undefined; } };
  const pitaj = async (p: Record<string, string>): Promise<Djelo[] | undefined> => {
    if (isteklo()) return undefined;
    try { return (JSON.parse(new TextDecoder().decode(await uRoku(o.dohvati(`https://api.openalex.org/works?${new URLSearchParams({ ...p, select: POLJA, "per-page": "100" })}`)))) as { results?: Djelo[] }).results; } catch (g) { greska(g); return undefined; }
  };

  // Katalog se pita skupno, prije otvaranja: jedan upit za osam naslova ili pedeset DOI-ja.
  const djela = new Map<Stavka, Djelo>(), pitano = new Set<Stavka>();
  const potvrdi = (skup: Stavka[], d: Djelo[]) => { for (const s of skup) { const r = pronadji(s.tekst, d.map(kaoRad).filter((x) => mogucRad(s.tekst, x))), x = r && d.find((y) => (y.doi ?? y.id) === r.url); if (x) djela.set(s, x); } };
  const sDoi = posao.filter((s) => { const d = doiStavke(s.tekst); return d && !/[|,]/.test(d); });
  for (let i = 0; i < sDoi.length; i += PO_DOI) { const skup = sDoi.slice(i, i + PO_DOI), d = await pitaj({ filter: `doi:${skup.map((s) => doiStavke(s.tekst)).join("|")}` }); if (d) potvrdi(skup, d); }
  const sNaslovom = posao.filter((s) => !djela.has(s) && zaUpit(s.tekst).length > 0);
  for (let i = 0; i < sNaslovom.length; i += PO_NASLOVU) {
    const skup = sNaslovom.slice(i, i + PO_NASLOVU), naslovi = skup.flatMap((s) => zaUpit(s.tekst));
    await mjestoZaUpit(naslovi.length);
    const d = await pitaj({ filter: `title.search:(${naslovi.map((n) => `"${n}"`).join(" OR ")})` });
    if (d) { potvrdi(skup, d); for (const s of skup) pitano.add(s); }
  }
  for (const s of posao) if (!sNaslovom.includes(s)) pitano.add(s);
  const prije = new Map<number, NadenRad>(((await uRoku(Promise.resolve(o.prije)).catch(() => undefined))?.nadeno ?? []).map((n) => [n.pocetak, n]));

  const jedna = async (s: Stavka): Promise<void> => {
    const d = djela.get(s), domaci = prije.get(s.pocetak), rad = d ? kaoRad(d) : domaci, svoja = poveznica(s.tekst);
    const opis = rad && { naslov: rad.naslov, autori: rad.autori, ...(rad.godina !== undefined && { godina: rad.godina }) };
    const izdavac = d && adresaTeksta(d);
    // Otvorena stranica bez izravnog PDF-a (npr. Hrcak) sama navodi gdje je tekst.
    const stranica = d?.locations?.find((m) => m.is_oa && m.landing_page_url && !/doi\.org\//.test(m.landing_page_url))?.landing_page_url?.replace(/^http:/, "https:");
    const kandidati = [svoja && { url: svoja }, izdavac && { ...izdavac, naslov: rad!.naslov }, stranica && { url: stranica, naslov: rad!.naslov }, domaci && { url: domaci.url, naslov: domaci.naslov }]
      .filter((x): x is { url: string; naslov?: string; licenca?: string } => Boolean(x) && javnaAdresa((x as { url: string }).url) && !izDabra((x as { url: string }).url) && !/^https:\/\/doi\.org\//.test((x as { url: string }).url));
    let najbolji: Navod | undefined;
    for (const k of kandidati.filter((x, i) => kandidati.findIndex((y) => y.url === x.url) === i)) {
      const stanje = await probaj(s, k.url, k.naslov);
      if (stanje && (!najbolji || stanje === "tekst")) najbolji = { ...opis, stanje, url: k.url, ...(k.licenca && { licenca: k.licenca }) };
      if (stanje === "tekst") break;
    }
    if (najbolji?.stanje !== "tekst" && isteklo()) { if (najbolji) upisi(s, najbolji, false); return; }
    const kratko = d && sazetak(d.abstract_inverted_index);
    if (!najbolji && d && kratko && brojRijeci(kratko) >= 60) {
      const url = d.doi ?? d.id;
      o.pamcenje.zapamti(url, `${d.title}\n${kratko}`, d.title ?? undefined);
      await pogledaj(url);
      najbolji = { ...opis, stanje: "sazetak", url };
    }
    if (najbolji) upisi(s, najbolji);
    else if (rad) upisi(s, { ...opis, stanje: "bez-teksta", url: rad.url });
    else if (svoja) upisi(s, { stanje: "bez-teksta", url: svoja });
    else if (pitano.has(s)) upisi(s, { stanje: "nije-nadeno" });
  };
  const red = [...posao];
  await Promise.all(Array.from({ length: USPOREDNO }, async () => { for (let s; (s = red.shift()) && !isteklo();) await jedna(s); }));
  return stavke.map(({ pocetak, kraj: k, stanje, url, naslov }) => ({ pocetak, kraj: k, stanje, ...(url && { url }), ...(naslov && { naslov }) }));
}
