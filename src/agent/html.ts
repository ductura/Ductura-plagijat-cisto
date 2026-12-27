// Tekst web-stranice i put natrag: za svaki znak teksta zna se gdje je u HTML-u,
// pa se podudarni dio moze oznaciti na samoj stranici.
import type { Raspon } from "../navodi.ts";

const ZNAKOVI: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", scaron: "š", Scaron: "Š", ndash: "\u2013", mdash: "\u2014", bdquo: "„", ldquo: "\u201c", rdquo: "\u201d", hellip: "…" };
const DIJELOVI = /<!--[\s\S]*?-->|<(script|style|noscript|svg|title)\b[\s\S]*?<\/\1\s*>|<[^>]+>|&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));|[^<&]+|[<&]/gi;
/** Oznake usred recenice ili rijeci ne razdvajaju tekst. */
const U_RETKU = /^<\/?(?:b|i|em|strong|a|span|sup|sub|u|font|mark)\b/i;

function znak(m: RegExpMatchArray): string {
  const k = m[2] ? parseInt(m[2], 16) : m[3] ? Number(m[3]) : 0;
  return m[4] ? ZNAKOVI[m[4]] ?? m[0] : k > 0 && k <= 0x10ffff ? String.fromCodePoint(k) : " ";
}
/** Daje znakove teksta redom, s mjestom u HTML-u; niz bjelina je jedan razmak. */
function procitaj(html: string, zapisi: (tekst: string, od: number, do_: number) => void): void {
  let razmak = false, poceo = false;
  const dodaj = (t: string, od: number, do_: number) => {
    if (razmak && poceo) zapisi(" ", -1, -1);
    razmak = false; poceo = true;
    zapisi(t, od, do_);
  };
  for (const m of html.matchAll(DIJELOVI)) {
    const t = m[0], od = m.index;
    if (t[0] === "<" && t.length > 1) { if (m[1] || t.startsWith("<!--") || !U_RETKU.test(t)) razmak = true; continue; }
    if (t[0] === "&" && t.length > 1) { const z = znak(m); if (z.trim() === "") razmak = true; else dodaj(z, od, od + t.length); continue; }
    for (const r of t.matchAll(/\s+|\S+/g)) if (r[0].trim() === "") razmak = true; else dodaj(r[0], od + r.index, od + r.index + r[0].length);
  }
}
export function tekstIzHtmla(html: string): string {
  const out: string[] = [];
  procitaj(html, (t) => out.push(t));
  return out.join("");
}

const cist = (t: string) => t.replace(/[&<>"]/g, (z) => `&#${z.charCodeAt(0)};`);
/** Vrijedi i kao zaglavlje: tudja stranica ne smije nista pokrenuti ni poslati. */
export const PRAVILA_KOPIJE = "default-src 'none'; img-src https: data:; style-src https: 'unsafe-inline'; font-src https: data:; form-action 'none'";
export interface Oznaka { n: number; rasponi: readonly Raspon[] }

/**
 * Stranica kakva je procitana, s crvenim podudarnim rijecima. Izgled i slike dolaze s izvorne adrese,
 * a skripte, okviri i preusmjeravanja su uklonjeni. Rasponi su polozaji u `tekstIzHtmla(html)`.
 */
export function oznacenaStranica(html: string, url: string, oznake: readonly Oznaka[], datum: string): string {
  const rasponi = oznake.flatMap((o) => o.rasponi), izmjene: [od: number, do_: number, novo: string][] = [];
  const sidra = oznake.filter((o) => o.rasponi.length).map((o) => ({ n: o.n, na: o.rasponi[0][0] }));
  let k = 0;
  procitaj(html, (t, od, do_) => {
    const a = k; k += t.length;
    if (od < 0) return;
    const cijeli = do_ - od !== t.length; // entitet se oznacava cijeli
    const rubovi = [...new Set([a, k, ...(cijeli ? [] : rasponi.flat().filter((r) => r > a && r < k))])].sort((x, y) => x - y);
    rubovi.slice(0, -1).forEach((x, i) => {
      const y = rubovi[i + 1], h: [number, number] = cijeli ? [od, do_] : [od + x - a, od + y - a];
      const s = sidra.filter((z) => z.na >= x && z.na < y).map((z) => `<a id="ductura-n${z.n}"></a>`).join("");
      if (rasponi.some(([p, q]) => p < y && x < q)) izmjene.push([...h, `${s}<mark class="ductura">${html.slice(...h)}</mark>`]);
    });
  });
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script\s*>|<\/?(?:script|iframe|frame|object|embed|base)\b[^>]*>|<meta\b[^>]*http-equiv[^>]*>/gi)) izmjene.push([m.index, m.index + m[0].length, ""]);
  izmjene.sort((a, b) => a[0] - b[0]);
  let out = "", dokle = 0;
  for (const [od, do_, novo] of izmjene) { if (od < dokle) continue; out += html.slice(dokle, od) + novo; dokle = do_; }
  out += html.slice(dokle);
  // Susjedne oznake i razmak medju njima su jedna crvena crta.
  out = out.replace(/<\/mark>(\s+)<mark class="ductura">/g, "$1");
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${PRAVILA_KOPIJE}"><meta name="referrer" content="no-referrer"><base href="${cist(url)}">
<style>mark.ductura{background:#ffc9c4!important;color:#a3120b!important;-webkit-text-fill-color:#a3120b!important;text-decoration:underline 2px #d0021b!important;text-underline-offset:3px!important;box-decoration-break:clone;-webkit-box-decoration-break:clone}a[id^="ductura-n"]{scroll-margin-top:35vh}.ductura-traka{all:initial;display:block;padding:10px 16px;background:#191a1a;color:#faf9f5;font:14px/1.5 Georgia,serif;overflow-wrap:anywhere}.ductura-traka a{color:#dcc28a}</style>
<div class="ductura-traka">Kopija stranice, pročitana ${cist(datum)}. Podudarni dio označen je crveno. Izvorna adresa: <a href="${cist(url)}" rel="noopener noreferrer">${cist(url)}</a></div>
${out}`;
}
