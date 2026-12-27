// Izvjestaj istrage: isti prikaz kao u aplikaciji, u jednoj HTML datoteci koja radi i bez mreze.
// Podudarno je crveno i u radu i u izvoru, a poveznica otvara stranicu bas na tom mjestu.
import { readFileSync } from "node:fs";
import { mjestaRaspona, type ProcitanRad } from "../citanje/index.ts";
import type { Raspon } from "../navodi.ts";
import { provjeriPodudarnost, rasponiIzvora, ZbirkaUMemoriji } from "../provjera.ts";
import type { Izdvojeno } from "../izdvajanje.ts";
import { mjestaIzvornika, prilagoditelj } from "../srodni.ts";
import type { ProvjeraLiterature } from "../popis-radova.ts";
import { opisZapazanja } from "../tekst.ts";
import type { IzvorZnacenja, NalazZnacenja } from "./prijevodi.ts";
import { jednakoUIzvoru } from "../usporedba.ts";

/** PDF iz kojeg je tekst; pomak je njegov pocetak u tekstu izvora. */
export interface ProcitanPdf { adresa: string; datoteka: Uint8Array; rad: ProcitanRad; pomak: number }
export interface ProcitanIzvor { url: string; tekst: string; naslov?: string; pdf?: ProcitanPdf; html?: string; /** Datum citanja kad stranica nije procitana danas. */ procitano?: string }
export interface ZnacenjeRada { izvori: readonly IzvorZnacenja[]; izvora: number; nalazi: readonly NalazZnacenja[] }
const OKO = 220;

/** Adresa koja u pregledniku skoci na odlomak i oznaci ga (text fragment). PDF skoci na stranicu, a Firefox ondje i potrazi pocetak odlomka. */
export function adresaMjesta(url: string, odlomak: string, stranica?: number): string {
  const r = odlomak.trim().split(/\s+/);
  if (stranica) return `${url.split("#")[0]}#page=${stranica}&search=${encodeURIComponent(r.slice(0, 6).join(" "))}&phrase=true`;
  if (/\.pdf(?:$|[?#])/i.test(url)) return url;
  const k = (x: string[]) => encodeURIComponent(x.join(" ")).replaceAll("-", "%2D");
  return `${url.split("#")[0]}#:~:text=${r.length <= 10 ? k(r) : `${k(r.slice(0, 5))},${k(r.slice(-5))}`}`;
}
/** Nekoliko rijeci prije i poslije, da se vidi gdje odlomak stoji. */
export const oko = (t: string, [a, b]: Raspon) => ({
  prije: (a > OKO ? "… " : "") + t.slice(Math.max(0, a - OKO), a).replace(a > OKO ? /^\S*\s+/ : /^/, ""),
  poslije: t.slice(b, b + OKO).replace(b + OKO < t.length ? /\s+\S*$/ : /$^/, "") + (b + OKO < t.length ? " …" : ""),
});

/** Odgovor istog oblika kakav prikazu daje API. */
/** `traje` je prvi rezultat: pretraga interneta jos nije gotova. */
export interface StanjePretrage { odlomaka: number; nepretrazeno: number; cijeliWeb: boolean; traje?: true }

export function podaciIzvjestaja(tekst: string, izvori: readonly ProcitanIzvor[], datum: string, web?: StanjePretrage, literatura?: ProvjeraLiterature, /** Zbirke s kojima je rad usporedjen, svaka u jednom retku. */ opseg?: readonly string[], znacenje?: ZnacenjeRada, izdvojeno?: readonly Izdvojeno[]) {
  const prilagodi = prilagoditelj(tekst), prilagodeni = izvori.map((i) => prilagodi(i.tekst));
  const { izvori: udjeli, ...r } = provjeriPodudarnost(tekst, new ZbirkaUMemoriji(izvori.map((i, n) => ({ id: String(n), vrsta: "izvor", tekst: prilagodeni[n] }))), { bezPokrivenih: true, izdvojeno });
  const s = new Set(r.podudaranja.map((p) => p.izvorId)), rijeci = new Map(udjeli.map((u) => [u.izvorId, u.rijeci]));
  const rasponi = new Map<string, ReturnType<typeof rasponiIzvora>>();
  const raspon = (id: string) => { let r = rasponi.get(id); if (!r) rasponi.set(id, r = rasponiIzvora(prilagodeni[Number(id)])); return r; };
  const izvornici = izvori.map((i, n) => mjestaIzvornika(i.tekst, prilagodeni[n]));
  return {
    stanje: "gotovo", tekst, iskljucenja: [], znacenje: znacenje ? {
      izvora: znacenje.izvora,
      nalazi: znacenje.nalazi.map(({ izvor, uIzvoru: u, ...n }) => { const t = znacenje.izvori[izvor].tekst, r = [u.pocetak, u.kraj] as const; return { ...n, izvorId: `z${izvor}`, mjesta: [], odlomakIzvora: t.slice(...r), okoIzvora: oko(t, r), adresaMjesta: znacenje.izvori[izvor].url }; }),
    } : null, web, literatura, opseg,
    izvori: [...[...s].sort((a, b) => (rijeci.get(b) ?? 0) - (rijeci.get(a) ?? 0)).map((id) => {
      const { url, naslov, procitano } = izvori[Number(id)];
      return { id, vrsta: "javni-izvor", naslov: naslov || url.replace(/^https?:\/\//, ""), autori: new URL(url).host, licenca: `pročitano ${procitano ?? datum}`, poveznica: url, rijeci: rijeci.get(id) ?? 0, iskljucen: false };
    }), ...[...new Set(znacenje?.nalazi.map((n) => n.izvor))].map((n) => {
      const { url, naslov } = znacenje!.izvori[n];
      return { id: `z${n}`, vrsta: "javni-izvor", naslov: naslov || url, autori: new URL(url).host, licenca: `pročitano ${datum}`, poveznica: url, rijeci: 0, iskljucen: false };
    })],
    izvjestaj: { ...r, zapazanja: r.zapazanja.map((x) => ({ ...x, opis: opisZapazanja(x) })), podudaranja: r.podudaranja.map(({ uIzvoru, ...p }) => {
      const i = izvori[Number(p.izvorId)], q = raspon(p.izvorId)(uIzvoru), r = izvornici[Number(p.izvorId)](q), odlomak = i.tekst.slice(...r);
      const srodniJezik = prilagodeni[Number(p.izvorId)] !== i.tekst, prilagoden = prilagodeni[Number(p.izvorId)].slice(...q);
      const m = i.pdf && r[0] >= i.pdf.pomak ? mjestaRaspona(i.pdf.rad, [r[0] - i.pdf.pomak, r[1] - i.pdf.pomak])[0]?.mjesto : undefined, stranica = m?.vrsta === "stranica" ? m.stranica : undefined;
      return { ...p, mjesta: [], odlomakIzvora: odlomak, jednakoIzvora: jednakoUIzvoru(tekst, p.jednako, prilagoden).map(mjestaIzvornika(odlomak, prilagoden)), ...(srodniJezik && { srodniJezik: true as const }), pocetakIzvora: r[0], stranicaIzvora: stranica, okoIzvora: oko(i.tekst, r), adresaMjesta: adresaMjesta(stranica ? i.pdf!.adresa : i.url, odlomak, stranica), kopija: undefined as string | undefined };
    }) },
  };
}

export function izvjestajHtml(podaci: ReturnType<typeof podaciIzvjestaja>): string {
  const citaj = (f: string) => readFileSync(new URL(`../../prikaz/${f}`, import.meta.url));
  const css = citaj("izvjestaj.css").toString().replace(/url\("\.\/(pisma\/[\w-]+\.woff2)"\)/g, (_, f) => `url("data:font/woff2;base64,${citaj(f).toString("base64")}")`);
  const js = ["dijelovi.js", "tekstovi.js", "objasni.js", "izvjestaj.js"].map((f) => citaj(f).toString().replace(/^import .*$/gm, "").replace(/^export /gm, "")).join("\n");
  // "<" u podacima ne smije zatvoriti skriptu.
  const json = JSON.stringify(podaci).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:">
${podaci.web?.traje ? '<meta http-equiv="refresh" content="30">\n' : ""}<title>Provjera podudarnosti</title><style>${css}</style></head>
<body><header class="traka"><span class="ime">Ductura</span><h1>Provjera podudarnosti</h1>
<button type="button" class="gumb tihi" id="tema" aria-pressed="false">Svijetli prikaz</button><button type="button" class="gumb" id="izvoz">Izvezi PDF</button></header>
<main id="izvjestaj"></main>
<script type="application/json" id="podaci">${json}</script>
<script type="module">${js}
prikaziIzvjestaj(document.getElementById("izvjestaj"), JSON.parse(document.getElementById("podaci").textContent), null);
document.getElementById("izvoz").onclick = () => print();
document.getElementById("tema").onclick = (e) => { const s = document.documentElement.dataset.tema !== "svijetla"; document.documentElement.dataset.tema = s ? "svijetla" : "tamna"; e.target.setAttribute("aria-pressed", String(s)); };
</script></body></html>
`;
}
