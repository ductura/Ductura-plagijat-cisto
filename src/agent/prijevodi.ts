// Prevedeni i prepricani odlomci: recenice rada koje nemaju podudaranje rijeci usporedjuju se po znacenju s engleskim
// izvorima. Model je LaBSE na ovom racunalu (docs/30). Popisu radova (OpenAlex) salju se samo DOI-ji navedene literature
// i kljucne rijeci sa stranice sazetka, nikad recenice rada.
import { doiStavke } from "../crossref.ts";
import type { Raspon } from "../navodi.ts";
import { stavkeLiterature } from "../popis-radova.ts";
import type { Dohvat } from "../pretraga-izvora.ts";
import { navodUzRecenicu, receniceZaUsporedbu, vektoriRecenica, NAJVISE_RECENICA, type ModelZnacenja, type MogucaSlicnost } from "../znacenje.ts";
import { adresaTeksta, sazetak, type Djelo } from "./otvoreni.ts";

export interface IzvorZnacenja { url: string; naslov?: string; tekst: string }
export type NalazZnacenja = Omit<MogucaSlicnost, "izvorId"> & { izvor: number };
const PO_UPITU = 50, NAJVISE_TEKSTOVA = 12, POLJA = "id,doi,title,language,ids,locations,abstract_inverted_index";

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
  await Promise.all(tekstovi.map(async (t) => { try { izvori.set(t.url, { ...t, tekst: await otvori(t.url) }); } catch (g) { greska(g); } }));
  return [...izvori.values()];
}

/** Za svaku nepokrivenu recenicu najblizi izvor iznad praga. Ne ulazi u postotak. */
export async function poZnacenju(rad: string, izvori: readonly IzvorZnacenja[], model: ModelZnacenja, pokriveno: readonly Raspon[]): Promise<{ izvora: number; nalazi: NalazZnacenja[] } | undefined> {
  const moje = receniceZaUsporedbu(rad, { pokriveno });
  let ukupno = moje.length;
  const njihove = izvori.map((i) => { const r = receniceZaUsporedbu(i.tekst); ukupno += r.length; return ukupno > NAJVISE_RECENICA ? [] : r; });
  if (moje.length > NAJVISE_RECENICA) return undefined;
  const a = await vektoriRecenica(model, moje), nalazi: NalazZnacenja[] = [], naj = a.map(() => ({ b: model.prag, izvor: -1, r: [0, 0] as Raspon }));
  for (const [izvor, r] of njihove.entries()) for (const y of await vektoriRecenica(model, r)) a.forEach((x, i) => {
    let b = 0;
    for (let k = 0; k < y.vektor.length; k++) b += x.vektor[k] * y.vektor[k];
    if (b >= naj[i].b) naj[i] = { b, izvor, r: y.raspon };
  });
  a.forEach((x, i) => { const n = naj[i]; if (n.izvor >= 0) nalazi.push({ izvor: n.izvor, pocetak: x.raspon[0], kraj: x.raspon[1], uIzvoru: { pocetak: n.r[0], kraj: n.r[1] }, navod: navodUzRecenicu(rad, x.raspon) }); });
  return { izvora: njihove.filter((r) => r.length).length, nalazi };
}
