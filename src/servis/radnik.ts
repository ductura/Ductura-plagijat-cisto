// Radnik uzima posao iz reda, provjerava rad i sprema izvjestaj bez teksta.
import { createHash } from "node:crypto";
import type { Pool } from "pg";
import type { Kljucevi } from "../baza/kljuc.ts";
import { uTransakciji, upisiRad, zbirkaZaRad, type OpisIzvora } from "../baza/pg-zbirka.ts";
import { procitajRad, provjeriRad } from "../citanje/index.ts";
import type { RazlogNecitanja } from "../citanje/index.ts";
import type { IzvjestajPodudarnosti } from "../provjera.ts";
import { rasponiPredloska } from "../provjera.ts";
import { traziPoZnacenju, vektoriIzvora, type VektoriIzvora } from "../baza/znacenje.ts";
import { zapamti, type ModelZnacenja, type MogucaSlicnost } from "../znacenje.ts";
import type { Domacin } from "./domacin.ts";

export type IzvorIzvjestaja = OpisIzvora & { id: string; rijeci: number; iskljucen: boolean };
/** Broj dokumenta u bazi ne izlazi iz servisa. */
export type SpremljenIzvor = IzvorIzvjestaja & { dokument: string };
export interface SpremljenIzvjestaj {
  /** Vezuje polozaje uz tocno onaj tekst koji je provjeren. */
  otisakTeksta: string | null;
  razlogNecitanja: RazlogNecitanja | null;
  izvjestaj: Omit<IzvjestajPodudarnosti, "izvori"> | null;
  /** Postotak bez ijednog iskljucenja, uvijek iz istog izracuna. */
  postotakPrijeIskljucenja: number | null;
  izvori: SpremljenIzvor[];
  /** Izvan postotka. null: usporedba po znacenju nije provedena. */
  znacenje: { izvora: number; nalazi: MogucaSlicnost[] } | null;
}

export const otisakTeksta = (t: string): string => createHash("sha256").update(t).digest("hex");
/** Oznaka izvora vrijedi samo unutar jedne provjere, pa se radovi ne mogu povezivati medju izvjestajima. */
const oznakaIzvora = (k: Kljucevi, provjeraId: string, dokumentId: string): string =>
  createHash("sha256").update(k.otisak(`oznaka:${provjeraId}`, dokumentId)).digest("hex").slice(0, 16);

/** Obradi jedan posao. Vraca false kad je red prazan. */
export async function obradiJedan(pool: Pool, kljucevi: Kljucevi, domacin: Domacin, javi: (g: Error) => void = () => {}, model: ModelZnacenja | null = null): Promise<boolean> {
  const p = await uTransakciji(pool, "podudarnost_radnik", null, async (c) => (await c.query("select * from podudarnost.uzmi_posao()")).rows[0]);
  if (!p) return false;
  let r: SpremljenIzvjestaj | null = null;
  try { r = await izradi(pool, kljucevi, domacin, p, javi, model); } catch (g) { javi(g as Error); }
  await uTransakciji(pool, "podudarnost_radnik", null, (c) => c.query("select podudarnost.zavrsi_posao($1,$2,$3)", [p.id, p.izdanje, r]));
  return true;
}

async function izradi(
  pool: Pool, kljucevi: Kljucevi, domacin: Domacin,
  p: { id: string; izdanje: number; ustanova_id: string; rad_id: string; prije_predaje: boolean; iskljuceni: string[] },
  javi: (g: Error) => void, stvarniModel: ModelZnacenja | null,
): Promise<SpremljenIzvjestaj> {
  const rad = await domacin.rad(p.ustanova_id, p.rad_id);
  if (!rad) throw new Error("rad nije dostupan");
  const c = await procitajRad(rad.datoteka);
  if (!c.ok) return { otisakTeksta: null, razlogNecitanja: c.razlog, izvjestaj: null, postotakPrijeIskljucenja: null, izvori: [], znacenje: null };
  const oznake = { id: p.rad_id, studentId: rad.studentId, ostaleVerzije: rad.ostaleVerzije };
  const zbirka = await zbirkaZaRad(pool, kljucevi, p.ustanova_id, oznake, c.rad.tekst,
    { tijeloDo: c.rad.tijeloDo, izuzmi: c.rad.biljeskeSIzvorom });
  const oznaka = (id: string) => oznakaIzvora(kljucevi, p.id, id);
  const opcije = { predlosci: rad.predlosci };
  const svi = provjeriRad(c.rad, zbirka, opcije);
  const van = new Set(p.iskljuceni);
  // Novi izracun, ne oduzimanje: ispod iskljucenog izvora moze biti drugi.
  const konacni = van.size === 0 ? svi : provjeriRad(c.rad, {
    trazi: (o) => new Map([...zbirka.trazi(o)].map(([h, m]) => [h, m.filter((x) => !van.has(oznaka(x.izvorId)))])),
    vrsta: zbirka.vrsta,
  }, opcije);
  const izvori = new Map<string, SpremljenIzvor>();
  const dodaj = ({ izvorId: d, rijeci }: { izvorId: string; rijeci: number }, iskljucen: boolean) =>
    izvori.set(oznaka(d), { ...zbirka.opis(d), id: oznaka(d), dokument: d, rijeci, iskljucen });
  // I izvor samo s urednim citatima je izvor, s nula rijeci u postotku.
  const sviIzvori = (r: IzvjestajPodudarnosti) => [...r.izvori, ...[...new Set(r.podudaranja.map((n) => n.izvorId))]
    .filter((id) => !r.izvori.some((i) => i.izvorId === id)).map((izvorId) => ({ izvorId, rijeci: 0 }))];
  for (const i of sviIzvori(konacni)) dodaj(i, false);
  for (const i of sviIzvori(svi)) if (van.has(oznaka(i.izvorId))) dodaj(i, true);
  // Kvar modela ne obara provjeru rijeci; izvjestaj tada kaze da ovaj dio nije proveden.
  const model = stvarniModel && zapamti(stvarniModel);
  const predlozak = model ? rasponiPredloska(c.rad.tekst, rad.predlosci) : [];
  const z = model && konacni.stanje !== "nije-provjeren"
    ? await traziPoZnacenju(pool, model, p.ustanova_id, oznake, c.rad, [...konacni.podudaranja.map((n) => [n.pocetak, n.kraj] as const), ...predlozak], (id) => van.has(oznaka(id)))
      .catch((g) => { javi(g as Error); return null; })
    : null;
  for (const [d, opis] of z?.opisi ?? []) {
    if (!izvori.has(oznaka(d))) izvori.set(oznaka(d), { ...opis, id: oznaka(d), dokument: d, rijeci: 0, iskljucen: van.has(oznaka(d)) });
  }
  if (!p.prije_predaje && rad.predano) {
    const tijelo = c.rad.tekst.slice(0, c.rad.tijeloDo);
    // Bez modela rad ipak ulazi u zbirku, za podudaranje rijeci.
    await uZbirku(pool, kljucevi, p, { ...rad, predano: rad.predano }, tijelo, async () => model
      ? vektoriIzvora(model, tijelo, [...predlozak, ...c.rad.biljeskeSIzvorom]).catch((g) => { javi(g as Error); return undefined; }) : undefined);
  }
  const { izvori: _, ...izvjestaj } = konacni;
  return {
    otisakTeksta: otisakTeksta(c.rad.tekst), razlogNecitanja: null, postotakPrijeIskljucenja: svi.postotak, izvori: [...izvori.values()],
    znacenje: z && { izvora: z.izvora, nalazi: z.nalazi.map((n) => ({ ...n, izvorId: oznaka(n.izvorId) })) },
    izvjestaj: { ...izvjestaj, podudaranja: izvjestaj.podudaranja.map((n) => ({ ...n, izvorId: oznaka(n.izvorId) })) },
  };
}

/** Predani rad postaje izvor za kasnije radove, samo ako je ustanova to ukljucila. */
async function uZbirku(
  pool: Pool, kljucevi: Kljucevi, p: { id: string; izdanje: number; ustanova_id: string; rad_id: string },
  rad: { studentId: string; kolegij: string; akademskaGodina: string; predano: Date }, tekst: string,
  vektori: () => Promise<VektoriIzvora | undefined>,
): Promise<void> {
  const smije = await uTransakciji(pool, "podudarnost_api", p.ustanova_id, async (c) => (await c.query(
    `select usporedba_radova and rok_dana is not null
       and not exists (select from podudarnost.dokumenti_radova(array[$1])) as x from podudarnost.ustanove`, [p.rad_id])).rows[0]?.x);
  if (!smije) return;
  try {
    await upisiRad(pool, kljucevi, p.ustanova_id, { vrsta: "predani-rad", id: p.rad_id, ...rad }, tekst, await vektori(), p);
  } catch (g) {
    if ((g as { code?: string }).code !== "23505" && (g as Error).message !== "premalo teksta za upis") throw g;
  }
}

/** Petlja za jedan proces; vise procesa smije raditi usporedno. */
export function pokreniRadnika(pool: Pool, kljucevi: Kljucevi, domacin: Domacin, javi: (g: Error) => void, pauzaMs = 500, model: ModelZnacenja | null = null): () => Promise<void> {
  let radi = true;
  const petlja = (async () => {
    while (radi) {
      const bilo = await obradiJedan(pool, kljucevi, domacin, javi, model).catch((g) => { javi(g); return false; });
      if (!bilo) await new Promise((r) => setTimeout(r, pauzaMs));
    }
  })();
  return () => { radi = false; return petlja; };
}
