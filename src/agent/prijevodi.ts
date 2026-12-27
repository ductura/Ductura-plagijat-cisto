// Prevedeni i prepricani odlomci: recenice rada koje nemaju podudaranje rijeci usporedjuju se po znacenju s engleskim
// izvorima. Model je LaBSE na ovom racunalu (docs/30). Popisu radova (OpenAlex) salju se samo DOI-ji navedene literature
// i kljucne rijeci sa stranice sazetka, nikad recenice rada.
import { doiStavke } from "../crossref.ts";
import type { Raspon } from "../navodi.ts";
import { stavkeLiterature } from "../popis-radova.ts";
import type { Dohvat } from "../pretraga-izvora.ts";
import { navodUzRecenicu, receniceZaUsporedbu, vektoriRecenica, NAJVISE_RECENICA, type ModelZnacenja, type MogucaSlicnost, type RecenicaTeksta } from "../znacenje.ts";
import type { StavkaLiterature } from "./literatura.ts";
import { adresaTeksta, sazetak, type Djelo } from "./otvoreni.ts";

/** `naveden`: rad ga sam navodi u literaturi. */
export interface IzvorZnacenja { url: string; naslov?: string; tekst: string; naveden?: true }
export type NalazZnacenja = Omit<MogucaSlicnost, "izvorId"> & { izvor: number };
const PO_UPITU = 50, NAJVISE_TEKSTOVA = 12, POLJA = "id,doi,title,language,ids,locations,abstract_inverted_index";

/** Redak PDF-a cesto postane zaseban odlomak. Nastavak recenice pocinje malim slovom, pa se vraca u nju; rijec rastavljena na kraju retka se spaja. */
export const spojiRetke = (t: string): string => t.replace(/(\p{Ll})[-\u00ad]\s*\n\s*(?=\p{Ll})/gu, "$1").replace(/([^\s.!?:;])[ \t]*\n\s*(?=[\p{Ll}(\d])/gu, "$1 ");

/** Engleske kljucne rijeci koje autor sam navodi uz sazetak na engleskom. */
export function engleskeKljucne(tekst: string): string[] {
  const m = /\b(?:key\s?-?words?)\s*[:\-–—]?\s*([^\n]{5,300}(?:\n(?!\s*\n)[^\n]{1,200})?)/i.exec(tekst);
  return m ? m[1].split(/[,;•]|\.\s*$/).map((x) => x.replace(/\s+/g, " ").trim()).filter((x) => /^[\p{L}\p{N} '’\-/()]{3,60}$/u.test(x)).slice(0, 8) : [];
}
export const doiLiterature = (tekst: string): string[] => [...new Set(stavkeLiterature(tekst).flatMap((r) => doiStavke(tekst.slice(...r)) ?? []))];

/** Sazeci i otvoreni tekstovi navedenih radova, zatim sazeci radova s istim kljucnim rijecima. */
export async function izvoriZaZnacenje(tekst: string, dohvati: Dohvat, otvori: (url: string) => Promise<string>, greska: (g: unknown) => void = () => {}): Promise<IzvorZnacenja[]> {
  const pitaj = async (p: Record<string, string>): Promise<Djelo[]> => {
    try { return (JSON.parse(new TextDecoder().decode(await dohvati(`https://api.openalex.org/works?${new URLSearchParams({ ...p, select: POLJA, "per-page": String(PO_UPITU) })}`))) as { results?: Djelo[] }).results ?? []; } catch (g) { greska(g); return []; }
  };
  // Znakovi | i , u DOI-ju razdvojili bi filtar.
  const doi = doiLiterature(tekst).filter((d) => !/[|,]/.test(d)).slice(0, 3 * PO_UPITU), kljucne = engleskeKljucne(tekst);
  const navedena: Djelo[] = [];
  for (let i = 0; i < doi.length; i += PO_UPITU) navedena.push(...await pitaj({ filter: `doi:${doi.slice(i, i + PO_UPITU).join("|")}` }));
  const srodna = kljucne.length >= 2 ? await pitaj({ search: kljucne.slice(0, 5).join(" "), filter: "language:en,has_abstract:true" }) : [];
  const izvori = new Map<string, IzvorZnacenja>();
  for (const d of [...navedena, ...srodna]) {
    const s = sazetak(d.abstract_inverted_index), url = d.doi ?? d.id;
    if (s && !izvori.has(url)) izvori.set(url, { url, naslov: d.title ?? undefined, tekst: s });
  }
  const tekstovi = navedena.flatMap((d) => { const t = adresaTeksta(d); return t ? [{ url: t.url, naslov: d.title ?? undefined }] : []; }).slice(0, NAJVISE_TEKSTOVA);
  await Promise.all(tekstovi.map(async (t) => { try { izvori.set(t.url, { ...t, tekst: spojiRetke(await otvori(t.url)) }); } catch (g) { greska(g); } }));
  return [...izvori.values()];
}

/** Navedena literatura koju je agent dohvatio, na bilo kojem jeziku: najvjerojatnije mjesto prepricanog i prevedenog odlomka. */
export function dohvaceniZaZnacenje(dohvat: readonly StavkaLiterature[], spremljena: (url: string) => { tekst: string } | undefined): IzvorZnacenja[] {
  const izvori = new Map<string, IzvorZnacenja>();
  for (const s of dohvat) {
    const t = (s.stanje === "tekst" || s.stanje === "sazetak") && s.url && !izvori.has(s.url) ? spremljena(s.url)?.tekst : undefined;
    if (t) izvori.set(s.url!, { url: s.url!, naslov: s.naslov, tekst: spojiRetke(t), naveden: true });
  }
  return [...izvori.values()];
}

/** Jace prepricana recenica iz literature koju rad sam navodi: blazi prag, ali uz zajednicke kljucne rijeci (mjereno u docs/30). */
const PRAG_NAVEDENOG = 0.72, ZAJEDNICKIH = 3, UDIO_ZAJEDNICKIH = 0.34;
const korijeni = (t: string): Set<string> => new Set((t.toLowerCase().match(/\p{L}{5,}/gu) ?? []).map((r) => r.slice(0, 5)));
function dijeleRijeci(a: Set<string>, b: Set<string>): boolean {
  let n = 0;
  for (const k of a) if (b.has(k)) n++;
  return n >= ZAJEDNICKIH && n >= UDIO_ZAJEDNICKIH * Math.min(a.size, b.size);
}

/** Uz vec nadjenu recenicu susjedna iz istog dijela istog izvora smije biti malo dalje: slucajan niz na oba mjesta je rijedak. */
const SUSJEDNI_POPUST = 0.06, BLIZU = 2;
/** Recenica koju je sito odbacilo; ni s cim nije slicna. */
const NISTA: number[] = [];
const slicnost = (x: Float32Array | number[], y: Float32Array | number[]) => { if (x === NISTA || y === NISTA) return 0; let b = 0; for (let k = 0; k < y.length; k++) b += x[k] * y[k]; return b; };

/** Brzi i puni model razlikuju se na istom paru najvise oko 0,02 (docs/30). */
const RUB_SITA = 0.03;
/** Puni model racuna samo recenice koje je brzi stavio blizu praga, i njihove susjede; ostale ne mogu dobiti oznaku. */
async function prosijano(model: ModelZnacenja, moje: readonly RecenicaTeksta[], njihove: readonly (readonly RecenicaTeksta[])[], izvori: readonly IzvorZnacenja[]): Promise<ModelZnacenja> {
  if (!model.sito) return model;
  const guste = async (r: readonly RecenicaTeksta[]) => (await model.sito!(r.map((x) => x.tekst))).map((v) => Float32Array.from(v)), a = await guste(moje), korijeniMojih = moje.map((x) => korijeni(x.tekst)), nuzne = new Set<string>(), poznate = new Set([...moje, ...njihove.flat()].map((x) => x.tekst));
  const uzmi = (r: readonly RecenicaTeksta[], i: number, rub: number) => { for (let k = Math.max(0, i - rub); k <= i + rub && k < r.length; k++) nuzne.add(r[k].tekst); };
  for (const [izvor, r] of njihove.entries()) (await guste(r)).forEach((y, red) => {
    let k: Set<string> | undefined;
    a.forEach((x, i) => {
      const b = slicnost(x, y);
      if (b >= model.prag - RUB_SITA) { uzmi(moje, i, BLIZU); uzmi(r, red, BLIZU); }
      else if (izvori[izvor].naveden && b >= PRAG_NAVEDENOG - RUB_SITA && dijeleRijeci(korijeniMojih[i], k ??= korijeni(r[red].tekst))) { uzmi(moje, i, 0); uzmi(r, red, 0); }
    });
  });
  return { ...model, vektori: async (t) => {
    const puni = t.filter((x) => nuzne.has(x) || !poznate.has(x)), v = puni.length ? await model.vektori(puni) : [];
    let i = 0;
    return t.map((x) => (nuzne.has(x) || !poznate.has(x) ? v[i++] : NISTA));
  } };
}

/** Za svaku nepokrivenu recenicu najblizi izvor iznad praga. Ne ulazi u postotak. */
export async function poZnacenju(rad: string, izvori: readonly IzvorZnacenja[], model: ModelZnacenja, pokriveno: readonly Raspon[]): Promise<{ izvora: number; nalazi: NalazZnacenja[] } | undefined> {
  const moje = receniceZaUsporedbu(rad, { pokriveno });
  let ukupno = moje.length;
  const njihove = izvori.map((i) => { const r = receniceZaUsporedbu(i.tekst); ukupno += r.length; return ukupno > NAJVISE_RECENICA ? [] : r; });
  if (moje.length > NAJVISE_RECENICA) return undefined;
  const uzi = await prosijano(model, moje, njihove, izvori);
  const a = await vektoriRecenica(uzi, moje), nalazi: NalazZnacenja[] = [], naj = a.map(() => ({ b: model.prag, izvor: -1, r: [0, 0] as Raspon, red: -1 })), vektori: Awaited<ReturnType<typeof vektoriRecenica>>[] = [];
  const blage = a.map(() => ({ b: PRAG_NAVEDENOG, izvor: -1, r: [0, 0] as Raspon, red: -1 })), moji = a.map((x) => korijeni(rad.slice(...x.raspon)));
  for (const [izvor, r] of njihove.entries()) {
    vektori.push(await vektoriRecenica(uzi, r));
    vektori[izvor].forEach((y, red) => a.forEach((x, i) => {
      const b = slicnost(x.vektor, y.vektor);
      if (b >= naj[i].b) naj[i] = { b, izvor, r: y.raspon, red };
      if (izvori[izvor].naveden && b >= blage[i].b && dijeleRijeci(moji[i], korijeni(izvori[izvor].tekst.slice(...y.raspon)))) blage[i] = { b, izvor, r: y.raspon, red };
    }));
  }
  const sigurni = naj.map((n) => ({ ...n }));
  a.forEach((x, i) => {
    if (sigurni[i].izvor >= 0) return;
    let najvise = model.prag - SUSJEDNI_POPUST;
    for (const s of sigurni.slice(Math.max(0, i - BLIZU), i + BLIZU + 1)) if (s && s.izvor >= 0) for (let red = Math.max(0, s.red - BLIZU); red <= s.red + BLIZU && red < vektori[s.izvor].length; red++) {
      const y = vektori[s.izvor][red], b = slicnost(x.vektor, y.vektor);
      if (red !== s.red && b >= najvise) { najvise = b; naj[i] = { b, izvor: s.izvor, r: y.raspon, red }; }
    }
  });
  a.forEach((x, i) => { const n = naj[i].izvor >= 0 ? naj[i] : blage[i]; if (n.izvor >= 0) nalazi.push({ izvor: n.izvor, pocetak: x.raspon[0], kraj: x.raspon[1], uIzvoru: { pocetak: n.r[0], kraj: n.r[1] }, navod: navodUzRecenicu(rad, x.raspon) }); });
  return { izvora: njihove.filter((r) => r.length).length, nalazi };
}
