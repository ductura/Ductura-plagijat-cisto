// Prepoznavanje teksta sa skenirane stranice. Radi u istom zasebnom procesu kao citanje PDF-a, bez mreze:
// slika nikad ne izlazi iz njega. Vraca retke s mjestom na stranici, pa se i sken moze oznaciti u izvorniku.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";

export interface RedakSlike { t: string; x: number; y: number; sirina: number; visina: number }
type Lista = { fnArray: number[]; argsArray: unknown[][] };
interface Slika { width: number; height: number; kind?: number; data?: Uint8Array | Uint8ClampedArray }
export interface StranicaPdfa {
  getViewport(o: { scale: number }): { width: number; height: number; transform: number[] };
  objs: { get(id: string, f: (x: unknown) => void): unknown }; commonObjs: { get(id: string, f: (x: unknown) => void): unknown };
}
const TOCAKA_PO_INCU = 250, NAJVISE_TOCAKA = 30_000_000, OBJEKT_MS = 20_000;
/** Ispod ove prosjecne sigurnosti tekst je nagadjanje, pa stranica ostaje neprocitana. */
const NAJMANJA_SIGURNOST = 70, NAJMANJE_SLOVA = 20;

const puta = (m: number[], n: number[]) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const obrnuta = ([a, b, c, d, e, f]: number[]) => { const q = a * d - b * c; return [d / q, -b / q, -c / q, a / q, (c * f - d * e) / q, (b * e - a * f) / q]; };

/** Svjetlina jedne tocke slike, 0 do 255. Maska je crna gdje se boja nanosi. */
function citacTocaka(s: Slika): (x: number, y: number) => number {
  const { width: w, height: h, data } = s, d = data!, redak = (w + 7) >> 3;
  if (d.length >= w * h * 4) return (x, y) => { const i = (y * w + x) * 4; return d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; };
  if (d.length >= w * h * 3) return (x, y) => { const i = (y * w + x) * 3; return d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; };
  if (d.length >= w * h) return (x, y) => d[y * w + x];
  return (x, y) => ((d[y * redak + (x >> 3)] >> (7 - (x & 7))) & 1) ? 255 : 0;
}

/** Stranica kao siva slika: sve slike s nje na svojim mjestima, jer sken zna biti razrezan u trake i slojeve. */
export async function sivaStranica(str: StranicaPdfa, l: Lista, OPS: Record<string, number>): Promise<{ sirina: number; visina: number; tocke: Uint8Array; uPdf: number[] } | null> {
  const v = str.getViewport({ scale: TOCAKA_PO_INCU / 72 }), W = Math.ceil(v.width), H = Math.ceil(v.height);
  if (!(W > 0 && H > 0) || W * H > NAJVISE_TOCAKA) return null;
  const tocke = new Uint8Array(W * H).fill(255), stog: number[][] = [];
  let m = v.transform, ima = false;
  const objekt = (id: string) => new Promise<Slika | null>((r) => {
    const rok = setTimeout(() => r(null), OBJEKT_MS);
    (id.startsWith("g_") ? str.commonObjs : str.objs).get(id, (x) => { clearTimeout(rok); r(x as Slika | null); });
  });
  for (let i = 0; i < l.fnArray.length; i++) {
    const f = l.fnArray[i], a = l.argsArray[i];
    if (f === OPS.save) stog.push(m);
    else if (f === OPS.restore) m = stog.pop() ?? m;
    else if (f === OPS.transform) m = puta(m, a as number[]);
    else if (f === OPS.paintFormXObjectBegin) { stog.push(m); if (Array.isArray(a[0])) m = puta(m, a[0] as number[]); }
    else if (f === OPS.paintFormXObjectEnd) m = stog.pop() ?? m;
    else if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject || f === OPS.paintImageMaskXObject) {
      const maska = f === OPS.paintImageMaskXObject, x = a[0] as string | Slika & { data?: unknown };
      const s = typeof x === "string" ? await objekt(x) : typeof x.data === "string" ? await objekt(x.data).then((o) => o && { ...x, data: (o as Slika).data ?? o as unknown as Uint8Array }) : x;
      if (!s?.data?.length || !(s.width > 0 && s.height > 0)) continue;
      // Slika zauzima jedinicni kvadrat, a prvi redak joj je gore.
      const naSliku = obrnuta(puta(m, [1 / s.width, 0, 0, -1 / s.height, 0, 1])), kutovi = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([p, q]) => [m[0] * p + m[2] * q + m[4], m[1] * p + m[3] * q + m[5]]);
      if (!naSliku.every(Number.isFinite)) continue;
      const od = (k: number, n: number) => Math.max(0, Math.min(n, Math.floor(Math.min(...kutovi.map((c) => c[k]))))), kraj = (k: number, n: number) => Math.max(0, Math.min(n, Math.ceil(Math.max(...kutovi.map((c) => c[k])))));
      const tocka = citacTocaka(s), uzoraka = Math.min(3, Math.max(1, Math.round(Math.hypot(naSliku[0], naSliku[1]))));
      for (let y = od(1, H); y < kraj(1, H); y++) for (let x = od(0, W); x < kraj(0, W); x++) {
        let z = 0, n = 0;
        for (let p = 0; p < uzoraka; p++) for (let q = 0; q < uzoraka; q++) {
          const X = x + (p + 0.5) / uzoraka, Y = y + (q + 0.5) / uzoraka, sx = Math.floor(naSliku[0] * X + naSliku[2] * Y + naSliku[4]), sy = Math.floor(naSliku[1] * X + naSliku[3] * Y + naSliku[5]);
          if (sx >= 0 && sy >= 0 && sx < s.width && sy < s.height) { z += tocka(sx, sy); n++; }
        }
        if (n) tocke[y * W + x] = maska ? Math.min(tocke[y * W + x], z / n) : z / n;
      }
      ima = true;
    }
  }
  return ima ? { sirina: W, visina: H, tocke, uPdf: obrnuta(v.transform) } : null;
}

type Pogon = { SetImageFile(exif: number, kut: number, povecaj: boolean): number; Recognize(x: null): number; GetHOCRText(n: number): string; Clear(): void };
let pogon: Promise<{ api: Pogon; upisi(b: Uint8Array): void } | null> | undefined;
const trazi = createRequire(import.meta.url);
/** Prepoznavanje je dodatni paket; bez njega skenirana stranica ostaje neprocitana, kao i prije. */
export const imaPrepoznavanje = (): boolean => { try { trazi.resolve("tesseract.js-core/tesseract-core-simd-lstm.js"); return existsSync(jezik()); } catch { return false; } };
const jezik = () => trazi.resolve("@tesseract.js-data/hrv/package.json").replace(/package\.json$/, "4.0.0_best_int/hrv.traineddata.gz");
const ucitaj = () => pogon ??= (async () => {
  if (!imaPrepoznavanje()) return null;
  const M = await trazi("tesseract.js-core/tesseract-core-simd-lstm.js")({ print() {}, printErr() {} });
  M.FS.writeFile("hrv.traineddata", gunzipSync(readFileSync(jezik())));
  const api = new M.TessBaseAPI();
  return api.Init(null, "hrv", 1) === 0 ? { api, upisi: (b: Uint8Array) => M.FS.writeFile("/input", b) } : null;
})();

const ZNAKOVI: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
/** Retci prepoznatog teksta u tockama PDF-a; null kad se tekst ne moze pouzdano procitati. */
export async function prepoznaj(str: StranicaPdfa, l: Lista, OPS: Record<string, number>): Promise<RedakSlike[] | null> {
  const p = await ucitaj(), s = p && await sivaStranica(str, l, OPS);
  if (!p || !s) return null;
  p.upisi(Buffer.concat([Buffer.from(`P5\n${s.sirina} ${s.visina}\n255\n`), s.tocke]));
  if (p.api.SetImageFile(1, 0, false) !== 0 || p.api.Recognize(null) !== 0) return null;
  const hocr = p.api.GetHOCRText(0);
  p.api.Clear();
  const na = ([a, b, c, d, e, f]: number[], x: number, y: number) => [a * x + c * y + e, b * x + d * y + f], merilo = 72 / TOCAKA_PO_INCU;
  const retci: (RedakSlike & { sigurnost: number })[] = [];
  for (const dio of hocr.split(/<span class='ocr_(?:line|textfloat|header|caption)'/).slice(1)) {
    const o = /bbox (\d+) (\d+) (\d+) (\d+)/.exec(dio), velicina = Number(/x_size ([\d.]+)/.exec(dio)?.[1]);
    const rijeci = [...dio.matchAll(/class='ocrx_word'[^>]*x_wconf (\d+)[^>]*>(.*?)<\/span>/gs)].map((r) => ({ c: Number(r[1]), t: r[2].replace(/<[^>]+>/g, "").replace(/&(?:amp|lt|gt|quot|#39);/g, (z) => ZNAKOVI[z]).replace(/^,,/, "„").trim() })).filter((r) => r.t);
    if (!o || !rijeci.length || !(velicina > 0)) continue;
    const [x, y] = na(s.uPdf, Number(o[1]), Number(o[4])), slova = rijeci.reduce((n, r) => n + r.t.length, 0);
    retci.push({ t: rijeci.map((r) => r.t).join(" "), x, y, sirina: (Number(o[3]) - Number(o[1])) * merilo, visina: velicina * merilo * 0.75, sigurnost: rijeci.reduce((n, r) => n + r.c * r.t.length, 0) / slova });
  }
  const dobri = retci.filter((r) => r.sigurnost >= 50), slova = dobri.reduce((n, r) => n + (r.t.match(/\p{L}/gu)?.length ?? 0), 0);
  const duljina = dobri.reduce((n, r) => n + r.t.length, 0), sigurnost = dobri.reduce((n, r) => n + r.sigurnost * r.t.length, 0) / duljina;
  if (slova < NAJMANJE_SLOVA || !(sigurnost >= NAJMANJA_SIGURNOST)) return null;
  // Izmjerena visina retka malo skace; retci iste velicine slova moraju ostati isti.
  const obicna = dobri.map((r) => r.visina).sort((a, b) => a - b)[dobri.length >> 1];
  return dobri.map(({ sigurnost: _, ...r }) => ({ ...r, visina: Math.abs(r.visina - obicna) < 0.12 * obicna ? obicna : r.visina }));
}
