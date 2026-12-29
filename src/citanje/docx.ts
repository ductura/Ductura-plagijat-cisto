// Citanje DOCX-a: tekst po odlomcima, biljeske, uvuceni citati i tekst koji
// se na stranici ne vidi. Bez ovisnosti. Izbrisani tekst (pracenje izmjena),
// kodovi polja, sadrzaj, zaglavlja i podnozja ne ulaze.
import { inflateRawSync } from "node:zlib";
import type { Raspon } from "../navodi.ts";
import { gornjiBroj, GRANICE, Slagac, type Citanje, type RazlogNecitanja } from "./rad.ts";

class Neuspjeh extends Error {
  razlog: RazlogNecitanja;
  constructor(razlog: RazlogNecitanja) { super(razlog); this.razlog = razlog; }
}

/** Dijelovi ZIP-a po imenu; raspakira se samo trazeni dio, do granice. */
function otvoriZip(b: Uint8Array): (ime: string) => string | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let kraj = b.length - 22;
  while (kraj >= 0 && kraj > b.length - 65_558 && v.getUint32(kraj, true) !== 0x06054b50) kraj--;
  if (kraj < 0 || v.getUint32(kraj, true) !== 0x06054b50) throw new Neuspjeh("ostecena-datoteka");
  const mapa = new Map<string, { nacin: number; velicina: number; raspakirano: number; od: number }>();
  const ukupno = v.getUint16(kraj + 10, true);
  if (ukupno > GRANICE.dijelovaZip) throw new Neuspjeh("preslozena-datoteka");
  let p = v.getUint32(kraj + 16, true);
  for (let n = ukupno; n > 0; n--) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new Neuspjeh("ostecena-datoteka");
    if (v.getUint16(p + 8, true) & 1) throw new Neuspjeh("zasticena-datoteka");
    const duljinaImena = v.getUint16(p + 28, true);
    if (p + 46 + duljinaImena > b.length) throw new Neuspjeh("ostecena-datoteka");
    const ime = new TextDecoder().decode(b.subarray(p + 46, p + 46 + duljinaImena));
    if (mapa.has(ime)) throw new Neuspjeh("ostecena-datoteka");
    mapa.set(ime, { nacin: v.getUint16(p + 10, true), velicina: v.getUint32(p + 20, true),
      raspakirano: v.getUint32(p + 24, true), od: v.getUint32(p + 42, true) });
    p += 46 + duljinaImena + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  // Zajednicka granica za sve dijelove koji se citaju, ne samo jedan po jedan:
  // vise dijelova ispod pojedinacne granice ne smije zajedno biti zip bomba.
  let preostalo = GRANICE.docxUkupno;
  return (ime) => {
    const d = mapa.get(ime);
    if (!d) return null;
    // Deklarirana raspakirana velicina provjerava se prije raspakiravanja.
    // 0xffffffff je ZIP64 zapis, koji ovaj citac ne podrzava.
    if (d.raspakirano === 0xffffffff || d.velicina === 0xffffffff || d.od === 0xffffffff)
      throw new Neuspjeh("ostecena-datoteka");
    if (d.raspakirano > GRANICE.dioDatoteke || d.raspakirano > preostalo) throw new Neuspjeh("prevelika-datoteka");
    if (d.od + 30 > b.length || v.getUint32(d.od, true) !== 0x04034b50) throw new Neuspjeh("ostecena-datoteka");
    const od = d.od + 30 + v.getUint16(d.od + 26, true) + v.getUint16(d.od + 28, true);
    if (od > b.length || d.velicina > b.length - od) throw new Neuspjeh("ostecena-datoteka");
    const sirovo = b.subarray(od, od + d.velicina);
    if (d.nacin !== 0 && d.nacin !== 8) throw new Neuspjeh("ostecena-datoteka");
    let x: Uint8Array;
    try { x = d.nacin === 0 ? sirovo : inflateRawSync(sirovo, { maxOutputLength: Math.min(GRANICE.dioDatoteke, preostalo) }); }
    catch (g) { throw new Neuspjeh((g as { code?: string }).code === "ERR_BUFFER_TOO_LARGE" ? "prevelika-datoteka" : "ostecena-datoteka"); }
    if (x.length > preostalo) throw new Neuspjeh("prevelika-datoteka");
    preostalo -= x.length;
    return new TextDecoder(x[0] === 0xff || x[0] === 0xfe ? "utf-16" : "utf-8").decode(x);
  };
}

const ENTITET: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: "\"", apos: "'" };
const dekodiraj = (s: string) => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|\w{2,4});/gi, (c, e: string) => {
  if (e[0] !== "#") return ENTITET[e] ?? c;
  const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
});

interface Oznaka { ime: string; a: Record<string, string>; zatvara: boolean; prazna: boolean }
/** Prolaz kroz XML: oznake i tekst redom. DTD se odbija, entiteti se ne sire. */
function prolaz(xml: string, naOznaku: (o: Oznaka) => void, naTekst: (t: string) => void): void {
  let i = 0;
  while (i < xml.length) {
    const lt = xml.indexOf("<", i);
    if (lt < 0) return;
    if (lt > i) naTekst(xml.slice(i, lt));
    if (xml.startsWith("<!--", lt)) { i = xml.indexOf("-->", lt); if (i < 0) break; i += 3; continue; }
    if (xml.startsWith("<!", lt)) throw new Neuspjeh("ostecena-datoteka");
    let k = lt + 1, navod = "";
    for (; k < xml.length; k++) {
      const z = xml[k];
      if (navod) { if (z === navod) navod = ""; } else if (z === "\"" || z === "'") navod = z; else if (z === ">") break;
    }
    if (k >= xml.length) break;
    const s = xml.slice(lt + 1, k);
    i = k + 1;
    if (s[0] === "?") continue;
    const ime = /^\/?([^\s/]+)/.exec(s)?.[1] ?? "";
    const a: Record<string, string> = {};
    // Ime bez "=" prolazi se jednom, ne ponovno od svakog slova.
    for (const m of s.matchAll(/([\w:.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)) if (m[2] !== undefined || m[3] !== undefined) a[m[1]] = dekodiraj(m[2] ?? m[3]);
    naOznaku({ ime, a, zatvara: s[0] === "/", prazna: s.endsWith("/") });
  }
  if (i < xml.length) throw new Neuspjeh("ostecena-datoteka");
}

interface Izgled { nevidljiv?: boolean; bijel?: boolean; sitan?: boolean; uvlaka?: number; popis?: boolean; podloga?: boolean; sadrzaj?: boolean }
const UVLAKA_CITATA = 400; // dvadesetine tocke, oko 0,7 cm vise od uobicajene uvlake rada
// Prosirenja koja Word poznaje; za ostala prikazuje zamjenu (mc:Fallback).
const POZNATO = /^(?:w1[4-6]\w*|wp1[4-6]\w*|wp[cgis]|a1[4-6]|cx\d*|c1[4-6]|am3d|aink|oel|v|w|wp|a|pic)$/;
const ukljuceno = (a: Record<string, string>) => !["0", "false", "off", "none"].includes(a["w:val"] ?? "");

function svojstvo(o: Oznaka, z: Izgled): void {
  switch (o.ime) {
    case "w:vanish": z.nevidljiv = ukljuceno(o.a); break;
    case "w:color": z.bijel = /^f{6}$/i.test(o.a["w:val"] ?? ""); break;
    case "w:sz": z.sitan = Number(o.a["w:val"]) <= 4; break;
    case "w:ind": { const n = Number(o.a["w:left"] ?? o.a["w:start"]); if (Number.isFinite(n)) z.uvlaka = n; break; }
    case "w:numPr": z.popis = true; break;
    case "w:highlight": if (ukljuceno(o.a)) z.podloga = true; break;
    case "w:shd": if (!/^(auto|f{6})?$/i.test(o.a["w:fill"] ?? "")) z.podloga = true; break;
  }
}

function stilovi(xml: string | null): (id: string | undefined) => Izgled {
  const m = new Map<string, { z: Izgled; iz?: string }>();
  let s: { z: Izgled; iz?: string } | null = null;
  if (xml) prolaz(xml, (o) => {
    if (o.ime === "w:style") { s = o.zatvara ? null : { z: {} }; if (s) m.set(o.a["w:styleId"], s); }
    else if (!s || o.zatvara) return;
    else if (o.ime === "w:basedOn") s.iz = o.a["w:val"];
    else if (o.ime === "w:name") { if (/^(toc|table of figures)\b/i.test(o.a["w:val"] ?? "")) s.z.sadrzaj = true; }
    else svojstvo(o, s.z);
  }, () => {});
  return (id) => {
    const lanac: Izgled[] = [];
    for (let d = 0, x = id; x && d < 12; d++) { const n = m.get(x); if (!n) break; lanac.unshift(n.z); x = n.iz; }
    return Object.assign({}, ...lanac);
  };
}

const PRESKOCI = new Set(["w:del", "w:moveFrom", "w:instrText", "w:rPrChange", "w:pPrChange", "w:sdtPr"]);

export function procitajDocx(b: Uint8Array): Citanje {
  try {
    const dio = otvoriZip(b);
    const glavni = dio("word/document.xml");
    if (glavni === null) return { ok: false, razlog: "nepoznat-format" };
    const stil = stilovi(dio("word/styles.xml"));
    const s = new Slagac();
    let nevidljivih = 0;
    const uvlake: [Raspon, number][] = [], tezine = new Map<number, number>();
    let brojBiljeske = 0;
    const redBiljeski: string[] = [];

    const citaj = (xml: string, biljeske: string | null) => {
      let odlomak = -1, preskok = 0, uTekstu = false, id: string | null = null, uSvojstvimaRada = false;
      // Okvir s tekstom je odlomak unutar odlomka, pa svaki ima svoje stanje.
      const stog: { t: string; z: Izgled; br: number; run: Izgled; celija: boolean }[] = [];
      let celija = false;
      const izbor: boolean[] = [], preskocena: boolean[] = [];
      prolaz(xml, (o) => {
        if (o.ime === "mc:AlternateContent") { if (o.zatvara) izbor.pop(); else if (!o.prazna) izbor.push(false); return; }
        if (o.ime === "mc:Choice" || o.ime === "mc:Fallback") {
          if (o.prazna) return;
          if (o.zatvara) { if (preskocena.pop()) preskok--; return; }
          const uzmi = !izbor.at(-1) && (o.ime === "mc:Fallback" || (o.a.Requires ?? "").split(/\s+/).every((x) => POZNATO.test(x)));
          if (uzmi) izbor[izbor.length - 1] = true; else preskok++;
          preskocena.push(!uzmi);
          return;
        }
        if (PRESKOCI.has(o.ime)) { if (!o.prazna) preskok += o.zatvara ? -1 : 1; return; }
        if (preskok > 0) return;
        const p = stog[stog.length - 1];
        if (biljeske && o.ime === biljeske) { id = o.zatvara || o.a["w:type"] ? null : o.a["w:id"]; return; }
        if (o.ime === "w:tc") { if (!o.zatvara) celija = false; return; }
        if (o.ime === "w:p") {
          if (!o.zatvara) { odlomak++; if (!o.prazna) stog.push({ t: "", z: {}, br: odlomak, run: {}, celija }); return; }
          stog.pop();
          if (!p || p.z.sadrzaj || p.t.trim() === "" || (biljeske && id === null)) return;
          if (s.kraj + p.t.length > GRANICE.znakova) throw new Neuspjeh("prevelika-datoteka");
          const t = p.t.trimEnd();
          const r = s.dio(t, biljeske ? { vrsta: "biljeska", biljeska: id!, odlomak: p.br } : { vrsta: "odlomak", odlomak: p.br });
          if (biljeske) s.biljeska(t, r);
          else if (!p.z.popis) { const u = p.z.uvlaka ?? 0; uvlake.push([r, u]); tezine.set(u, (tezine.get(u) ?? 0) + t.length); }
          s.tekst("\n\n");
          return;
        }
        if (!p) { if (o.ime === "w:shd" && !/^(auto|f{6})?$/i.test(o.a["w:fill"] ?? "")) celija = true; return; }
        if (o.ime === "w:r") { p.run = {}; return; }
        if (o.ime === "w:rPr") { uSvojstvimaRada = !o.zatvara && !o.prazna; return; }
        if (o.zatvara) { if (o.ime === "w:t") uTekstu = false; return; }
        switch (o.ime) {
          case "w:pStyle": p.z = { ...stil(o.a["w:val"]), ...p.z }; break;
          case "w:rStyle": p.run = { ...stil(o.a["w:val"]), ...p.run }; break;
          case "w:t": uTekstu = !o.prazna; break;
          case "w:tab": p.t += p.t && !/\s$/.test(p.t) ? " " : ""; break;
          case "w:br": case "w:cr": p.t += "\n"; break;
          case "w:noBreakHyphen": p.t += "-"; break;
          case "w:footnoteReference": case "w:endnoteReference":
            redBiljeski.push(o.a["w:id"]); p.t += gornjiBroj(String(++brojBiljeske)); break;
          default: svojstvo(o, uSvojstvimaRada ? p.run : p.z);
        }
      }, (t) => {
        const p = stog[stog.length - 1];
        if (!uTekstu || preskok > 0 || !p) return;
        const z = { ...p.z, ...p.run };
        const d = dekodiraj(t);
        if (z.nevidljiv || z.sitan || (z.bijel && !z.podloga && !p.celija)) nevidljivih += d.replace(/\s/g, "").length;
        else p.t += d;
      });
    };
    citaj(glavni, null);
    s.tijeloDo = s.kraj;
    const uobicajena = [...tezine].reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0])[0];
    for (const [r, u] of uvlake) if (u >= uobicajena + UVLAKA_CITATA) s.blokCitati.push(r);
    for (const v of ["footnote", "endnote"]) {
      const x = dio(`word/${v}s.xml`);
      if (x) citaj(x, `w:${v}`);
    }
    const tekst = s.gotovo();
    if (tekst.trim() === "") return { ok: false, razlog: "bez-teksta" };
    return { ok: true, rad: {
      format: "docx", tekst, dijelovi: s.dijelovi, tijeloDo: s.tijeloDo, blokCitati: s.blokCitati,
      biljeskeSIzvorom: s.biljeskeSIzvorom, neprocitaneStranice: [],
      zapazanja: nevidljivih > 0 ? [{ vrsta: "tekst-bez-prikaza", broj: nevidljivih, mjesta: [] }] : [],
    } };
  } catch (g) {
    if (g instanceof Neuspjeh) return { ok: false, razlog: g.razlog };
    if (g instanceof RangeError) return { ok: false, razlog: "ostecena-datoteka" };
    throw g;
  }
}
