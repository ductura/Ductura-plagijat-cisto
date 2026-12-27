// Domacin za demo i testove: sve u memoriji, dvije izmisljene osobe. Ovo nije
// prijava; u aplikaciji osobu daje postojeca prijava preko AAI@EduHr.
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Pool } from "pg";
import type { Kljucevi } from "../src/baza/kljuc.ts";
import { upisiJavniIzvor, upisiRad } from "../src/baza/pg-zbirka.ts";
import { izvornikPdf, procitajRad, type Izvornik } from "../src/citanje/index.ts";
import { vektoriIzvora } from "../src/baza/znacenje.ts";
import type { ModelZnacenja } from "../src/znacenje.ts";
import type { Domacin, KljucKopija, RadZaProvjeru, WebKopije } from "../src/servis/domacin.ts";
import { uveziMapu } from "../src/uvoz/mapa.ts";
import { JAVNI, LITERATURA, RANIJI } from "./podaci.ts";

export const USTANOVA = "aaaaaaaa-0000-4000-8000-000000000001";
export const OSOBE = {
  student: "11111111-0000-4000-8000-000000000001",
  drugi: "22222222-0000-4000-8000-000000000002",
  nastavnik: "33333333-0000-4000-8000-000000000003",
};
type Osoba = keyof typeof OSOBE;

export class DemoDomacin implements Domacin {
  readonly radovi = new Map<string, RadZaProvjeru>();
  readonly uvezeni = new Map<string, { tekst: string; izvornik?: Izvornik }>();

  readonly #kopije = new Map<string, WebKopije>();
  readonly webKopije = {
    spremi: async (k: KljucKopija, x: WebKopije) => { if (this.radovi.has(k.radId)) this.#kopije.set(`${k.radId}/${k.prijePredaje}`, x); },
    citaj: async (k: KljucKopija) => this.radovi.has(k.radId) ? this.#kopije.get(`${k.radId}/${k.prijePredaje}`) ?? null : null,
  };

  async akter(z: Request) {
    // Nova kartica ne moze poslati zaglavlje, pa demo osobu cita i iz adrese.
    const o = z.headers.get("x-demo-osoba") ?? new URL(z.url).searchParams.get("osoba") ?? "";
    return Object.hasOwn(OSOBE, o) ? { osobaId: OSOBE[o as Osoba], ustanovaId: USTANOVA } : null;
  }
  async odnos(a: { osobaId: string }, radId: string) {
    const r = this.radovi.get(radId);
    if (!r) return null;
    const odnos = a.osobaId === r.studentId ? "autor" as const : a.osobaId === OSOBE.nastavnik ? "nastavnik" as const : null;
    return odnos && { odnos, predan: r.predano !== null };
  }
  async rad(_: string, radId: string) { return this.radovi.get(radId) ?? null; }
  async tekstIzvora(_: string, i: { vanjskiId: string }) {
    const u = this.uvezeni.get(i.vanjskiId);
    return u ? { tekst: u.tekst, stranice: u.izvornik?.stranice } : null;
  }
  async izvornik(_: string, vanjskiId: string) { return this.uvezeni.get(vanjskiId)?.izvornik?.datoteka ?? null; }

  dodaj(student: Osoba, datoteka: Uint8Array, kolegij = "Prometna politika", akademskaGodina = "2026./2027."): string {
    const id = randomUUID();
    this.radovi.set(id, { datoteka, studentId: OSOBE[student], kolegij, akademskaGodina, predano: null });
    return id;
  }
}

export async function napuni(pool: Pool, k: Kljucevi, d: DemoDomacin, model: ModelZnacenja | null = null): Promise<void> {
  await pool.query("insert into podudarnost.ustanove values ($1, 365, true)", [USTANOVA]);
  const vektori = async (t: string) => model ? vektoriIzvora(model, t) : undefined;
  for (const { pdf, tekst: zadan, ...i } of JAVNI) {
    const b = pdf && await readFile(new URL(`./izvori/${pdf}`, import.meta.url)), c = b && await procitajRad(b);
    const tekst = c && c.ok ? c.rad.tekst.slice(0, c.rad.tijeloDo) : zadan!;
    d.uvezeni.set(i.id, { tekst, izvornik: b && c && c.ok ? izvornikPdf(c.rad, b) : undefined });
    await upisiJavniIzvor(pool, k, i, tekst, await vektori(tekst));
  }
  for (const { tekst, ...i } of LITERATURA) d.uvezeni.set(i.id, { tekst });
  for (const { tekst, ...i } of LITERATURA) await upisiRad(pool, k, USTANOVA, { vrsta: "zadana-literatura", kolegijDo: new Date(Date.now() + 120 * 86_400_000), ...i }, tekst, await vektori(tekst));
  for (const r of RANIJI) {
    const studentId = OSOBE[r.student as Osoba], predano = new Date();
    d.radovi.set(r.id, { datoteka: Buffer.from(r.tekst), studentId, kolegij: r.kolegij, akademskaGodina: r.godina, predano });
    await upisiRad(pool, k, USTANOVA, { vrsta: "predani-rad", id: r.id, studentId, kolegij: r.kolegij, akademskaGodina: r.godina, predano }, r.tekst, await vektori(r.tekst));
  }
}

/** Radovi iz mape koju je slozio "npm run radovi" ili ju je dao fakultet. */
export const napuniIzMape = (mapa: string, pool: Pool, k: Kljucevi, d: DemoDomacin, model: ModelZnacenja | null, zapis: (r: string) => void) =>
  uveziMapu(mapa, { upisi: async (i, tekst, izvornik) => {
    await upisiJavniIzvor(pool, k, i, tekst, model ? await vektoriIzvora(model, tekst) : undefined);
    d.uvezeni.set(i.id, { tekst, izvornik });
    zapis(i.naslov);
  } });
