// HTTP API provjere podudarnosti. Student i nastavnik dobivaju isti odgovor.
import type { Pool } from "pg";
import { JAVNO, type Kljucevi } from "../baza/kljuc.ts";
import { uTransakciji } from "../baza/pg-zbirka.ts";
import { mjestaRaspona, oznaciUProcesu, procitajRad } from "../citanje/index.ts";
import { odlomakIzvora, rasponIzvora } from "../provjera.ts";
import { jednakoUIzvoru } from "../usporedba.ts";
import type { Raspon } from "../navodi.ts";
import { opisZapazanja } from "../tekst.ts";
import { adresaMjesta, oko } from "../agent/izvjestaj.ts";
import { PRAVILA_KOPIJE } from "../agent/html.ts";
import { kopijaIzvora } from "../agent/kopije.ts";
import type { WebIzvor } from "../agent/pretraga-rada.ts";
import type { Akter, Domacin } from "./domacin.ts";
import { otisakTeksta, type SpremljenIzvjestaj, type SpremljenIzvor } from "./radnik.ts";

const OSNOVA = "/api/v1/podudarnost";
const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const NAJVISE_TIJELA = 4096;
/** Otvaranje izvjestaja cita rad i izvore, a procesa za citanje su samo dva na cijelom servisu. */
const NAJVISE_OTVARANJA = 4;

class Odbijeno extends Error {
  readonly status: number;
  /** Sekunde do sljedeceg dopustenog zahtjeva. */
  readonly cekaj?: number;
  constructor(status: number, kod: string, cekaj?: number) { super(kod); this.status = status; this.cekaj = cekaj; }
}
const json = (x: unknown, status = 200) => Response.json(x, { status, headers: { "cache-control": "no-store" } });

export function napraviApi(pool: Pool, kljucevi: Kljucevi, domacin: Domacin): (z: Request) => Promise<Response> {
  const kao = <T>(a: Akter, sql: string, p: unknown[]) =>
    uTransakciji(pool, "podudarnost_api", a.ustanovaId, async (c) => (await c.query(sql, p)).rows as T[]);

  /**
   * Jedna osoba otvara izvjestaje jedan po jedan, pa ne moze zauzeti oba mjesta za citanje.
   * Preko granice dobiva 429. Pristup se provjerava tek kad dodje na red.
   */
  const otvaranja = new Map<string, { broj: number; zadnje: Promise<unknown> }>();
  async function naRedu<T>(a: Akter, z: Request, posao: () => Promise<T>): Promise<T> {
    const tko = `${a.ustanovaId}/${a.osobaId}`, o = otvaranja.get(tko) ?? { broj: 0, zadnje: Promise.resolve() };
    if (o.broj >= NAJVISE_OTVARANJA) throw new Odbijeno(429, "previse-otvaranja", 2);
    otvaranja.set(tko, o);
    o.broj++;
    // Tko je u medjuvremenu zatvorio stranicu, vise ne trosi citanje.
    const moj = o.zadnje.then(() => { z.signal.throwIfAborted(); return posao(); });
    o.zadnje = moj.catch(() => {});
    try { return await moj; } finally { if (--o.broj === 0) otvaranja.delete(tko); }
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

  async function dostupna(a: Akter, id: string) {
    const [p] = await kao<{ id: string; rad_id: string; prije_predaje: boolean; stanje: string; izvjestaj: SpremljenIzvjestaj | null; zavrseno: Date | null }>(
      a, "select id, rad_id, prije_predaje, stanje, izvjestaj, zavrseno from podudarnost.provjere where id = $1", [id]);
    const o = p && await domacin.odnos(a, p.rad_id);
    if (!o || (o.odnos === "nastavnik" && (p.prije_predaje || !o.predan))) throw new Odbijeno(404, "nije-pronadeno");
    return { p, o };
  }

  /** Zadnji gotov izracun (prvi rezultat to nije) bez polozaja, jer oni vrijede samo uz tekst koji je tada provjeren. */
  function raniji({ izvjestaj: s, zavrseno }: { izvjestaj: SpremljenIzvjestaj | null; zavrseno: Date | null }) {
    return s?.izvjestaj && !s.web?.traje ? { inacica: s.otisakTeksta, postotak: s.izvjestaj.postotak, zavrseno, izvori: s.izvori.map(({ dokument: _, ...i }) => i) } : null;
  }

  async function prikazi(a: Akter, id: string): Promise<Response> {
    const { p } = await dostupna(a, id);
    const osnovno = { id: p.id, stanje: p.stanje, prijePredaje: p.prije_predaje, zavrseno: p.zavrseno };
    if (!prikaziv(p)) return json({ ...osnovno, raniji: raniji(p) });
    const { otisakTeksta: otisak, izvjestaj, izvori: spremljeni, znacenje, web, ...bez } = p.izvjestaj;
    const ostalo = { ...bez, web: web ?? null, izvori: spremljeni.map(({ dokument: _, ...i }) => i) };
    const iskljucenja = await kao(a, `select izvor, razlog, vrijeme, ukinuto from podudarnost.iskljucenja where provjera_id = $1 order by id`, [id]);
    if (!izvjestaj) return json({ ...osnovno, ...ostalo, izvjestaj: null, iskljucenja });
    const rad = await domacin.rad(a.ustanovaId, p.rad_id);
    const c = rad && await procitajRad(rad.datoteka);
    if (!c?.ok || otisakTeksta(c.rad.tekst) !== otisak) return json({ ...osnovno, promijenjen: true, raniji: raniji(p) });
    const vazeci = spremljeni.filter((i) => !i.iskljucen), tekstovi = await tekstoviIzvora(a, id, vazeci), sWeba = await webIzvori(a, p, vazeci);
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
      izvjestaj: { ...izvjestaj, zapazanja: izvjestaj.zapazanja.map((x) => ({ ...x, opis: opisZapazanja(x) })), podudaranja: izvjestaj.podudaranja.map(({ uIzvoru, ...x }, n) => {
        const w = sWeba.get(x.izvorId);
        if (w) return { ...x, mjesta: mjestaRaspona(c.rad, [x.pocetak, x.kraj]), ...prikazWeba(w, uIzvoru, x.jednako, c.rad.tekst, n) };
        // Samo podudarni odlomak, bez okolnog teksta.
        const odlomak = tekstovi.has(x.izvorId) ? odlomakIzvora(tekstovi.get(x.izvorId)!.tekst, uIzvoru) : null;
        return {
          ...x, mjesta: mjestaRaspona(c.rad, [x.pocetak, x.kraj]),
          odlomakIzvora: odlomak, jednakoIzvora: odlomak === null ? undefined : jednakoUIzvoru(c.rad.tekst, x.jednako, odlomak),
          stranicaIzvora: tekstovi.get(x.izvorId)?.stranice && stranica(x.izvorId, rasponIzvora(tekstovi.get(x.izvorId)!.tekst, uIzvoru)[0]),
        };
      }) },
    });
  }

  const kljucKopija = (a: Akter, p: { rad_id: string; prije_predaje: boolean }) => ({ ustanovaId: a.ustanovaId, radId: p.rad_id, prijePredaje: p.prije_predaje });
  /** Stranice s interneta iz ovog izvjestaja; zamijenjena ili obrisana kopija nema odlomka. */
  async function webIzvori(a: Akter, p: { rad_id: string; prije_predaje: boolean }, izvori: readonly SpremljenIzvor[]): Promise<Map<string, WebIzvor>> {
    const trazeni = izvori.filter((i) => i.web), k = trazeni.length ? await domacin.webKopije?.citaj(kljucKopija(a, p)) : null, r = new Map<string, WebIzvor>();
    for (const i of trazeni) {
      const w = k?.izvori.find((x) => "poveznica" in i && x.url === i.poveznica);
      if (w && otisakTeksta(w.tekst) === i.web!.otisak) r.set(i.id, w);
    }
    return r;
  }

  /** Procitana stranica ili PDF s interneta, s crvenim podudarnim rijecima. */
  async function webOriginal(w: WebIzvor, nalazi: { n: number; uIzvoru: { od: number; do: number }; jednako: readonly Raspon[] }[], rad: string, kaoPdf: boolean): Promise<Response> {
    const oznake = nalazi.map((x) => { const [od, do_] = rasponIzvora(w.tekst, x.uIzvoru); return { n: x.n, rasponi: jednakoUIzvoru(rad, x.jednako, w.tekst.slice(od, do_)).map(([y, z]): [number, number] => [od + y, od + z]) }; });
    if (kaoPdf && w.pdf) {
      const { datoteka, pomak } = w.pdf, c = await procitajRad(datoteka);
      const b = c.ok && await oznaciUProcesu(datoteka, spoji(oznake.flatMap((o) => o.rasponi).filter(([y]) => y >= pomak)).flatMap(([y, z]) => mjestaRaspona(c.rad, [y - pomak, z - pomak])));
      if (b) return pdfOdgovor(b);
    }
    // Tudji HTML ide s nase adrese: "sandbox" mu daje zasebno podrijetlo, bez skripti, obrazaca i kolacica.
    return new Response(kopijaIzvora(w, oznake, new Intl.DateTimeFormat("hr-HR", { dateStyle: "short", timeZone: "Europe/Zagreb" }).format(new Date(w.procitano))), { headers: {
      "content-type": "text/html; charset=utf-8", "content-security-policy": `sandbox allow-popups allow-popups-to-escape-sandbox; frame-ancestors 'none'; ${PRAVILA_KOPIJE}`,
      "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" } });
  }

  /** PDF javnog izvora u kojem su crveno oznacene rijeci koje se podudaraju s radom, a kod slicnosti po znacenju cijeli odlomak. */
  async function original(a: Akter, id: string, izvor: string, dio: string | null): Promise<Response> {
    const { p } = await dostupna(a, id), s = p.izvjestaj;
    const i = prikaziv(p) && s?.izvjestaj ? s.izvori.find((x) => x.id === izvor && !x.iskljucen && x.vrsta === "javni-izvor") : undefined;
    if (i?.web) {
      const w = (await webIzvori(a, p, [i])).get(izvor), rad = w && await domacin.rad(a.ustanovaId, p.rad_id), c = rad && await procitajRad(rad.datoteka);
      if (!w || !c?.ok || otisakTeksta(c.rad.tekst) !== s!.otisakTeksta) throw new Odbijeno(404, "nije-pronadeno");
      return webOriginal(w, s!.izvjestaj!.podudaranja.flatMap((x, n) => x.izvorId === izvor ? [{ ...x, n }] : []), c.rad.tekst, dio === "pdf");
    }
    const [d] = i ? await dokumenti(a, id, [i]) : [];
    const b = d?.vrsta === "javni-izvor" ? await domacin.izvornik(a.ustanovaId, d.vanjski_id) : null, c = b && await procitajRad(b);
    if (!b || !c?.ok || c.rad.format !== "pdf" || c.rad.skripta) throw new Odbijeno(404, "nije-pronadeno");
    const tekst = c.rad.tekst.slice(0, c.rad.tijeloDo);
    if (!istiTekst(a, d, tekst)) throw new Odbijeno(404, "nije-pronadeno");
    const moji = <T extends { izvorId: string }>(x: readonly T[]) => x.filter((y) => y.izvorId === izvor);
    const predan = await domacin.rad(a.ustanovaId, p.rad_id), r = predan && await procitajRad(predan.datoteka);
    // Polozaji jednakih rijeci vrijede samo uz provjereni tekst; inace je oznacen cijeli odlomak.
    const isti = r?.ok && otisakTeksta(r.rad.tekst) === s!.otisakTeksta ? r.rad.tekst : null;
    const rijeci = (x: { uIzvoru: { od: number; do: number }; jednako: readonly (readonly [number, number])[] }): [number, number][] => {
      const [od, do_] = rasponIzvora(tekst, x.uIzvoru), j = isti === null ? [] : jednakoUIzvoru(isti, x.jednako, tekst.slice(od, do_));
      return j.length ? j.map(([y, z]) => [od + y, od + z]) : [[od, do_]];
    };
    const rasponi = [...moji(s!.izvjestaj!.podudaranja).flatMap(rijeci), ...moji(s!.znacenje?.nalazi ?? []).map((x): [number, number] => [x.uIzvoru.pocetak, x.uIzvoru.kraj])];
    const oznaceno = await oznaciUProcesu(b, spoji(rasponi).flatMap((r) => mjestaRaspona(c.rad, r)));
    if (!oznaceno) throw new Odbijeno(404, "nije-pronadeno");
    return pdfOdgovor(oznaceno);
  }

  /** Zamijenjen tekst nema odlomka ni izvornika: polozaji bi pali na krivo mjesto. */
  const istiTekst = (a: Akter, d: { vrsta: string; cijeli_tekst: string | null }, tekst: string) =>
    d.cijeli_tekst === kljucevi.otisakCijelog(d.vrsta === "javni-izvor" ? JAVNO : a.ustanovaId, tekst);

  const dokumenti = (a: Akter, provjera: string, izvori: SpremljenIzvor[]) =>
    kao<{ id: string; vrsta: SpremljenIzvor["vrsta"]; vanjski_id: string; cijeli_tekst: string | null }>(
      a, "select d.id, d.vrsta, o.vanjski_id, o.cijeli_tekst from podudarnost.oznake_izvora($1) o join podudarnost.dokumenti d on d.id = o.id where d.id = any($2::bigint[])", [provjera, izvori.flatMap((i) => i.dokument ?? [])]);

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
    const { p, o } = await dostupna(a, id);
    if (o.odnos !== "nastavnik") throw new Odbijeno(403, "samo-nastavnik");
    // Iskljucenje bi prekinulo pretragu interneta i pokrenulo je iz pocetka.
    if (p.stanje === "u-obradi" && prikaziv(p)) throw new Odbijeno(409, "provjera-traje");
    const { izvor, razlog } = await tijelo(z);
    if (typeof izvor !== "string" || typeof razlog !== "string" || razlog.trim().length < 5 || razlog.length > 500) throw new Odbijeno(400, "potreban-razlog");
    const [{ x }] = await kao<{ x: boolean }>(a, "select podudarnost.iskljuci_izvor($1,$2,$3,$4) as x", [id, izvor, razlog, a.osobaId]);
    if (!x) throw new Odbijeno(404, "nije-pronadeno");
    return json({ id }, 202);
  }

  async function vrati(a: Akter, id: string, izvor: string): Promise<Response> {
    const { p, o } = await dostupna(a, id);
    if (o.odnos !== "nastavnik") throw new Odbijeno(403, "samo-nastavnik");
    if (p.stanje === "u-obradi" && prikaziv(p)) throw new Odbijeno(409, "provjera-traje");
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
      if (m && !m[2] && z.method === "GET") return await naRedu(a, z, () => prikazi(a, m[1]));
      const n = new RegExp(`^${OSNOVA}/provjere/(${UUID})/original/([0-9a-f]{16})$`).exec(put);
      if (n && z.method === "GET") return await naRedu(a, z, () => original(a, n[1], n[2], new URL(z.url).searchParams.get("dio")));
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

/** Gotov izvjestaj ili prvi rezultat dok pretraga interneta traje; stari izracun ponovljene provjere nije ni jedno. */
const prikaziv = <P extends { stanje: string; izvjestaj: SpremljenIzvjestaj | null }>(p: P): p is P & { izvjestaj: SpremljenIzvjestaj } =>
  p.izvjestaj !== null && (p.stanje === "gotovo" || (p.stanje === "u-obradi" && Boolean(p.izvjestaj.web?.traje)));

const pdfOdgovor = (b: Uint8Array) => new Response(Buffer.from(b), { headers: { "content-type": "application/pdf", "content-disposition": 'inline; filename="izvor.pdf"', "cache-control": "no-store", "x-content-type-options": "nosniff" } });

/** Odlomak s interneta. Stranica je javna, pa se vidi i okolni tekst; `sidroIzvora` je mjesto u oznacenoj kopiji. */
function prikazWeba(w: WebIzvor, uIzvoru: { od: number; do: number }, jednako: readonly Raspon[], rad: string, n: number) {
  const r = rasponIzvora(w.tekst, uIzvoru), odlomak = w.tekst.slice(...r), uPdfu = w.pdf && r[0] >= w.pdf.pomak ? w.pdf : undefined;
  const stranica = uPdfu ? uPdfu.stranice.findLastIndex((od) => od <= r[0] - uPdfu.pomak) + 1 || undefined : undefined;
  return {
    odlomakIzvora: odlomak, jednakoIzvora: jednakoUIzvoru(rad, jednako, odlomak), okoIzvora: oko(w.tekst, r), stranicaIzvora: stranica,
    sidroIzvora: stranica ? `page=${stranica}` : `ductura-n${n}`, adresaMjesta: adresaMjesta(stranica ? uPdfu!.adresa : w.url, odlomak, stranica),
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
  const t = await z.text();
  if (t.length > NAJVISE_TIJELA) throw new Odbijeno(413, "prevelik-zahtjev");
  try {
    const x: unknown = JSON.parse(t);
    if (typeof x === "object" && x !== null && !Array.isArray(x)) return x as Record<string, unknown>;
  } catch { /* isti odgovor kao za pogresan oblik */ }
  throw new Odbijeno(400, "neispravan-zahtjev");
}
