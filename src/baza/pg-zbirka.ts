// Zbirka u Postgresu. Baza vraca samo polozaje; tekst izvora ovdje ne postoji.
import type { ClientBase, Pool } from "pg";
import { otisciIzvora, otisciRada, type IzvorZbirke, type OpcijeProvjere, type Pogodak, type Zbirka } from "../provjera.ts";
import { JAVNO, type Kljucevi } from "./kljuc.ts";
import { upisiVektore, upisiVektoreRada, type VektoriIzvora } from "./znacenje.ts";

export interface PredaniRad {
  vrsta: "predani-rad"; id: string; studentId: string; kolegij: string; akademskaGodina: string; predano: Date;
}
/** `kolegijDo` je kraj kolegija; tada literatura prestaje biti izvor i brise se. */
export interface Literatura { vrsta: "zadana-literatura"; id: string; naslov: string; kolegijDo: Date; autori?: string; godina?: number; poveznica?: string }
export interface JavniIzvor { id: string; naslov: string; autori?: string; godina?: number; poveznica: string; licenca: string }

/** Sto se o izvoru smije prikazati. Drugi rad nema naslov, ime ni oznaku studenta. */
export type OpisIzvora =
  | { vrsta: "javni-izvor" | "zadana-literatura"; naslov: string; autori: string | null; godina: number | null; poveznica: string | null; licenca: string | null }
  | { vrsta: "predani-rad"; kolegij: string; akademskaGodina: string; vlastiti: boolean };
export type DokumentBaze = { id: string } & (Extract<OpisIzvora, { naslov: string }> | { vrsta: "predani-rad"; kolegij: string; akademska_godina: string; vlastiti: boolean });
export const opisDokumenta = (d: DokumentBaze): OpisIzvora => d.vrsta === "predani-rad"
  ? { vrsta: d.vrsta, kolegij: d.kolegij, akademskaGodina: d.akademska_godina, vlastiti: d.vlastiti }
  : { vrsta: d.vrsta, naslov: d.naslov, autori: d.autori, godina: d.godina, poveznica: d.poveznica, licenca: d.licenca };
/** Rad koji se provjerava, onako kako ga zbirka moze prepoznati. */
export interface RadUZbirci { id: string; studentId: string; ostaleVerzije?: readonly string[] }
export interface ZbirkaZaRad extends Zbirka { opis(izvorId: string): OpisIzvora }

export async function uTransakciji<T>(pool: Pool, uloga: string, ustanovaId: string | null, posao: (c: ClientBase) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  let greska: Error | undefined;
  try {
    await c.query("begin");
    await c.query("select set_config('role', $1, true), set_config('app.ustanova_id', $2, true)", [uloga, ustanovaId ?? ""]);
    const r = await posao(c);
    await c.query("commit");
    return r;
  } catch (g) {
    greska = g as Error;
    await c.query("rollback").catch(() => {});
    throw g;
  } finally { c.release(greska); }
}

function redci(tekst: string, prostor: string, kljucevi: Kljucevi) {
  const { rijeci, otisci } = otisciIzvora(tekst);
  if (otisci.length === 0) throw new Error("premalo teksta za upis");
  return [rijeci, otisci.map((o) => kljucevi.otisak(prostor, o.hash)), otisci.map((o) => o.polozaj), otisci.map((o) => o.od), otisci.map((o) => o.do)] as const;
}

/** Posao iz kojeg dolazi upis. Ako je rad u medjuvremenu obrisan, posla vise nema i nista se ne upisuje. */
export interface Posao { id: string; izdanje: number }

export async function upisiRad(pool: Pool, kljucevi: Kljucevi, ustanovaId: string, rad: PredaniRad | Literatura, tekst: string, vektori?: VektoriIzvora, posao?: Posao): Promise<void> {
  const [rijeci, ...o] = redci(tekst, ustanovaId, kljucevi);
  const podaci = rad.vrsta === "predani-rad"
    ? { student_id: rad.studentId, kolegij: rad.kolegij, akademska_godina: rad.akademskaGodina, predano: rad.predano }
    : { naslov: rad.naslov, autori: rad.autori, godina: rad.godina, poveznica: rad.poveznica, kolegij_do: rad.kolegijDo };
  await uTransakciji(pool, "podudarnost_api", ustanovaId, async (c) => {
    if (posao && !(await c.query("select podudarnost.drzi_posao($1,$2) as x", [posao.id, posao.izdanje])).rows[0].x) return;
    await c.query("select podudarnost.upisi_rad($1,$2,$3,$4,$5,$6,$7,$8,$9)", [rad.vrsta, rad.id, kljucevi.verzija, rijeci, { ...podaci, cijeli_tekst: kljucevi.otisakCijelog(ustanovaId, tekst) }, ...o]);
    if (vektori) await upisiVektoreRada(c, rad.vrsta, rad.id, vektori);
  });
}

/** Uz vektore se izvor usporedjuje i po znacenju; oba dijela ulaze zajedno ili nijedan. */
export async function upisiJavniIzvor(pool: Pool, kljucevi: Kljucevi, { id, ...podaci }: JavniIzvor, tekst: string, vektori?: VektoriIzvora): Promise<void> {
  const [rijeci, ...o] = redci(tekst, JAVNO, kljucevi);
  await uTransakciji(pool, "podudarnost_uvoz", null, async (c) => {
    await c.query("select podudarnost.upisi_javni_izvor($1,$2,$3,$4,$5,$6,$7,$8)", [id, kljucevi.verzija, rijeci, { ...podaci, cijeli_tekst: kljucevi.otisakCijelog(JAVNO, tekst) }, ...o]);
    if (vektori) await upisiVektore(c, id, vektori);
  });
}

export const obrisiRad = (pool: Pool, ustanovaId: string, vrsta: PredaniRad["vrsta"] | Literatura["vrsta"], id: string): Promise<boolean> =>
  uTransakciji(pool, "podudarnost_api", ustanovaId, async (c) =>
    (await c.query("select podudarnost.obrisi_rad($1,$2) as x", [vrsta, id])).rows[0].x);
export const obrisiJavniIzvor = (pool: Pool, id: string): Promise<boolean> =>
  uTransakciji(pool, "podudarnost_uvoz", null, async (c) =>
    (await c.query("select podudarnost.obrisi_javni_izvor($1) as x", [id])).rows[0].x);
export const obrisiIstekle = (pool: Pool): Promise<number> =>
  uTransakciji(pool, "podudarnost_brisanje", null, async (c) =>
    (await c.query("select podudarnost.obrisi_istekle() as x")).rows[0].x);

/**
 * Zbirka za jedan rad: dohvati odjednom sve pogotke koji mogu trebati.
 * Rad se ne usporedjuje sam sa sobom ni sa svojim verzijama, a raniji rad istog studenta je vlastiti.
 */
export async function zbirkaZaRad(
  pool: Pool, kljucevi: Kljucevi, ustanovaId: string, rad: RadUZbirci, tekst: string,
  opcije: Pick<OpcijeProvjere, "tijeloDo" | "izuzmi"> = {},
): Promise<ZbirkaZaRad> {
  const izvorno = new Map<string, string>();
  for (const h of otisciRada(tekst, opcije)) for (const prostor of [JAVNO, ustanovaId]) izvorno.set(kljucevi.otisak(prostor, h), h);
  const { dokumenti, otisci } = await uTransakciji(pool, "podudarnost_api", ustanovaId, async (c) => {
    if ((await c.query("select exists(select from podudarnost.dokumenti where kljuc_verzija < $1 or kljuc_verzija > $1) as x", [kljucevi.verzija])).rows[0].x) {
      throw new Error("dio zbirke ima drugu verziju kljuca, pa usporedba ne bi bila potpuna");
    }
    // Izvor s jednim zajednickim otiskom ne moze dati podudaranje, pa se ne prenosi.
    const o = (await c.query(
      `with p as materialized (
         select o.dokument_id, o.otisak, o.polozaj, o.rijec_od, o.rijec_do, count(*) over (partition by o.dokument_id) as n
         from podudarnost.otisci o where o.otisak = any($1::bigint[]))
       select dokument_id, otisak, polozaj, rijec_od, rijec_do from p where n > 1`, [[...izvorno.keys()]])).rows;
    const d = (await c.query(
      `select id, vrsta, id in (select podudarnost.radovi_studenta($2::uuid, $1::bigint[])) as vlastiti, kolegij, akademska_godina, naslov, autori, godina, poveznica, licenca
       from podudarnost.dokumenti where id = any($1::bigint[]) and kljuc_verzija = $3 and id not in (select podudarnost.dokumenti_radova($4::text[]))`,
      [[...new Set(o.map((x) => x.dokument_id))], rad.studentId, kljucevi.verzija, [rad.id, ...(rad.ostaleVerzije ?? [])]])).rows;
    return { dokumenti: d, otisci: o };
  });
  const opisi = new Map<string, OpisIzvora>();
  for (const d of dokumenti) opisi.set(d.id, opisDokumenta(d));
  const pogoci = new Map<string, Pogodak[]>();
  for (const o of otisci) {
    if (!opisi.has(o.dokument_id)) continue;
    const h = izvorno.get(o.otisak)!;
    const p = pogoci.get(h) ?? [];
    p.push({ izvorId: o.dokument_id, polozaj: o.polozaj, od: o.rijec_od, do: o.rijec_do });
    pogoci.set(h, p);
  }
  const opis = (id: string): OpisIzvora => {
    const o = opisi.get(id);
    if (!o) throw new Error(`nepoznat izvor ${id}`);
    return o;
  };
  return {
    trazi: (trazeni) => new Map(trazeni.flatMap((h) => { const p = pogoci.get(h); return p ? [[h, p] as const] : []; })),
    vrsta: (id): IzvorZbirke["vrsta"] => { const o = opis(id); return o.vrsta === "predani-rad" && o.vlastiti ? "vlastiti-raniji" : "izvor"; },
    opis,
  };
}
