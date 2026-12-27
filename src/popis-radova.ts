// Provjera literature prema popisu radova iz Hrcka i Dabra: postoji li navedeni rad i gdje se otvara.
// Popis ima samo podatke o radovima. Radi iz vlastite datoteke koju puni skupljac ili izravno iz Lektine baze.
// Nepronadjen izvor NIJE dokaz da izvor ne postoji: knjige, strani i dio novijih radova nisu u popisu.
import { DatabaseSync, type StatementSync } from "node:sqlite";
import type { Povlacenje } from "./crossref.ts";
import { jeStavka, popisiLiterature, type Raspon } from "./navodi.ts";

export interface RadPopisa { naslov: string; autori: string; godina?: number; url: string }
/** Vraca kandidate; odluku donosi `pronadji`. */
export interface PopisRadova { trazi(stavke: readonly string[]): Promise<RadPopisa[][]> }
export interface NadenRad extends RadPopisa { pocetak: number; kraj: number; /** Godina u radu razlikuje se od godine u popisu za vise od jedne. */ drugaGodina?: true; povlacenje?: Povlacenje }
/** `strani`: stanje provjere stranih radova u Crossrefu; bez nje se pitao samo domaci popis. */
export interface ProvjeraLiterature { stavki: number; nadeno: NadenRad[]; strani?: "traje" | "gotovo" | "nepotpuno" }

const NAJKRACI_NASLOV = 12, SLICNO = 0.85, NAJVISE_KANDIDATA = 15, RIJETKO = 4000;
const VRSTA_RADA = /\s*:\s*(?:završni|diplomski|doktorski|magistarski|specijalistički)\b.*$/iu;
const bezZnakova = (s: string): string => s.replace(/[đĐ]/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Slova i brojke bez razmaka: prelom retka i interpunkcija ne smetaju. */
export const kljuc = (s: string): string => bezZnakova(s).replace(/[^a-z0-9]/g, "");
/** Isti oblik kao stupac title_norm u Lekti, gdje je "đ" ispusteno. */
const kljucLekte = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const rijeci = (s: string): string[] => bezZnakova(s).match(/[a-z0-9]+/g) ?? [];

const POCETAK_STAVKE = /^(?:(?:\p{Lu}\.[ -]?){1,3}\p{Lu}[\p{L}’'-]+(?:[ -]\p{Lu}[\p{L}-]+)?(?:,|\s+(?:and|i|et|&)\s)|\p{Lu}[\p{L}’'-]+(?:[ -]\p{Lu}[\p{L}-]+)?,?\s+\p{Lu}\p{Ll}*[.,:]|\p{Lu}.{2,150}\((?:1[89]|20)\d{2})/u, REDNI_BROJ = /^\[?\d{1,3}(?:[.)]|\])\s+\S/;
/** Popis literature kao stavke. `popisLiterature` sluzi izuzimanju, pa u PDF-u zna spojiti nekoliko stavki u jednu. */
export const stavkeLiterature = (tekst: string): [number, number][] => popisiLiterature(tekst).flatMap((p) => stavkePopisa(tekst, p));
/** Formula, natuknica ili obicna recenica izmedju stavki nije navedeni rad. */
const jeRad = (s: string): boolean => {
  const t = s.replace(/[*_]/g, "").replace(/\s+/g, " ").trim();
  return !/\\[a-zA-Z(\[]|\$\\/.test(s) && (jeStavka(t) || /https?:\/\/|www\.|\bN\.? ?N\.?(?![\p{L}])|\b(?:1[5-9]|20)\d{2}\b/u.test(t) && (OZNAKA.test(t) || POCETAK_STAVKE.test(t)));
};
const potpuna = (s: string): boolean => /https?:\/\/|www\.|(?<!\d)(?:1[5-9]|20)\d{2}(?!\d)/.test(s);
const CRTICA = /^[-•–]\s+\S/;
/** Redni broj ili crtica na pocetku stavke. */
const OZNAKA = /^(?:\[?\d{1,3}[\].)]|[-•–])\s*\S/;
function stavkePopisa(tekst: string, rasponi: readonly Raspon[]): [number, number][] {
  if (rasponi.length < 2) return [];
  const od = rasponi[0][1], kraj = rasponi.at(-1)![1], redci = [...tekst.slice(od, kraj).matchAll(/[^\n]*\S[^\n]*/g)].map((m) => ({ od: od + m.index, t: m[0].trim() }));
  const crtice = redci.filter((x) => CRTICA.test(x.t)).length >= Math.max(3, redci.length / 3);
  const numeriran = redci.filter((x) => REDNI_BROJ.test(x.t)).length >= Math.max(3, redci.length / 8), stavke: [number, number][] = [];
  redci.forEach((x, i) => {
    const prije = redci[i - 1]?.t ?? "";
    // Dug redak je cijeli odlomak (DOCX), pa iza njega uvijek pocinje nova stavka.
    // Iza praznog retka nova je stavka i bez prepoznatog autora ako su i prijasnja i ova potpune: svaka ima svoju godinu ili poveznicu.
    const odlomak = i > 0 && /\n[ \t\r]*\n/.test(tekst.slice(redci[i - 1].od, x.od)) && !/[,;:&-]$/.test(prije) && /^[*_"„]*(?:\p{Lu}|https?:|www\.)/u.test(x.t) && potpuna(x.t) && potpuna(tekst.slice(stavke.at(-1)![0], x.od));
    const nova = i === 0 || (!numeriran && odlomak) || (crtice && CRTICA.test(x.t)) || (numeriran ? REDNI_BROJ.test(x.t) : prije.length > 130 || (/[.\d/)\]]$/.test(prije) && !/(?:^|[\s.])\p{Lu}\.$/u.test(prije) && POCETAK_STAVKE.test(x.t)));
    if (nova) stavke.push([x.od, kraj]);
    if (nova && stavke.length > 1) stavke.at(-2)![1] = x.od;
  });
  return stavke.map(([a, b]): [number, number] => [a, a + tekst.slice(a, b).trimEnd().length]).filter(([a, b]) => kljuc(tekst.slice(a, b)).length >= 20 && jeRad(tekst.slice(a, b)));
}

/** Moguci naslovi u stavci: tekst u navodnicima, iza godine i iza autora. */
export function mogucNaslov(stavka: string): string[] {
  const s = stavka.replace(/https?:\/\/\S+|\bdoi:?\s*\S+/gi, " ").replace(/\s+/g, " ").trim(), izlaz: string[] = [];
  const dodaj = (t: string | undefined) => { const x = t?.replace(/^[\s.,:;)\]]+/, "").split(/[.?!]\s+(?=[\p{Lu}\d„“"»])|\.\s*$|[”“"»],/u)[0].replace(/[„“”"»«*_]/g, "").trim(); if (x && kljuc(x).length >= NAJKRACI_NASLOV) izlaz.push(x.slice(0, 300)); };
  dodaj(/[„“"»]([^„“”"»«]{12,300})[”“"«]/u.exec(s)?.[1]);
  // "Horvat, Ivo, Naslov, Zagreb, 2010." i "HORVAT Ivo, Naslov, Zagreb": naslov je prvi dio koji ne izgleda kao ime.
  const redom = iza(s);
  if (redom && /^[^.:(]*$/.test(redom.prije)) dodaj(redom.naslov);
  dodaj(/^.{3,200}?\(?\b(?:1[89]|20)\d{2}[a-z]?\b\)?(.+)$/u.exec(s)?.[1]);
  // "Horvat, I. Naslov. Casopis 2010." i "Horvat, Ivo: Naslov, Zagreb 2010."
  dodaj(/^.{3,200}?(?:\p{Lu}\.|:|\p{Ll}{3,}\.)\s+(\p{Lu}.{11,})$/u.exec(s)?.[1]);
  if (redom) dodaj(redom.naslov);
  return [...new Set(izlaz)];
}
const IME = /^(?:(?:\p{Lu}[\p{L}’'-]*\.?|i|and|und|et|&|dr|sur|ur|von|van|de|der)[\s-]*){1,4}\.?$/u;
function iza(stavka: string): { prije: string; naslov: string } | undefined {
  const s = stavka.replace(OZNAKA, (x) => x.slice(-1)).replace(/[*_]/g, "");
  let od = 0;
  for (const d of s.split(/(?<=,|;|\.(?=\s+\p{Lu}\p{L}{3})|:)\s+/u)) {
    const t = d.replace(/[,;:.\s]+$/, "");
    if (od > 0 && !IME.test(t) && !/^\(?\d/.test(t)) return t.length >= 12 && /\s/.test(t) ? { prije: s.slice(0, od), naslov: t } : undefined;
    if (od === 0 && !IME.test(t)) return undefined;
    od += d.length + 1;
  }
  return undefined;
}

function slicnost(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return 0;
  const n = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) { const g = a.slice(i, i + 2); n.set(g, (n.get(g) ?? 0) + 1); }
  let isto = 0;
  for (let i = 0; i < b.length - 1; i++) { const g = b.slice(i, i + 2), x = n.get(g) ?? 0; if (x > 0) { isto++; n.set(g, x - 1); } }
  return (2 * isto) / (a.length + b.length - 2);
}

/** Isti glavni naslov, a posve drukciji podnaslov: drugi rad istog autora. Izostavljen podnaslov nije razlika. */
function drugiPodnaslov(stavka: string, naslov: string): boolean {
  const [glavni, ...ostalo] = naslov.split(/\s*:\s/), g = kljuc(glavni), njegov = new Set(rijeci(ostalo.join(" ")).filter((r) => r.length > 3).map((r) => r.slice(0, 5)));
  if (njegov.size < 2) return false;
  for (const m of stavka.matchAll(/\s*:\s/g)) {
    if (!kljuc(stavka.slice(0, m.index)).endsWith(g)) continue;
    const moj = rijeci(stavka.slice(m.index + m[0].length).split(/[.;(/„"“]/)[0]).slice(0, 8).filter((r) => r.length > 3);
    return moj.length >= 2 && !moj.some((r) => njegov.has(r.slice(0, 5)));
  }
  return false;
}

/** Naslov mora stajati u stavci (ili joj biti gotovo jednak), a uz njega i prezime barem jednog autora. */
export function pronadji(stavka: string, kandidati: readonly RadPopisa[]): Omit<NadenRad, "pocetak" | "kraj"> | undefined {
  const cijela = kljuc(stavka), sve = new Set(rijeci(stavka)), prva = rijeci(stavka).find((x) => !/^\d+$/.test(x)), naslovi = mogucNaslov(stavka).map(kljuc), godine = [...stavka.matchAll(/\b(?:1[89]|20)\d{2}(?=\b|[a-z]\b)/g)].map((m) => Number(m[0]));
  let najbolji: { r: RadPopisa; ocjena: number } | undefined;
  for (const r of kandidati) {
    // Dabar uz naslov zna dodati vrstu rada; podnaslov se u literaturi cesto izostavlja.
    const naslov = r.naslov.replace(VRSTA_RADA, ""), k = kljuc(naslov), glavni = kljuc(naslov.split(/\s*:\s|[.?!]\s/)[0]);
    if (k.length < NAJKRACI_NASLOV) continue;
    const s = cijela.includes(k) ? 1 : glavni.length >= 25 && cijela.includes(glavni) && !drugiPodnaslov(stavka, naslov) ? 0.95 : Math.max(0, ...naslovi.map((n) => slicnost(n, k)));
    // "Prezime, Ime; Prezime, Ime": prezime od vise rijeci dovoljna je jedna rijec. Dvoslovno ("Su") vrijedi samo na pocetku stavke.
    const autor = r.autori.split(";").some((a) => rijeci(a.split(",")[0]).some((p) => (p.length > 2 && sve.has(p)) || (p.length === 2 && prva === p)));
    if (s < SLICNO || !autor) continue;
    // Isti naslov zna imati vise zapisa: prednost ima ista godina, pa susjedna, pa dulji naslov.
    const ocjena = s + (r.godina !== undefined && godine.some((g) => Math.abs(g - r.godina!) <= 1) ? 1 : 0) + (r.godina !== undefined && godine.includes(r.godina) ? 0.5 : 0) + k.length / 10_000;
    if (!najbolji || ocjena > najbolji.ocjena) najbolji = { r, ocjena };
  }
  if (!najbolji) return undefined;
  const { r } = najbolji, druga = r.godina !== undefined && godine.length > 0 && !godine.some((g) => Math.abs(g - r.godina!) <= 1);
  return { naslov: r.naslov, autori: r.autori, ...(r.godina !== undefined && { godina: r.godina }), url: r.url, ...(druga && { drugaGodina: true as const }) };
}

/** Stavke popisa literature, svaka usporedjena s popisom radova. Bez literature nema ni upita. */
export async function provjeriLiteraturu(tekst: string, popis: PopisRadova): Promise<ProvjeraLiterature> {
  const stavke = stavkeLiterature(tekst);
  if (stavke.length === 0) return { stavki: 0, nadeno: [] };
  const kandidati = await popis.trazi(stavke.map(([a, b]) => tekst.slice(a, b)));
  return { stavki: stavke.length, nadeno: stavke.flatMap(([pocetak, kraj], i) => { const r = pronadji(tekst.slice(pocetak, kraj), kandidati[i] ?? []); return r ? [{ pocetak, kraj, ...r }] : []; }) };
}

/** Popis u vlastitoj datoteci. */
export class LokalniPopis implements PopisRadova {
  #b: DatabaseSync;
  #nadi: StatementSync; #cesto: StatementSync; #postoji: StatementSync; #dodaj: StatementSync; #promijeni: StatementSync; #brisiFts: StatementSync; #dodajFts: StatementSync;
  constructor(put = ":memory:") {
    const b = this.#b = new DatabaseSync(put);
    b.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS rad (id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, naslov TEXT NOT NULL, autori TEXT NOT NULL, godina INTEGER) STRICT;
      CREATE VIRTUAL TABLE IF NOT EXISTS naslov USING fts5(rijeci, content='', contentless_delete=1, detail=none);
      CREATE VIRTUAL TABLE IF NOT EXISTS rjecnik USING fts5vocab(naslov, row);`);
    this.#cesto = b.prepare("SELECT doc FROM rjecnik WHERE term = ?");
    this.#nadi = b.prepare(`SELECT r.naslov, r.autori, r.godina, r.url FROM (SELECT rowid FROM naslov WHERE naslov MATCH ? ORDER BY rank LIMIT ${NAJVISE_KANDIDATA}) n JOIN rad r ON r.id = n.rowid`);
    this.#postoji = b.prepare("SELECT id, naslov, autori, godina FROM rad WHERE url = ?");
    this.#dodaj = b.prepare("INSERT INTO rad (url, naslov, autori, godina) VALUES (?, ?, ?, ?)");
    this.#promijeni = b.prepare("UPDATE rad SET naslov = ?, autori = ?, godina = ? WHERE id = ?");
    this.#brisiFts = b.prepare("DELETE FROM naslov WHERE rowid = ?");
    this.#dodajFts = b.prepare("INSERT INTO naslov (rowid, rijeci) VALUES (?, ?)");
  }
  dodaj(radovi: Iterable<RadPopisa>): void {
    this.#b.exec("BEGIN");
    try {
      for (const { url, naslov, autori, godina = null } of radovi) {
        const s = this.#postoji.get(url) as { id: number; naslov: string; autori: string; godina: number | null } | undefined;
        if (s && s.naslov === naslov && s.autori === autori && s.godina === godina) continue;
        if (s) { this.#promijeni.run(naslov, autori, godina, s.id); this.#brisiFts.run(s.id); }
        const id = s?.id ?? this.#dodaj.run(url, naslov, autori, godina).lastInsertRowid;
        this.#dodajFts.run(id, rijeci(naslov).join(" "));
      }
      this.#b.exec("COMMIT");
    } catch (g) { this.#b.exec("ROLLBACK"); throw g; }
  }
  async trazi(stavke: readonly string[]): Promise<RadPopisa[][]> {
    return stavke.map((s) => {
      // Traze se samo najrjedje rijeci naslova; ceste ("razvoj", "analiza") usporavaju upit, a nista ne razlikuju.
      const poznate = [...new Set((mogucNaslov(s).join(" ") || s).split(/\s+/).flatMap(rijeci))].filter((x) => x.length > 3).slice(0, 30)
        .map((x) => ({ x, n: (this.#cesto.get(x) as { doc: number } | undefined)?.doc ?? 0 })).filter((y) => y.n > 0).sort((a, b) => a.n - b.n);
      const rijetke = poznate.filter((y) => y.n <= RIJETKO).slice(0, 5), upit = (rijetke.length > 0 ? rijetke : poznate.slice(0, 4)).map((y) => `"${y.x}"`).join(rijetke.length > 0 ? " OR " : " AND ");
      return upit === "" ? [] : (this.#nadi.all(upit) as unknown as (RadPopisa & { godina: number | null })[]).map(({ godina, ...r }) => ({ ...r, ...(godina !== null && { godina }) }));
    });
  }
  broj(): number { return (this.#b.prepare("SELECT count(*) AS n FROM rad").get() as { n: number }).n; }
  zatvori(): void { this.#b.close(); }
}

type Dohvati = (url: string, init: RequestInit) => Promise<Response>;
/** Lektin popis, samo za citanje, kroz funkciju koja u Lekti vec postoji (migracija 0032). Salju se samo naslovi iz literature, nikad tekst rada. */
export class LektinPopis implements PopisRadova {
  #rest: string; #kljuc: string; #dohvati: Dohvati;
  constructor(adresa: string, kljucServisa: string, dohvati: Dohvati = fetch) { this.#rest = `${adresa.replace(/\/+$/, "")}/rest/v1/`; this.#kljuc = kljucServisa; this.#dohvati = dohvati; }
  async #pitaj<T>(put: string, tijelo?: unknown): Promise<T> {
    const o = await this.#dohvati(this.#rest + put, { method: tijelo ? "POST" : "GET", headers: { apikey: this.#kljuc, authorization: `Bearer ${this.#kljuc}`, "content-type": "application/json" }, ...(tijelo !== undefined && { body: JSON.stringify(tijelo) }), signal: AbortSignal.timeout(15_000) });
    if (!o.ok) throw new Error(`Lektin popis: ${o.status}`);
    return await o.json() as T;
  }
  async trazi(stavke: readonly string[]): Promise<RadPopisa[][]> {
    const upiti = stavke.flatMap((s, i) => mogucNaslov(s).map((n) => ({ i, q: kljucLekte(n) }))).filter((x) => x.q.length >= 8), izlaz: RadPopisa[][] = stavke.map(() => []);
    // Baza prekida upit nakon 8 sekundi, pa idu male skupine.
    for (let od = 0; od < upiti.length; od += 20) {
      const dio = upiti.slice(od, od + 20);
      const nadeno = (await this.#pitaj<{ q_index: number; title: string; year: number | null; url: string | null }[]>("rpc/corpus_search_many", { qs: dio.map((x) => x.q) })).filter((r) => r.url);
      if (nadeno.length === 0) continue;
      // Funkcija ne vraca autore, a bez autora se rad ne potvrdjuje.
      const adrese = [...new Set(nadeno.map((r) => `"${r.url}"`))];
      const autori = new Map((await this.#pitaj<{ url: string; authors: string | null }[]>(`corpus_works?select=url,authors&url=in.(${encodeURIComponent(adrese.join(","))})`)).map((r) => [r.url, r.authors ?? ""]));
      for (const r of nadeno) izlaz[dio[r.q_index - 1].i].push({ naslov: r.title, autori: autori.get(r.url!) ?? "", url: r.url!, ...(r.year !== null && { godina: r.year }) });
    }
    return izlaz;
  }
}
