import { postaviPretraguVektora } from "./pretraga-vektora.ts";
// Slicnost po znacenju nad bazom: vektori izvora i radova i trazenje najblizih.
import type { ClientBase, Pool } from "pg";
import type { ProcitanRad } from "../citanje/index.ts";
import type { Raspon } from "../navodi.ts";
import { NAJVISE_RECENICA, navodUzRecenicu, receniceZaUsporedbu, vektoriRecenica, type ModelZnacenja, type MogucaSlicnost, type Vektor } from "../znacenje.ts";
import { opisDokumenta, uTransakciji, type DokumentBaze, type OpisIzvora, type RadUZbirci } from "./pg-zbirka.ts";

const NAJBLIZIH = 5;
const zapis = (v: Vektor): string => `[${v.join(",")}]`;

export interface VektoriIzvora { model: string; rasponi: Raspon[]; vektori: Vektor[] }

/** Racuna se prije transakcije, da model ne drzi bazu zauzetom. */
export async function vektoriIzvora(model: ModelZnacenja, tekst: string, izuzmi: readonly Raspon[] = []): Promise<VektoriIzvora> {
  const r = await vektoriRecenica(model, receniceZaUsporedbu(tekst, { izuzmi }));
  return { model: model.oznaka, rasponi: r.map((x) => x.raspon), vektori: r.map((x) => x.vektor) };
}
const redci = (v: VektoriIzvora) => [v.model, v.rasponi.map((x) => x[0]), v.rasponi.map((x) => x[1]), v.vektori.map(zapis)];
export const upisiVektore = (c: ClientBase, izvorId: string, v: VektoriIzvora) =>
  c.query("select podudarnost.upisi_vektore($1,$2,$3,$4,$5)", [izvorId, ...redci(v)]);
export const upisiVektoreRada = (c: ClientBase, vrsta: string, id: string, v: VektoriIzvora) =>
  c.query("select podudarnost.upisi_vektore_rada($1,$2,$3,$4,$5,$6)", [vrsta, id, ...redci(v)]);

export interface IshodZnacenja {
  /** Broj izvora i radova s kojima je rad stvarno usporedjen. */
  izvora: number;
  nalazi: MogucaSlicnost[];
  opisi: Map<string, OpisIzvora>;
}

/**
 * Najblizi izvor za svaku recenicu rada koju nije pokrilo podudaranje rijeci.
 * Rad se, kao i kod rijeci, ne usporedjuje sam sa sobom ni sa svojim verzijama.
 * null znaci da usporedba nije provedena, sto nije isto sto i "nema slicnosti".
 */
export async function traziPoZnacenju(
  pool: Pool, model: ModelZnacenja, ustanovaId: string, oznake: RadUZbirci, rad: ProcitanRad,
  pokriveno: readonly Raspon[], iskljucen: (dokumentId: string) => boolean = () => false,
): Promise<IshodZnacenja | null> {
  const sve = receniceZaUsporedbu(rad.tekst, { tijeloDo: rad.tijeloDo, izuzmi: rad.biljeskeSIzvorom, pokriveno });
  if (sve.length > NAJVISE_RECENICA) return null;
  const r = await vektoriRecenica(model, sve), vektori = r.map((x) => zapis(x.vektor));
  return uTransakciji(pool, "podudarnost_api", ustanovaId, async (c) => {
    const isti: string[] = (await c.query("select podudarnost.dokumenti_radova($1::text[]) as id",
      [[oznake.id, ...(oznake.ostaleVerzije ?? [])]])).rows.map((x) => x.id);
    const izvora = (await c.query(`select count(*)::integer as n from podudarnost.dokumenti d where d.id <> all($2::bigint[])
      and exists (select from podudarnost.vektori v where v.dokument_id = d.id and v.model = $1)`, [model.oznaka, isti])).rows[0].n;
    if (izvora === 0) return null;
    await postaviPretraguVektora(c);
    const van: string[] = [];
    for (;;) {
      const nadeno = (await c.query(
        `select t.n::integer - 1 as n, k.dokument_id, k.pocetak, k.kraj from unnest($1::text[]) with ordinality as t (v, n)
         cross join lateral (${["is null", "is not null"].map((u) => `(select x.dokument_id, x.pocetak, x.kraj, x.vektor <=> t.v::vector as udaljenost from podudarnost.vektori x
           where x.ustanova_id ${u} and x.model = $2 and x.dokument_id <> all($4::bigint[]) order by x.vektor <=> t.v::vector limit ${NAJBLIZIH})`).join(" union all ")}) k
         where k.udaljenost <= 1 - $3::float8 order by t.n, k.udaljenost, k.dokument_id, k.pocetak`, [vektori, model.oznaka, model.prag, [...isti, ...van]])).rows;
      // Ispod iskljucenog izvora moze biti drugi, pa se trazi ponovno bez njega.
      const novi = [...new Set<string>(nadeno.map((x) => x.dokument_id as string))].filter(iskljucen);
      if (novi.length > 0) { van.push(...novi); continue; }
      const najblizi = nadeno.filter((x, i) => i === 0 || nadeno[i - 1].n !== x.n);
      const d: DokumentBaze[] = (await c.query("select id, vrsta, kolegij, akademska_godina, naslov, autori, godina, poveznica, licenca, id in (select podudarnost.radovi_studenta($2::uuid, $1::bigint[])) as vlastiti from podudarnost.dokumenti where id = any($1::bigint[])", [[...new Set([...van, ...najblizi.map((x) => x.dokument_id)])], oznake.studentId])).rows;
      // Izvor obrisan izmedju dvaju upita nema opisa, pa nema ni nalaza.
      const postoje = new Set(d.map((x) => x.id)), prvi = najblizi.filter((x) => postoje.has(x.dokument_id));
      return {
        izvora, opisi: new Map(d.map((x) => [x.id, opisDokumenta(x)])),
        nalazi: prvi.map(({ n, dokument_id, pocetak, kraj }) => {
          const { raspon } = r[n];
          return { izvorId: dokument_id, pocetak: raspon[0], kraj: raspon[1], uIzvoru: { pocetak, kraj }, navod: navodUzRecenicu(rad.tekst, raspon) };
        }),
      };
    }
  });
}
