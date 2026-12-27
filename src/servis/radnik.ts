// Radnik uzima posao iz reda, provjerava rad i sprema izvjestaj bez teksta.
import { createHash } from "node:crypto";
import type { Pool } from "pg";
import type { Kljucevi } from "../baza/kljuc.ts";
import { uTransakciji, upisiRad, zbirkaZaRad, type OpisIzvora, type ZbirkaZaRad } from "../baza/pg-zbirka.ts";
import { procitajRad, provjeriRad } from "../citanje/index.ts";
import type { RazlogNecitanja } from "../citanje/index.ts";
import type { IzvjestajPodudarnosti } from "../provjera.ts";
import { rasponiPredloska } from "../provjera.ts";
import { traziPoZnacenju, vektoriIzvora, type VektoriIzvora } from "../baza/znacenje.ts";
import { zapamti, type ModelZnacenja, type MogucaSlicnost } from "../znacenje.ts";
import { ZbirkaUMemoriji } from "../provjera.ts";
import { podijeli } from "../agent/istraga.ts";
import { navedeniIzvori } from "../agent/literatura.ts";
import type { WebIshod, WebPretraga } from "../agent/pretraga-rada.ts";
import type { Domacin } from "./domacin.ts";

export type IzvorIzvjestaja = OpisIzvora & { id: string; rijeci: number; iskljucen: boolean };
/** Broj dokumenta u bazi ne izlazi iz servisa. Stranica s interneta nema dokument, nego adresu i vrijeme citanja. */
export type SpremljenIzvor = IzvorIzvjestaja & { dokument: string | null; web?: { procitano: string; otisak: string }; /** Stavka popisa literature ovog rada u kojoj je izvor naveden. */ uLiteraturi?: string };
export interface SpremljenIzvjestaj {
  /** Vezuje polozaje uz tocno onaj tekst koji je provjeren. */
  otisakTeksta: string | null;
  razlogNecitanja: RazlogNecitanja | null;
  izvjestaj: Omit<IzvjestajPodudarnosti, "izvori"> | null;
  /** Postotak bez ijednog iskljucenja, uvijek iz istog izracuna. */
  postotakPrijeIskljucenja: number | null;
  izvori: SpremljenIzvor[];
  /** null ili bez polja: internet nije pretrazen. */
  web?: Omit<WebIshod, "izvori"> & { stranica: number; /** Prvi rezultat: pretraga interneta jos traje. */ traje?: true } | null;
  /** Izvan postotka. null: usporedba po znacenju nije provedena. */
  znacenje: { izvora: number; nalazi: MogucaSlicnost[] } | null;
}

export const otisakTeksta = (t: string): string => createHash("sha256").update(t).digest("hex");
/** Oznaka izvora vrijedi samo unutar jedne provjere, pa se radovi ne mogu povezivati medju izvjestajima. */
const oznakaIzvora = (k: Kljucevi, provjeraId: string, dokumentId: string): string =>
  createHash("sha256").update(k.otisak(`oznaka:${provjeraId}`, dokumentId)).digest("hex").slice(0, 16);

/** Pretraga interneta traje dulje od roka posla, pa radnik povremeno javlja da jos radi. */
const JAVI_MS = 60_000;
/** Dok jedan rad ceka internet, drugi moraju dobiti prvi rezultat. */
const ISTODOBNO_S_WEBOM = 8;

/** Obradi jedan posao. Vraca false kad je red prazan. */
export async function obradiJedan(pool: Pool, kljucevi: Kljucevi, domacin: Domacin, javi: (g: Error) => void = () => {}, model: ModelZnacenja | null = null, web: WebPretraga | null = null): Promise<boolean> {
  const p = await uTransakciji(pool, "podudarnost_radnik", null, async (c) => (await c.query("select * from podudarnost.uzmi_posao()")).rows[0]);
  if (!p) return false;
  let r: SpremljenIzvjestaj | null = null;
  const produlji = async (prvi: SpremljenIzvjestaj | null) => {
    await uTransakciji(pool, "podudarnost_radnik", null, (c) => c.query("select podudarnost.produlji_posao($1,$2,$3)", [p.id, p.izdanje, prvi]));
  };
  const sat = setInterval(() => { produlji(null).catch(javi); }, JAVI_MS);
  sat.unref();
  try { r = await izradi(pool, kljucevi, domacin, p, javi, model, web, produlji); } catch (g) { javi(g as Error); } finally { clearInterval(sat); }
  await uTransakciji(pool, "podudarnost_radnik", null, (c) => c.query("select podudarnost.zavrsi_posao($1,$2,$3)", [p.id, p.izdanje, r]));
  return true;
}

async function izradi(
  pool: Pool, kljucevi: Kljucevi, domacin: Domacin,
  p: { id: string; izdanje: number; ustanova_id: string; rad_id: string; prije_predaje: boolean; iskljuceni: string[] },
  javi: (g: Error) => void, stvarniModel: ModelZnacenja | null, pretraga: WebPretraga | null, spremiPrvi: (r: SpremljenIzvjestaj) => Promise<void>,
): Promise<SpremljenIzvjestaj> {
  const rad = await domacin.rad(p.ustanova_id, p.rad_id);
  if (!rad) throw new Error("rad nije dostupan");
  const c = await procitajRad(rad.datoteka);
  if (!c.ok) return { otisakTeksta: null, razlogNecitanja: c.razlog, izvjestaj: null, postotakPrijeIskljucenja: null, izvori: [], znacenje: null, web: null };
  const oznake = { id: p.rad_id, studentId: rad.studentId, ostaleVerzije: rad.ostaleVerzije };
  const baza = await zbirkaZaRad(pool, kljucevi, p.ustanova_id, oznake, c.rad.tekst,
    { tijeloDo: c.rad.tijeloDo, izuzmi: c.rad.biljeskeSIzvorom });
  const tijelo = c.rad.tekst.slice(0, c.rad.tijeloDo);
  const oznaka = (id: string) => oznakaIzvora(kljucevi, p.id, id);
  const opcije = { predlosci: rad.predlosci };
  // Kvar modela ne obara provjeru rijeci; izvjestaj tada kaze da ovaj dio nije proveden.
  const model = stvarniModel && zapamti(stvarniModel);
  const predlozak = model ? rasponiPredloska(c.rad.tekst, rad.predlosci) : [];
  const izracunaj = async (web: WebIshod | null, traje: boolean): Promise<SpremljenIzvjestaj> => {
    const zbirka = web ? sWebom(baza, web) : baza;
    const svi = provjeriRad(c.rad, zbirka, opcije);
    const van = new Set(p.iskljuceni);
    // Novi izracun, ne oduzimanje: ispod iskljucenog izvora moze biti drugi.
    const konacni = van.size === 0 ? svi : provjeriRad(c.rad, {
      trazi: (o) => new Map([...zbirka.trazi(o)].map(([h, m]) => [h, m.filter((x) => !van.has(oznaka(x.izvorId)))])),
      vrsta: zbirka.vrsta,
    }, opcije);
    const izvori = new Map<string, SpremljenIzvor>(), poAdresi = new Map(web?.izvori.map((i) => [webId(i.url), i]));
    const opis = (d: string) => {
      const i = poAdresi.get(d);
      return i ? { ...zbirka.opis(d), dokument: null, web: { procitano: i.procitano, otisak: otisakTeksta(i.tekst) } } : { ...zbirka.opis(d), dokument: d };
    };
    const dodaj = ({ izvorId: d, rijeci }: { izvorId: string; rijeci: number }, iskljucen: boolean) =>
      izvori.set(oznaka(d), { ...opis(d), id: oznaka(d), rijeci, iskljucen });
    // I izvor samo s urednim citatima je izvor, s nula rijeci u postotku.
    const sviIzvori = (r: IzvjestajPodudarnosti) => [...r.izvori, ...[...new Set(r.podudaranja.map((n) => n.izvorId))]
      .filter((id) => !r.izvori.some((i) => i.izvorId === id)).map((izvorId) => ({ izvorId, rijeci: 0 }))];
    for (const i of sviIzvori(konacni)) dodaj(i, false);
    for (const i of sviIzvori(svi)) if (van.has(oznaka(i.izvorId))) dodaj(i, true);
    // Usporedba po znacenju je spora, pa ide tek u konacni izvjestaj.
    const navedeni = navedeniIzvori(c.rad.tekst, (web?.izvori ?? []).filter((i) => izvori.has(oznaka(webId(i.url)))), web?.dohvat);
    for (const [url, raspon] of navedeni) izvori.get(oznaka(webId(url)))!.uLiteraturi = c.rad.tekst.slice(...raspon);
    const z = model && !traje && konacni.stanje !== "nije-provjeren"
      ? await traziPoZnacenju(pool, model, p.ustanova_id, oznake, c.rad, [...konacni.podudaranja.map((n) => [n.pocetak, n.kraj] as const), ...predlozak], (id) => van.has(oznaka(id)))
        .catch((g) => { javi(g as Error); return null; })
      : null;
    for (const [d, opis] of z?.opisi ?? []) {
      if (!izvori.has(oznaka(d))) izvori.set(oznaka(d), { ...opis, id: oznaka(d), dokument: d, rijeci: 0, iskljucen: van.has(oznaka(d)) });
    }
    const { izvori: _, ...izvjestaj } = konacni;
    return {
      otisakTeksta: otisakTeksta(c.rad.tekst), razlogNecitanja: null, postotakPrijeIskljucenja: svi.postotak,
      web: web && { odlomaka: web.odlomaka, nepretrazeno: web.nepretrazeno, ...(web.neprocitano && { neprocitano: web.neprocitano }), cijeliWeb: web.cijeliWeb, stranica: web.izvori.length, ...(web.dohvat && { dohvat: web.dohvat }), ...(traje && { traje: true as const }) }, izvori: [...izvori.values()],
      znacenje: z && { izvora: z.izvora, nalazi: z.nalazi.map((n) => ({ ...n, izvorId: oznaka(n.izvorId) })) },
      izvjestaj: { ...izvjestaj, podudaranja: izvjestaj.podudaranja.map((n) => ({ ...n, izvorId: oznaka(n.izvorId) })) },
    };
  };
  const odlomaka = podijeli(tijelo).length;
  const prvi = async (izvori: WebIshod["izvori"]) => spremiPrvi(await izracunaj({ izvori, odlomaka, nepretrazeno: odlomaka, cijeliWeb: false }, true));
  const web = await stranice(domacin, p, tijelo, c.rad.tekst, otisakTeksta(c.rad.tekst), pretraga, prvi, javi), r = await izracunaj(web, false);
  if (!p.prije_predaje && rad.predano) {
    // Bez modela rad ipak ulazi u zbirku, za podudaranje rijeci.
    await uZbirku(pool, kljucevi, p, { ...rad, predano: rad.predano }, tijelo, async () => model
      ? vektoriIzvora(model, tijelo, [...predlozak, ...c.rad.biljeskeSIzvorom]).catch((g) => { javi(g as Error); return undefined; }) : undefined);
  }
  return r;
}

const webId = (url: string) => `web:${url}`;

/** Stranice s interneta za ovaj rad. Prvi rezultat ide odmah iz zbirke, pa sa stranicama iz pamcenja. Kvar pretrage ne obara provjeru ni ono sto je vec nadjeno; izvjestaj tada kaze da internet nije pretrazen. */
async function stranice(
  domacin: Domacin, p: { ustanova_id: string; rad_id: string; prije_predaje: boolean }, tekst: string, cijeli: string, otisak: string, pretraga: WebPretraga | null, prvi: (izvori: WebIshod["izvori"]) => Promise<void>, javi: (g: Error) => void,
): Promise<WebIshod | null> {
  const k = domacin.webKopije, kljuc = { ustanovaId: p.ustanova_id, radId: p.rad_id, prijePredaje: p.prije_predaje };
  if (!pretraga || !k) return null;
  let nadjeno: WebIshod | null = null;
  try {
    // Predani rad se ne mijenja: iskljucenje izvora racuna se nad istim stranicama, bez nove pretrage.
    const ranije = p.prije_predaje ? null : await k.citaj(kljuc);
    if (ranije?.otisakTeksta === otisak && !ranije.traje) return ranije;
    await prvi([]);
    const w = await pretraga(tekst, async (x) => { await k.spremi(kljuc, { ...x, otisakTeksta: otisak, traje: true }); nadjeno = { ...x, nepretrazeno: x.odlomaka, cijeliWeb: false }; await prvi(x.izvori); }, cijeli);
    await k.spremi(kljuc, { ...w, otisakTeksta: otisak });
    return w;
  } catch (g) { javi(g as Error); return nadjeno; }
}

/** Izvori iz baze i procitane stranice u istom izracunu, pa se ista rijec ne broji dvaput. */
function sWebom(baza: ZbirkaZaRad, web: WebIshod): ZbirkaZaRad {
  const poId = new Map(web.izvori.map((i) => [webId(i.url), i])), m = new ZbirkaUMemoriji([...poId].map(([id, i]) => ({ id, vrsta: "izvor", tekst: i.tekst })));
  return {
    trazi: (o) => { const x = new Map(baza.trazi(o)); for (const [h, p] of m.trazi(o)) x.set(h, [...x.get(h) ?? [], ...p]); return x; },
    vrsta: (id) => poId.has(id) ? "izvor" : baza.vrsta(id),
    opis: (id) => {
      const i = poId.get(id);
      return i ? { vrsta: "javni-izvor", naslov: i.naslov || i.url.replace(/^https?:\/\//, ""), autori: new URL(i.url).host, godina: null, poveznica: i.url, licenca: null } : baza.opis(id);
    },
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

/** Petlje za jedan proces; vise procesa smije raditi usporedno. */
export function pokreniRadnika(pool: Pool, kljucevi: Kljucevi, domacin: Domacin, javi: (g: Error) => void, pauzaMs = 500, model: ModelZnacenja | null = null, web: WebPretraga | null = null): () => Promise<void> {
  let radi = true;
  const petlja = Promise.all(Array.from({ length: web ? ISTODOBNO_S_WEBOM : 1 }, async () => {
    while (radi) {
      const bilo = await obradiJedan(pool, kljucevi, domacin, javi, model, web).catch((g) => { javi(g); return false; });
      if (!bilo) await new Promise((r) => setTimeout(r, pauzaMs));
    }
  }));
  return async () => { radi = false; await petlja; };
}
