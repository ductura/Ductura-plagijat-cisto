// Citanje PDF-a: retci s mjestom na stranici, biljeske na dnu, uvuceni citati.
// Stranica bez teksta nije prazna nego neprocitana, osim ako na njoj nema nicega.
import { inflateSync } from "node:zlib";
import { getResolvedPDFJS, registerImageDecoders } from "unpdf";
import { prepoznaj, type StranicaPdfa } from "./slika-stranice.ts";
import { gornjiBroj, GRANICE, izStarogZapisa, jeStariZapis, Slagac, type Citanje } from "./rad.ts";

interface Redak { t: string; x: number; y: number; sirina: number; visina: number; stranica: number }
interface Stavka { str: string; transform: number[]; width: number; hasEOL: boolean }

/** Obican razmak redaka: medju manjima, jer kratki odlomci imaju samo veci razmak. */
const obicanRazmak = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 10)] ?? 0;
function najcesca(tezine: Map<number, number>): number {
  let n = 0, m = 0;
  for (const [k, v] of tezine) if (v > m) { m = v; n = k; }
  return n;
}
const NECITLJIVO = /[\ue000-\uf8ff\ufffd]|(?![\t\n\r])\p{Cc}/gu;

function retci(stavke: Stavka[], stranica: number): Redak[] {
  const out: Redak[] = [];
  let r: Redak | null = null, desno = 0;
  const zatvori = () => { if (r && r.t.trim()) { r.t = r.t.trimEnd(); out.push(r); } r = null; };
  for (const s of stavke) {
    const [, , c, d, x, y] = s.transform, visina = Math.hypot(c, d);
    if (s.str) {
      const oznaka: boolean = r !== null && /^\d{1,3}$/.test(s.str.trim()) && visina < 0.8 * r.visina && y > r.y && y < r.y + r.visina;
      if (r && !oznaka && s.str.trim() && Math.abs(y - r.y) > 0.5 * Math.max(visina, r.visina)) zatvori();
      if (!r) { if (s.str.trim()) r = { t: s.str, x, y, sirina: s.width, visina, stranica }; }
      else {
        if (!oznaka && s.str.trim() && x - desno > 0.2 * r.visina && !/\s$/.test(r.t) && !/^\s/.test(s.str)) r.t += " ";
        r.t += oznaka ? gornjiBroj(s.str.trim()) : s.str;
        if (!oznaka && visina > r.visina) { r.visina = visina; r.y = y; }
        r.sirina = Math.max(r.sirina, x + s.width - r.x);
      }
      desno = x + s.width;
    }
    if (s.hasEOL) zatvori();
  }
  zatvori();
  return out;
}

/**
 * Zaglavlje, podnozje i broj stranice: isti redak na istom mjestu uz rub mnogih
 * stranica. Rub se odredjuje po polozaju, jer ga datoteka smije zapisati bilo gdje.
 */
function bezZaglavlja(stranice: Redak[][]): Redak[][] {
  const kljuc = (r: Redak) => r.t.replace(/\d+/g, "#").trim() + "|" + Math.round(r.y / 4);
  const poVisini = stranice.map((s) => [...s].sort((p, q) => q.y - p.y));
  const broj = new Map<string, number>();
  for (const s of poVisini) {
    for (const k of new Set([...s.slice(0, 3), ...s.slice(-3)].map(kljuc))) broj.set(k, (broj.get(k) ?? 0) + 1);
  }
  // Lijeve i desne stranice cesto imaju razlicito zaglavlje, pa je dovoljna trecina.
  const prag = Math.max(3, stranice.length * 0.3);
  const visak = (r: Redak) => /^[-– ]*\d{1,4}[-– ]*$/.test(r.t) || (broj.get(kljuc(r)) ?? 0) >= prag;
  return stranice.map((s, i) => {
    const p = poVisini[i];
    let a = 0, b = p.length;
    while (a < b && visak(p[a])) a++;
    while (b > a && visak(p[b - 1])) b--;
    const ostaje = new Set(p.slice(a, b));
    return s.filter((r) => ostaje.has(r));
  });
}

/** Najveca slika na skeniranoj stranici, u tockama: A3 na 600 tocaka po incu. */
const NAJVECA_SLIKA = 70_000_000;
type Lista = { fnArray: number[]; argsArray: unknown[][] };
function pregled(l: Lista, OPS: Record<string, number>): { slika: boolean; bezPrikaza: number; znakova: number } {
  let nacin = 0, boja = "", slika = false, bezPrikaza = 0, znakova = 0, crta = 0;
  const stog: [number, string][] = [];
  l.fnArray.forEach((f, i) => {
    const a = l.argsArray[i];
    if (f === OPS.save) stog.push([nacin, boja]);
    else if (f === OPS.restore) [nacin, boja] = stog.pop() ?? [0, ""];
    else if (f === OPS.setTextRenderingMode) nacin = Number(a[0]);
    else if (f === OPS.setFillRGBColor) boja = String(a[0]).toLowerCase();
    else if (f === OPS.setFillColorN || f === OPS.setFillTransparent) boja = "";
    // maxImageSize izostavlja crtanje slike, pa iza njezina smjestaja (cm) ne slijedi nista.
    else if (f === OPS.transform && [undefined, OPS.restore].includes(l.fnArray[i + 1])) slika = true;
    else if (f === OPS.constructPath) crta++;
    else if (f === OPS.showText && Array.isArray(a[0])) {
      const n = a[0].filter((g) => typeof (g as { unicode?: string })?.unicode === "string" && (g as { unicode: string }).unicode.trim()).length;
      znakova += n;
      if (nacin === 3 || boja === "#ffffff") bezPrikaza += n;
    }
  });
  // Mnogo crteza bez ijednog znaka: slova pretvorena u obrise.
  return { slika: slika || (znakova === 0 && crta > 20), bezPrikaza, znakova };
}

/** Raspakirava li se koji dio, ili svi zajedno, preko granice. Slike se ne citaju, pa se ne broje. */
function previseRaspakirano(b: Uint8Array): boolean {
  const x = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
  let ukupno = 0;
  for (let i = x.indexOf("stream"); i >= 0; i = x.indexOf("stream", i + 6)) {
    if (x.toString("latin1", i - 3, i) === "end") continue;
    const opis = x.toString("latin1", Math.max(0, i - 400), i);
    if (/\/Subtype\s*\/Image\b/.test(opis.slice(opis.lastIndexOf(" obj") + 1))) continue;
    const od = i + 6 + (x[i + 6] === 13 ? 2 : 1), kraj = x.indexOf("endstream", od);
    try { ukupno += inflateSync(x.subarray(od, kraj < 0 ? undefined : kraj), { maxOutputLength: GRANICE.dioPdfa }).length; }
    catch (g) { if ((g as { code?: string }).code === "ERR_BUFFER_TOO_LARGE") return true; }
    if (ukupno > GRANICE.pdfUkupno) return true;
    if (kraj > 0) i = kraj;
  }
  return false;
}

/** `slika`: najvise skeniranih stranica koje se citaju prepoznavanjem; ostale su neprocitane. */
export async function procitajPdf(b: Uint8Array, slika = 0): Promise<Citanje> {
  if (previseRaspakirano(b)) return { ok: false, razlog: "preslozena-datoteka" };
  const { getDocument, PasswordException, OPS } = await getResolvedPDFJS();
  const otvori = (maxImageSize: number) => getDocument({
    data: Uint8Array.from(b), useSystemFonts: false, disableFontFace: true, useWasm: false,
    useWorkerFetch: false, maxImageSize, verbosity: 0,
  });
  const zadatak = otvori(1);
  let saSlikama: ReturnType<typeof otvori> | undefined;
  try {
    const dok = await zadatak.promise;
    if (dok.numPages > GRANICE.stranica) return { ok: false, razlog: "prevelika-datoteka" };
    let stranice: Redak[][] = [];
    const neprocitane: number[] = [], prepoznate: number[] = [];
    let bezPrikaza = 0, znakova = 0, skripta = await dok.getJSActions() !== null;
    for (let n = 1; n <= dok.numPages; n++) {
      const str = await dok.getPage(n);
      const { items } = await str.getTextContent();
      const r = retci(items.filter((i): i is typeof i & Stavka => "str" in i), n);
      const p = pregled(await str.getOperatorList() as Lista, OPS as unknown as Record<string, number>);
      skripta ||= await str.getJSActions() !== null;
      str.cleanup();
      const t = r.map((x) => x.t).join("");
      if ((znakova += t.length) > GRANICE.znakova) return { ok: false, razlog: "prevelika-datoteka" };
      const slova = (t.match(/\p{L}/gu) ?? []).length;
      const lose = (t.match(NECITLJIVO) ?? []).length * 10 > t.length;
      if (lose || (slova < 20 && p.slika) || (t === "" && p.znakova > 0)) {
        const i = p.slika && slika-- > 0 ? await (async () => {
          registerImageDecoders(); // crno-bijeli skenovi: CCITT i JBIG2
          const s = await (await (saSlikama ??= otvori(NAJVECA_SLIKA)).promise).getPage(n), k = await prepoznaj(s as unknown as StranicaPdfa, await s.getOperatorList() as Lista, OPS as unknown as Record<string, number>);
          s.cleanup();
          return k;
        })().catch(() => null) : null;
        if (i) prepoznate.push(n); else neprocitane.push(n);
        stranice.push((i ?? []).map((r) => ({ ...r, stranica: n })));
        continue;
      }
      // Skenirana stranica s prepoznatim tekstom ima sav tekst bez prikaza, sto je uredno.
      if (!(p.slika && p.bezPrikaza === p.znakova)) bezPrikaza += p.bezPrikaza;
      stranice.push(r);
    }
    stranice = bezZaglavlja(stranice);
    const svi = stranice.flat();
    if (svi.length === 0) return { ok: false, razlog: "bez-teksta" };
    if (jeStariZapis(svi.map((r) => r.t).join("\n"))) for (const r of svi) r.t = izStarogZapisa(r.t);

    const zbroji = (f: (r: Redak) => number) => {
      const m = new Map<number, number>();
      for (const r of svi) m.set(f(r), (m.get(f(r)) ?? 0) + r.t.length);
      return najcesca(m);
    };
    const visina = zbroji((r) => Math.round(r.visina * 2) / 2);
    const lijevo = zbroji((r) => Math.round(r.x));
    const razmaci = stranice.flatMap((s) => s.slice(1).map((r, i) => s[i].y - r.y)).filter((d) => d > 0.5 * visina && d < 4 * visina);
    const razmak = obicanRazmak(razmaci) || visina * 1.2;

    const uvucen = (r: Redak) => r.x > lijevo + 12;
    const s = new Slagac();
    const biljeske: Redak[][] = [];
    const mjesto = (r: Redak) => ({ vrsta: "stranica" as const, stranica: r.stranica, x: r.x, y: r.y, sirina: r.sirina, visina: r.visina });
    let prije: Redak | null = null, odlomak: Redak[] = [], odlomakOd = 0;
    const zatvori = () => {
      if (odlomak.length > 0 && odlomak.every(uvucen)) s.blokCitati.push([odlomakOd, s.kraj]);
      odlomak = [];
    };
    for (const str of stranice) {
      // Biljeske: sitniji retci na dnu, a prvi pocinje brojem.
      let k = str.length;
      while (k > 0 && str[k - 1].visina < 0.93 * visina) k--;
      while (k < str.length && !/^[\d⁰¹²³⁴-⁹]{1,3}[.)]?\s*\D/.test(str[k].t)) k++;
      for (const r of str.slice(k)) {
        if (/^[\d⁰¹²³⁴-⁹]{1,3}[.)]?\s*[^\d\s]/.test(r.t) || biljeske.length === 0) biljeske.push([r]);
        else biljeske[biljeske.length - 1].push(r);
      }
      for (const r of str.slice(0, k)) {
        if (prije) {
          const novi = prije.stranica === r.stranica
            ? prije.y - r.y > 1.25 * razmak || prije.y < r.y || Math.abs(prije.visina - r.visina) > 1 || uvucen(r) !== uvucen(prije) && (uvucen(r) || odlomak.length > 1)
            : /[.!?:]["”“«)]?$/.test(prije.t) && uvucen(r);
          if (novi) zatvori();
          s.tekst(novi ? "\n\n" : "\n");
        }
        if (odlomak.length === 0) odlomakOd = s.kraj;
        odlomak.push(r);
        s.dio(r.t, mjesto(r));
        prije = r;
      }
    }
    zatvori();
    s.tijeloDo = s.kraj;
    for (const g of biljeske) {
      s.tekst("\n\n");
      const od = s.kraj;
      g.forEach((r, i) => { if (i) s.tekst("\n"); s.dio(r.t, mjesto(r)); });
      s.biljeska(g.map((r) => r.t).join(" "), [od, s.kraj]);
    }
    return { ok: true, rad: {
      format: "pdf", tekst: s.gotovo(), dijelovi: s.dijelovi, tijeloDo: s.tijeloDo, blokCitati: s.blokCitati,
      biljeskeSIzvorom: s.biljeskeSIzvorom, stranica: dok.numPages, ...(skripta && { skripta }), neprocitaneStranice: neprocitane, ...(prepoznate.length > 0 && { prepoznateStranice: prepoznate }),
      zapazanja: bezPrikaza > 0 ? [{ vrsta: "tekst-bez-prikaza", broj: bezPrikaza, mjesta: [] }] : [],
    } };
  } catch (g) {
    return { ok: false, razlog: g instanceof PasswordException ? "zasticena-datoteka" : "ostecena-datoteka" };
  } finally {
    await zadatak.destroy(); await saSlikama?.destroy();
  }
}
