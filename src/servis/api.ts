// HTTP API provjere podudarnosti. Student i nastavnik dobivaju isti odgovor.
import type { Pool } from "pg";
import { JAVNO, type Kljucevi } from "../baza/kljuc.ts";
import { uTransakciji } from "../baza/pg-zbirka.ts";
import { mjestaRaspona, oznaciUProcesu, procitajRad } from "../citanje/index.ts";
import { odlomakIzvora, rasponIzvora } from "../provjera.ts";
import { opisZapazanja } from "../tekst.ts";
import type { Akter, Domacin } from "./domacin.ts";
import { OgranicenjeZahtjeva, procitajTijelo } from "./granice.ts";
import { otisakTeksta, type SpremljenIzvjestaj, type SpremljenIzvor } from "./radnik.ts";

const OSNOVA = "/api/v1/podudarnost";
const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const NAJVISE_TIJELA = 4096;
/** Otvaranje izvjestaja cita rad i izvore, a procesa za citanje su samo dva na cijelom servisu. */
const NAJVISE_OTVARANJA = 4;
/** Sva otvaranja zajedno, da mnogo osoba ne napuni red citanja bez granice. */
const NAJVISE_OTVARANJA_UKUPNO = 64;
/** Iskljucenje i vracanje izvora po osobi; svako pokrece novi izracun. */
const NAJVISE_IZMJENA_U_MINUTI = 30;

class Odbijeno extends Error {
  readonly status: number;
  /** Sekunde do sljedeceg dopustenog zahtjeva. */
  readonly cekaj?: number;
  constructor(status: number, kod: string, cekaj?: number) { super(kod); this.status = status; this.cekaj = cekaj; }
}
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'" } });

export function napraviApi(pool: Pool, kljucevi: Kljucevi, domacin: Domacin): (z: Request) => Promise<Response> {
  const kao = <T>(a: Akter, sql: string, p: unknown[]) =>
    uTransakciji(pool, "podudarnost_api", a.ustanovaId, async (c) => (await c.query(sql, p)).rows as T[]);

  /**
   * Jedna osoba otvara izvjestaje jedan po jedan, pa ne moze zauzeti oba mjesta za citanje.
   * Preko granice dobiva 429. Pristup se provjerava tek kad dodje na red.
   */
  const otvaranja = new Map<string, { broj: number; zadnje: Promise<unknown> }>();
  let otvaranjaUkupno = 0;
  const izmjene = new OgranicenjeZahtjeva(NAJVISE_IZMJENA_U_MINUTI, 60_000);
  const provjeriIzmjenu = (a: Akter) => {
    const cekaj = izmjene.provjeri(`${a.ustanovaId}/${a.osobaId}`);
    if (cekaj > 0) throw new Odbijeno(429, "previse-izmjena", cekaj);
  };
  async function naRedu<T>(a: Akter, z: Request, posao: () => Promise<T>): Promise<T> {
    const tko = `${a.ustanovaId}/${a.osobaId}`, o = otvaranja.get(tko) ?? { broj: 0, zadnje: Promise.resolve() };
    if (o.broj >= NAJVISE_OTVARANJA || otvaranjaUkupno >= NAJVISE_OTVARANJA_UKUPNO) throw new Odbijeno(429, "previse-otvaranja", 2);
    otvaranja.set(tko, o);
    o.broj++; otvaranjaUkupno++;
    // Tko je u medjuvremenu zatvorio stranicu, vise ne trosi citanje.
    const moj = o.zadnje.then(() => { z.signal.throwIfAborted(); return posao(); });
    o.zadnje = moj.catch(() => {});
    try { return await moj; } finally { otvaranjaUkupno--; if (--o.broj === 0) otvaranja.delete(tko); }
  }

  async function zatrazi(a: Akter, z: Request): Promise<Response> {
    const { radId } = await tijelo(z);
    if (typeof radId !== "string" || radId === "" || radId.length > 500) throw new Odbijeno(400, "neispravan-zahtjev");
    const o = await domacin.odnos(a, radId);
    // Nastavnik provjerava samo predani rad. Nepostojece i nedopusteno su isto.
    if (!o || (o.odnos === "nastavnik" && !o.predan)) throw new Odbijeno(404, "nije-pronadeno");
    const [{ id, cekaj }] = await kao<{ id: string; cekaj: number }>(a, "select id, cekaj from podudarnost.zatrazi_provjeru($1,$2)", [radId, !o.predan]);
    if (cekaj > 0) throw new Odbijeno(429, "prerano", cekaj);
    return json({ id }, 202);
  }

  async function potvrdiOdnos(a: Akter, p: { rad_id: string; prije_predaje: boolean } | undefined) {
    if (!p) throw new Odbijeno(404, "nije-pronadeno");
    const o = await domacin.odnos(a, p.rad_id);
    if (!o || (o.odnos === "nastavnik" && (p.prije_predaje || !o.predan))) throw new Odbijeno(404, "nije-pronadeno");
    return o;
  }

  async function dostupna(a: Akter, id: string) {
    const [p] = await kao<{ id: string; rad_id: string; prije_predaje: boolean; stanje: string; izvjestaj: SpremljenIzvjestaj | null; zavrseno: Date | null }>(
      a, "select id, rad_id, prije_predaje, stanje, izvjestaj, zavrseno from podudarnost.provjere where id = $1", [id]);
    return { p, o: await potvrdiOdnos(a, p) };
  }

  // Čitanje rada i označavanje PDF-a mogu trajati. Dok zahtjev čeka,
  // ustanova može vratiti rad na doradu ili ukinuti pristup osobi.
  async function otvori(a: Akter, id: string, izvor?: string): Promise<Response> {
    const { p } = await dostupna(a, id);
    const odgovor = izvor ? await original(a, id, izvor, p) : await prikazi(a, id, p);
    await potvrdiOdnos(a, p);
    return odgovor;
  }

  type Provjera = Awaited<ReturnType<typeof dostupna>>["p"];

  /** Zadnji gotov izracun bez polozaja, jer oni vrijede samo uz tekst koji je tada provjeren. */
  function raniji({ izvjestaj: s, zavrseno }: { izvjestaj: SpremljenIzvjestaj | null; zavrseno: Date | null }) {
    return s?.izvjestaj ? { inacica: s.otisakTeksta, postotak: s.izvjestaj.postotak, zavrseno, izvori: s.izvori.map(({ dokument: _, ...i }) => i) } : null;
  }

  async function prikazi(a: Akter, id: string, p: Provjera): Promise<Response> {
    const osnovno = { id: p.id, stanje: p.stanje, prijePredaje: p.prije_predaje, zavrseno: p.zavrseno };
    if (p.stanje !== "gotovo" || !p.izvjestaj) return json({ ...osnovno, raniji: raniji(p) });
    const { otisakTeksta: otisak, izvjestaj, izvori: spremljeni, znacenje, ...bez } = p.izvjestaj;
    const ostalo = { ...bez, izvori: spremljeni.map(({ dokument: _, ...i }) => i) };
    const iskljucenja = await kao(a, `select izvor, razlog, vrijeme, ukinuto from podudarnost.iskljucenja where provjera_id = $1 order by id`, [id]);
    if (!izvjestaj) return json({ ...osnovno, ...ostalo, izvjestaj: null, iskljucenja });
    const rad = await domacin.rad(a.ustanovaId, p.rad_id);
    const c = rad && await procitajRad(rad.datoteka);
    if (!c?.ok || otisakTeksta(c.rad.tekst) !== otisak) return json({ ...osnovno, promijenjen: true, raniji: raniji(p) });
    const tekstovi = await tekstoviIzvora(a, id, spremljeni.filter((i) => !i.iskljucen));
    /** Stranica izvornika; samo javni izvor ciji je PDF pohranjen. */
    const stranica = (izvorId: string, pocetak: number) => {
      const n = tekstovi.get(izvorId)?.stranice?.findLastIndex((od) => od <= pocetak) ?? -1;
      return n < 0 ? undefined : n + 1;
    };
    return json({
      ...osnovno, ...ostalo, inacica: otisak, iskljucenja, tekst: c.rad.tekst,
      znacenje: znacenje && { ...znacenje, nalazi: znacenje.nalazi.map(({ uIzvoru, ...x }) => ({
        ...x, mjesta: mjestaRaspona(c.rad, [x.pocetak, x.kraj]),
        odlomakIzvora: tekstovi.get(x.izvorId)?.tekst.slice(uIzvoru.pocetak, uIzvoru.kraj) || null,
        stranicaIzvora: stranica(x.izvorId, uIzvoru.pocetak),
      })) },
      izvjestaj: { ...izvjestaj, zapazanja: izvjestaj.zapazanja.map((x) => ({ ...x, opis: opisZapazanja(x) })), podudaranja: izvjestaj.podudaranja.map(({ uIzvoru, ...x }) => ({
        ...x, mjesta: mjestaRaspona(c.rad, [x.pocetak, x.kraj]),
        // Samo podudarni odlomak, bez okolnog teksta.
        odlomakIzvora: tekstovi.has(x.izvorId) ? odlomakIzvora(tekstovi.get(x.izvorId)!.tekst, uIzvoru) : null,
        stranicaIzvora: tekstovi.get(x.izvorId)?.stranice && stranica(x.izvorId, rasponIzvora(tekstovi.get(x.izvorId)!.tekst, uIzvoru)[0]),
      })) },
    });
  }

  /** PDF javnog izvora u kojem su zuto oznaceni svi dijelovi koji se podudaraju s radom. */
  async function original(a: Akter, id: string, izvor: string, p: Provjera): Promise<Response> {
    const s = p.izvjestaj;
    const i = p.stanje === "gotovo" && s?.izvjestaj ? s.izvori.find((x) => x.id === izvor && !x.iskljucen && x.vrsta === "javni-izvor") : undefined;
    const [d] = i ? await dokumenti(a, id, [i]) : [];
    const b = d?.vrsta === "javni-izvor" ? await domacin.izvornik(a.ustanovaId, d.vanjski_id) : null, c = b && await procitajRad(b);
    if (!b || !c?.ok || c.rad.format !== "pdf" || c.rad.skripta) throw new Odbijeno(404, "nije-pronadeno");
    const tekst = c.rad.tekst.slice(0, c.rad.tijeloDo);
    if (!istiTekst(a, d, tekst)) throw new Odbijeno(404, "nije-pronadeno");
    const moji = <T extends { izvorId: string }>(x: readonly T[]) => x.filter((y) => y.izvorId === izvor);
    const rasponi = [...moji(s!.izvjestaj!.podudaranja).map((x) => rasponIzvora(tekst, x.uIzvoru)), ...moji(s!.znacenje?.nalazi ?? []).map((x): [number, number] => [x.uIzvoru.pocetak, x.uIzvoru.kraj])];
    const oznaceno = await oznaciUProcesu(b, spoji(rasponi).flatMap((r) => mjestaRaspona(c.rad, r)));
    if (!oznaceno) throw new Odbijeno(404, "nije-pronadeno");
    return new Response(Buffer.from(oznaceno), { headers: { "content-type": "application/pdf", "content-disposition": 'inline; filename="izvor.pdf"', "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" } });
  }

  /** Zamijenjen tekst nema odlomka ni izvornika: polozaji bi pali na krivo mjesto. */
  const istiTekst = (a: Akter, d: { vrsta: string; cijeli_tekst: string | null }, tekst: string) =>
    d.cijeli_tekst === kljucevi.otisakCijelog(d.vrsta === "javni-izvor" ? JAVNO : a.ustanovaId, tekst);

  const dokumenti = (a: Akter, provjera: string, izvori: SpremljenIzvor[]) =>
    kao<{ id: string; vrsta: SpremljenIzvor["vrsta"]; vanjski_id: string; cijeli_tekst: string | null }>(
      a, "select d.id, d.vrsta, o.vanjski_id, o.cijeli_tekst from podudarnost.oznake_izvora($1) o join podudarnost.dokumenti d on d.id = o.id where d.id = any($2::bigint[])", [provjera, izvori.map((i) => i.dokument)]);

  async function tekstoviIzvora(a: Akter, provjera: string, izvori: SpremljenIzvor[]) {
    const r = new Map<string, { tekst: string; stranice?: number[] }>();
    // Dokument koji je u medjuvremenu obrisan vise nema odlomka.
    for (const d of await dokumenti(a, provjera, izvori)) {
      const t = d.vrsta === "predani-rad" ? await tekstRada(a.ustanovaId, d.vanjski_id)
        : await domacin.tekstIzvora(a.ustanovaId, { vrsta: d.vrsta, vanjskiId: d.vanjski_id });
      // Izvornik se otvara samo za javni izvor, i kad aplikacija ima datoteku literature.
      if (t !== null && istiTekst(a, d, t.tekst)) r.set(izvori.find((i) => i.dokument === d.id)!.id, d.vrsta === "javni-izvor" ? t : { tekst: t.tekst });
    }
    return r;
  }

  async function tekstRada(ustanovaId: string, radId: string): Promise<{ tekst: string } | null> {
    const rad = await domacin.rad(ustanovaId, radId);
    const c = rad && await procitajRad(rad.datoteka);
    return c?.ok ? { tekst: c.rad.tekst.slice(0, c.rad.tijeloDo) } : null;
  }

  async function iskljuci(a: Akter, id: string, z: Request): Promise<Response> {
    provjeriIzmjenu(a);
    const { o } = await dostupna(a, id);
    if (o.odnos !== "nastavnik") throw new Odbijeno(403, "samo-nastavnik");
    const { izvor, razlog } = await tijelo(z);
    if (typeof izvor !== "string" || typeof razlog !== "string" || razlog.trim().length < 5 || razlog.length > 500) throw new Odbijeno(400, "potreban-razlog");
    const [{ x }] = await kao<{ x: boolean }>(a, "select podudarnost.iskljuci_izvor($1,$2,$3,$4) as x", [id, izvor, razlog, a.osobaId]);
    if (!x) throw new Odbijeno(404, "nije-pronadeno");
    return json({ id }, 202);
  }

  async function vrati(a: Akter, id: string, izvor: string): Promise<Response> {
    provjeriIzmjenu(a);
    const { o } = await dostupna(a, id);
    if (o.odnos !== "nastavnik") throw new Odbijeno(403, "samo-nastavnik");
    const [{ x }] = await kao<{ x: boolean }>(a, "select podudarnost.vrati_izvor($1,$2,$3) as x", [id, izvor, a.osobaId]);
    if (!x) throw new Odbijeno(404, "nije-pronadeno");
    return json({ id }, 202);
  }

  return async (z) => {
    try {
      const a = await domacin.akter(z);
      if (!a) throw new Odbijeno(401, "potrebna-prijava");
      const put = new URL(z.url).pathname;
      if (z.method === "POST" && put === `${OSNOVA}/provjere`) return await zatrazi(a, z);
      const m = new RegExp(`^${OSNOVA}/provjere/(${UUID})(/iskljucenja(?:/([0-9a-f]{16}))?)?$`).exec(put);
      if (m && !m[2] && z.method === "GET") return await naRedu(a, z, () => otvori(a, m[1]));
      const n = new RegExp(`^${OSNOVA}/provjere/(${UUID})/original/([0-9a-f]{16})$`).exec(put);
      if (n && z.method === "GET") return await naRedu(a, z, () => otvori(a, n[1], n[2]));
      if (m?.[2] && !m[3] && z.method === "POST") return await iskljuci(a, m[1], z);
      if (m?.[3] && z.method === "DELETE") return await vrati(a, m[1], m[3]);
      throw new Odbijeno(404, "nije-pronadeno");
    } catch (g) {
      if (g instanceof Odbijeno) {
        const r = json({ greska: g.message, ...(g.cekaj && { cekaj: g.cekaj }) }, g.status);
        if (g.cekaj) r.headers.set("retry-after", String(g.cekaj));
        return r;
      }
      throw g;
    }
  };
}

/** Isti dio izvora moze biti u vise nalaza; oznacava se jednom. */
function spoji(rasponi: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of rasponi.sort((x, y) => x[0] - y[0])) {
    const z = out.at(-1);
    if (z && a <= z[1]) z[1] = Math.max(z[1], b); else out.push([a, b]);
  }
  return out;
}

async function tijelo(z: Request): Promise<Record<string, unknown>> {
  if (!z.headers.get("content-type")?.startsWith("application/json")) throw new Odbijeno(415, "potreban-json");
  const t = await procitajTijelo(z, NAJVISE_TIJELA);
  if (t === null) throw new Odbijeno(413, "prevelik-zahtjev");
  try {
    const x: unknown = JSON.parse(t);
    if (typeof x === "object" && x !== null && !Array.isArray(x)) return x as Record<string, unknown>;
  } catch { /* isti odgovor kao za pogresan oblik */ }
  throw new Odbijeno(400, "neispravan-zahtjev");
}
