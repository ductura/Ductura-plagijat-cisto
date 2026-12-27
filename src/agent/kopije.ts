// Oznacene kopije procitanih izvora, uz izvjestaj. Stranica na webu moze se promijeniti ili nestati,
// a kopija pokazuje sto je agent procitao: PDF i stranica izgledaju kao izvorni, a podudarne su rijeci crvene.
// Ostaju na racunalu onoga tko je pokrenuo provjeru; ne ulaze u pamcenje ni u zajednicku bazu.
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { mjestaRaspona, oznaciUProcesu } from "../citanje/index.ts";
import type { Raspon } from "../navodi.ts";
import { oznacenaStranica, tekstIzHtmla, type Oznaka } from "./html.ts";
import type { podaciIzvjestaja, ProcitanIzvor } from "./izvjestaj.ts";

const cist = (t: string) => t.replace(/[&<>"]/g, (z) => `&#${z.charCodeAt(0)};`);

/** Cijeli procitani tekst, kad HTML-a nema (npr. propis iz pamcenja); svaki nalaz ima svoje sidro ductura-n0, ductura-n1... */
export function kopijaStranice(i: Pick<ProcitanIzvor, "url" | "tekst" | "naslov">, oznake: readonly Oznaka[], datum: string): string {
  const rubovi = [...new Set([0, i.tekst.length, ...oznake.flatMap((o) => o.rasponi.flat())])].sort((a, b) => a - b), sidra = new Map<number, number[]>();
  for (const { n, rasponi } of oznake) if (rasponi.length) sidra.set(rasponi[0][0], [...sidra.get(rasponi[0][0]) ?? [], n]);
  const svi = oznake.flatMap((o) => o.rasponi);
  let html = "";
  rubovi.forEach((a, k) => {
    for (const n of sidra.get(a) ?? []) html += `<a id="ductura-n${n}"></a>`;
    if (k + 1 === rubovi.length) return;
    const b = rubovi[k + 1], t = cist(i.tekst.slice(a, b));
    html += svi.some(([x, y]) => x <= a && b <= y) ? `<mark>${t}</mark>` : t;
  });
  return `<!doctype html>
<html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${cist(i.naslov || i.url)}</title>
<style>body{max-width:760px;margin:0 auto;padding:24px 18px;background:#fcfbf8;color:#242422;font:17px/1.7 Georgia,serif;overflow-wrap:anywhere}header{border-bottom:1px solid #cfccc4;margin-bottom:20px;padding-bottom:14px;font-size:14px}h1{font-size:20px;margin:0}article{white-space:pre-wrap}mark{background:#ffc9c4;color:#a3120b;text-decoration:underline 2px #d0021b;text-underline-offset:3px}a[id]{scroll-margin-top:35vh}</style></head>
<body><header><h1>${cist(i.naslov || i.url)}</h1><a href="${cist(i.url)}" rel="noopener noreferrer">${cist(i.url)}</a><br>Tekst stranice kako je pročitan ${cist(datum)}. Kontrolni zbroj teksta (SHA-256): ${createHash("sha256").update(i.tekst).digest("hex")}</header>
<article>${html}</article></body></html>
`;
}

/** Stranica s oznakama; samo tekst kad HTML-a nema ili je nalaz u PDF-u uz stranicu. */
export function kopijaIzvora(i: Pick<ProcitanIzvor, "url" | "tekst" | "naslov" | "html">, oznake: readonly Oznaka[], datum: string): string {
  const t = i.html && tekstIzHtmla(i.html), naStranici = t && i.tekst.startsWith(t) && oznake.every((o) => o.rasponi.every(([, b]) => b <= t.length));
  return naStranici ? oznacenaStranica(i.html!, i.url, oznake, datum) : kopijaStranice(i, oznake, datum);
}

/** Sprema kopije u mapu do izvjestaja i nalazima dodaje adresu. Prijasnje kopije istog izvjestaja brisu se. */
export async function spremiKopije(izvjestaj: string, izvori: readonly ProcitanIzvor[], x: ReturnType<typeof podaciIzvjestaja>, datum: string): Promise<void> {
  const mapa = `${basename(izvjestaj).replace(/\.html?$/i, "")}-izvori`, put = join(dirname(izvjestaj), mapa);
  await rm(put, { recursive: true, force: true });
  if (x.izvori.length) await mkdir(put, { recursive: true });
  // Izvori slicnosti po znacenju (z0, z1 ...) nemaju podudaranja, pa ni kopiju.
  await Promise.all(x.izvori.map(async ({ id }) => {
    const i = izvori[Number(id)];
    if (!i) return;
    const moji = x.izvjestaj.podudaranja.flatMap((p, n) => p.izvorId === id ? [{ p, n, rasponi: p.jednakoIzvora.map(([a, b]): Raspon => [a + p.pocetakIzvora, b + p.pocetakIzvora]) }] : []);
    const { pdf } = i, uPdfu = pdf ? moji.filter(({ p }) => p.stranicaIzvora) : [];
    if (pdf && !pdf.rad.skripta && uPdfu.length) {
      const b = await oznaciUProcesu(pdf.datoteka, uPdfu.flatMap((m) => m.rasponi.flatMap(([a, c]) => mjestaRaspona(pdf.rad, [a - pdf.pomak, c - pdf.pomak]))));
      if (b) {
        await writeFile(join(put, `${id}.pdf`), b);
        for (const { p } of uPdfu) p.kopija = `${mapa}/${id}.pdf#page=${p.stranicaIzvora}`;
      }
    }
    // Nalaz izvan PDF-a, npr. u sazetku na stranici casopisa, i PDF koji se ne moze oznaciti.
    const ostali = moji.filter(({ p }) => !p.kopija);
    if (ostali.length === 0) return;
    await writeFile(join(put, `${id}.html`), kopijaIzvora(i, ostali, datum));
    for (const { p, n } of ostali) p.kopija = `${mapa}/${id}.html#ductura-n${n}`;
  }));
  // Isti nalaz uz druge postavke vodi na istu kopiju.
  const kopije = new Map(x.izvjestaj.podudaranja.map((p) => [`${p.izvorId}|${p.pocetak}|${p.kraj}`, p.kopija]));
  for (const p of x.zaPostavke?.podudaranja ?? []) p.kopija = kopije.get(`${p.izvorId}|${p.pocetak}|${p.kraj}`);
}
