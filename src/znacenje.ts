// Moguca slicnost po znacenju (parafraza i prijevod). Uvedeno odlukom vlasnika
// 24. 12. 2026. Stoji odvojeno od podudaranja rijeci i nikad ne ulazi u postotak.
import { imaNavod, popisLiterature, type Raspon } from "./navodi.ts";
import { PREDLOZAK_FRAZE } from "./predlozak.ts";
import { pripremiTekst } from "./tekst.ts";

export type Vektor = readonly number[];
export interface RecenicaTeksta { raspon: Raspon; tekst: string }

/** Lokalni model; tekst ne napusta posluzitelj. */
export interface ModelZnacenja {
  /** Naziv i verzija. Vektori razlicitih modela nisu usporedivi. */
  readonly oznaka: string;
  /** Najmanja blizina za prikaz, izmjerena za ovaj model. */
  readonly prag: number;
  vektori(recenice: readonly string[]): Promise<Vektor[]>;
  /** Brza, manje tocna inacica istog modela. Samo bira parove; o svakoj oznaci odlucuje `vektori`. */
  sito?(recenice: readonly string[]): Promise<Vektor[]>;
}

/** Ista recenica racuna se jednom: rad se usporedjuje, a zatim i upisuje u zbirku. */
export function zapamti(model: ModelZnacenja): ModelZnacenja {
  const uz = (racunaj: (t: readonly string[]) => Promise<Vektor[]>) => {
    const pamti = new Map<string, Vektor>();
    return async (t: readonly string[]): Promise<Vektor[]> => {
      const nove = [...new Set(t.filter((x) => !pamti.has(x)))];
      if (nove.length > 0) (await racunaj(nove)).forEach((v, i) => pamti.set(nove[i], v));
      return t.map((x) => pamti.get(x)!);
    };
  };
  return { oznaka: model.oznaka, prag: model.prag, vektori: uz((t) => model.vektori(t)), ...(model.sito && { sito: uz((t) => model.sito!(t)) }) };
}

export interface MogucaSlicnost {
  izvorId: string;
  /** Mjesto u radu i u izvoru: UTF-16, kraj iskljucen. Blizina se ne vraca jer nije postotak. */
  pocetak: number;
  kraj: number;
  uIzvoru: { pocetak: number; kraj: number };
  /** Uz recenicu stoji navod izvora. Ne provjerava se upucuje li na bas taj izvor. */
  navod: boolean;
}

/** Rijeci malim pocetnim slovom. Naslovi, zaglavlja i navodi izvora ih nemaju dovoljno. */
export const NAJMANJE_RIJECI_RECENICE = 5;
/** Bez zavrsnog znaka to je vjerojatno naslov, pa treba biti dulje. */
const NAJMANJE_BEZ_ZNAKA = 8;
// "I. Horvat, Naslov djela": stavka popisa ili biljeska, ne recenica.
const NAVOD_DJELA = /^(?:[^\p{L}]*)(?:\p{Lu}\p{Ll}?\.[- ]?)+ ?\p{Lu}[\p{L}-]+(?: \p{Lu}[\p{L}-]+)?,/u;
/** Granica posla: iznad nje provjera po znacenju javlja da nije provedena. */
export const NAJVISE_RECENICA = 8000;

/** Naslov djela iz popisa literature: iza "Horvat, I. (2020)." ili uz poveznicu. */
const izPopisa = (tekst: string, a: number, t: string): boolean =>
  /https?:\/\/|\bdoi\b/i.test(t) || /\((?:1[5-9]|20)\d{2}[a-z]?(?:,[^()]{1,30})?\)\.\s*$/.test(tekst.slice(Math.max(0, a - 50), a));

const KRATICA = /(?:\b(?:prof|dr|sc|mr|doc|npr|tj|tzv|itd|sl|str|br|čl|st|sv|god|usp|ur|al)|\b\p{Lu})\.$/iu;

/** Recenice s mjestom u tekstu. Prekratka (ispod 4 rijeci) ide uz prethodnu. */
export function recenice(tekst: string): Raspon[] {
  const out: [number, number][] = [];
  let od = 0;
  const zatvori = (do_: number) => {
    const t = tekst.slice(od, do_);
    const a = od + (t.length - t.trimStart().length), b = od + t.trimEnd().length;
    od = do_;
    if (b <= a) return;
    if (out.length > 0 && tekst.slice(a, b).split(/\s+/).length < 4 && !tekst.slice(out[out.length - 1][1], a).includes("\n")) {
      out[out.length - 1][1] = b;
    } else out.push([a, b]);
  };
  for (const m of tekst.matchAll(/[.!?…]+[”“"»«)]*\s+(?=[\p{Lu}\d„“"»(])|\n\s*\n/gu)) {
    const do_ = m.index + m[0].length;
    const ispred = tekst.slice(Math.max(od, m.index - 12), m.index + 1);
    // Velika slova ispred tocke su inicijal samo ako je slovo jedno: "I. Horvat".
    if (m[0].startsWith(".") && KRATICA.test(ispred) && !/\p{L}{2,}\p{Lu}\.$/u.test(ispred)) {
      const slovo = /(?:^|\P{L})(\p{L}+)\.$/u.exec(ispred)?.[1] ?? "";
      if (slovo.length > 1 || /\p{Lu}/u.test(slovo)) continue;
    }
    if (m[0].startsWith(".") && /\d\.$/.test(ispred) && /^\d/.test(tekst.slice(do_))) continue; // "12. 5. 2020."
    zatvori(do_);
  }
  zatvori(tekst.length);
  return out;
}

/**
 * Recenice koje se usporedjuju po znacenju, ocistene kao i za podudaranje rijeci.
 * Bez popisa literature, izuzetih dijelova i onoga sto je vec naslo podudaranje.
 */
export function receniceZaUsporedbu(
  tekst: string, o: { tijeloDo?: number; izuzmi?: readonly Raspon[]; pokriveno?: readonly Raspon[] } = {},
): RecenicaTeksta[] {
  const literatura = popisLiterature(tekst.slice(0, o.tijeloDo));
  const van = [...literatura, ...(o.izuzmi ?? []), ...(o.pokriveno ?? [])].sort((x, y) => x[0] - y[0]);
  const { rijeci } = pripremiTekst(tekst);
  const out: RecenicaTeksta[] = [];
  let i = 0;
  for (const [a, b] of recenice(tekst)) {
    let ocisteno = "", kraj = a, n = 0;
    while (i < rijeci.length && rijeci[i].pocetak < a) i++;
    for (; i < rijeci.length && rijeci[i].pocetak < b; i++) {
      const r = rijeci[i], izvorno = tekst.slice(r.pocetak, r.kraj);
      ocisteno += tekst.slice(kraj, r.pocetak) + (izvorno.toLowerCase() === r.rijec ? izvorno : /^\p{Lu}/u.test(izvorno) ? r.rijec[0].toUpperCase() + r.rijec.slice(1) : r.rijec);
      kraj = r.kraj;
      if (/^\p{Ll}/u.test(izvorno)) n++;
    }
    const t = tekst.slice(a, b);
    if (n < (/[.!?…;:][”“"»«()[\]\s\d⁰¹²³⁴-⁹]*$/u.test(t) ? NAJMANJE_RIJECI_RECENICE : NAJMANJE_BEZ_ZNAKA) || NAVOD_DJELA.test(t) || izPopisa(tekst, a, t)) continue;
    let pokriveno = 0, do_ = a;
    for (const [x, y] of van) {
      const p = Math.max(x, do_), q = Math.min(y, b);
      if (q > p) { pokriveno += q - p; do_ = q; }
    }
    if (pokriveno * 2 < b - a) out.push({ raspon: [a, b], tekst: (ocisteno + tekst.slice(kraj, b)).replace(/\s+/g, " ") });
  }
  return out;
}

/** Recenice kakve ima gotovo svaki rad. Medju kolegama bi inace redovito bile "slicne po znacenju". */
const USTALJENE = [
  ...PREDLOZAK_FRAZE,
  "Cilj ovog rada je prikazati odabranu temu.", "Rad se sastoji od nekoliko poglavlja.", "Rezultati se ne mogu poopćiti na cijelu populaciju.",
  "Potrebna su daljnja istraživanja.", "Potrebna su daljnja istraživanja na većem uzorku.",
];
const vektoriUstaljenih = new Map<string, Promise<Vektor[]>>();

/** Recenice i njihovi vektori, bez onih koje samo ponavljaju ustaljenu recenicu. */
export async function vektoriRecenica(model: ModelZnacenja, r: readonly RecenicaTeksta[]): Promise<{ raspon: Raspon; vektor: Vektor }[]> {
  if (r.length === 0) return [];
  const v = await model.vektori(r.map((x) => x.tekst));
  let u = vektoriUstaljenih.get(model.oznaka);
  if (!u) {
    vektoriUstaljenih.set(model.oznaka, u = model.vektori(USTALJENE));
    u.catch(() => vektoriUstaljenih.delete(model.oznaka)); // Kvar se ne pamti.
  }
  const ustaljene = await u;
  return r.map((x, i) => ({ raspon: x.raspon, vektor: v[i] }))
    .filter(({ vektor }) => vektor.length === 0 || !ustaljene.some((w) => w.reduce((z, a, i) => z + a * vektor[i], 0) >= model.prag));
}

/** Navod unutar recenice ili odmah iza nje; navod susjedne recenice ne vrijedi. */
export function navodUzRecenicu(tekst: string, [a, b]: Raspon): boolean {
  const bezTocke = a + tekst.slice(a, b).replace(/[.!?…”“"»«\s]+$/u, "").length;
  return imaNavod(tekst, [a, a + 1]) || imaNavod(tekst, [Math.max(a, bezTocke - 1), bezTocke]);
}
