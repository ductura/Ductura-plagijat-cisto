// Priprema teksta za usporedbu: rijeci s mjestom u izvorniku.
// Jedno mjesto za Unicode, nevidljive znakove, slova iz drugog pisma i rijeci
// prelomljene na kraju retka, pa svi slojevi vide iste rijeci. Izvornik se
// nikad ne mijenja: svaka rijec nosi raspon [pocetak, kraj) u UTF-16 jedinicama.
//
// Zapazanje je cinjenica o tekstu, bez zakljucka o namjeri: isti znakovi
// nastaju i kopiranjem s weba, iz PDF-a ili promjenom tipkovnice.

export interface RijecTeksta { rijec: string; pocetak: number; kraj: number }

export type VrstaZapazanja = "nevidljivi-znakovi" | "slova-drugog-pisma" | "tekst-bez-prikaza";
export interface Zapazanje {
  vrsta: VrstaZapazanja;
  /** Broj znakova. */
  broj: number;
  /** Rijeci u kojima su, rasponi u izvorniku. */
  mjesta: { pocetak: number; kraj: number }[];
}
export interface PripremljenTekst { rijeci: RijecTeksta[]; zapazanja: Zapazanje[] }

// Znakovi bez prikaza koji Unicode ne vodi kao Cf: varijacijski selektori,
// CGJ i korejske prazne popune.
const NEVIDLJIV = /[\p{Cf}\u034f\u115f\u1160\u3164\uffa0\ufe00-\ufe0f\u{e0100}-\u{e01ef}]/u;
const MEKA_CRTICA = "\u00ad";

// Slova koja izgledaju kao latinicna. Samo ona koja se u ispisu ne razlikuju.
const CIRILICA: Record<string, string> = {
  а: "a", е: "e", о: "o", р: "p", с: "c", у: "y", х: "x", ѕ: "s", і: "i", ј: "j", ԁ: "d", һ: "h", ԛ: "q", ԝ: "w",
  А: "A", В: "B", Е: "E", К: "K", М: "M", Н: "H", О: "O", Р: "P", С: "C", Т: "T", У: "Y", Х: "X", Ѕ: "S", І: "I", Ј: "J",
};
const GRCKA: Record<string, string> = {
  ο: "o", ν: "v", Α: "A", Β: "B", Ε: "E", Ζ: "Z", Η: "H", Ι: "I", Κ: "K", Μ: "M", Ν: "N", Ο: "O", Ρ: "P", Τ: "T", Υ: "Y", Χ: "X",
};
const LATINICA = /\p{Script=Latin}/u;
const OBICNA = /^[A-Za-z0-9čćžšđČĆŽŠĐ]+$/;
const GORNJI_DONJI = /[\u00b2\u00b3\u00b9\u2070-\u209c]/u;

interface Sirova extends RijecTeksta { nevidljivih: number; zamijenjenih: number; cirilica: boolean }

function ocisti(sirovo: string, pocetak: number): Sirova | null {
  const kraj = pocetak + sirovo.length;
  if (OBICNA.test(sirovo)) {
    return { rijec: sirovo, pocetak, kraj, nevidljivih: 0, zamijenjenih: 0, cirilica: false };
  }
  // Nevidljivi znakovi se broje samo izmedju slova: na rubu su cesto BOM ili oznaka smjera.
  let rijec = "", nevidljivih = 0, naCekanju = 0, od = -1, do_ = 0, i = 0;
  for (const z of sirovo) {
    if (NEVIDLJIV.test(z)) {
      if (z !== MEKA_CRTICA && od >= 0) naCekanju++;
    } else {
      if (od < 0) od = i;
      nevidljivih += naCekanju;
      naCekanju = 0;
      rijec += z;
      do_ = i + z.length;
    }
    i += z.length;
  }
  if (od < 0) return null;
  // Oznaka biljeske uz rijec (rijec¹) nije dio rijeci.
  const bezBiljeske = rijec.replace(/^(\p{L}[\p{L}\p{M}]{2,})[\u00b2\u00b3\u00b9\u2070\u2074-\u2079]+$/u, "$1");
  if (bezBiljeske !== rijec) { do_ -= rijec.length - bezBiljeske.length; rijec = bezBiljeske; }
  // NFKC: rastavljeni dijakritici, ligature, dž kao jedan znak, puna sirina.
  rijec = rijec.normalize(GORNJI_DONJI.test(rijec) ? "NFC" : "NFKC").replace(/[ðÐ]/g, (z) => (z === "ð" ? "đ" : "Đ"));
  let zamijenjenih = 0;
  if (LATINICA.test(rijec)) {
    // Dijakritik koji se ne slaze ni u jedno slovo samo je ukras nad latinicom.
    rijec = rijec.replace(/\p{M}/gu, "");
    const slova = Array.from(rijec);
    rijec = slova.map((z) => {
      const l = CIRILICA[z] ?? (slova.length >= 4 ? GRCKA[z] : undefined);
      if (l === undefined) return z;
      zamijenjenih++;
      return l;
    }).join("");
  }
  if (!/[\p{L}\p{N}]/u.test(rijec)) return null;
  const cirilica = Array.from(rijec).every((z) => CIRILICA[z] !== undefined);
  return { rijec, pocetak: pocetak + od, kraj: pocetak + do_, nevidljivih, zamijenjenih, cirilica };
}

// Prijelom na kraju retka: "ras-\npravu". Kad se crtica ponavlja u novom retku
// ("crno-\n-bijeli"), pravopis kaze da je rijec polusloženica i ne spaja se.
const PRIJELOM = /^[-\u2010\u00ac\u00ad][ \t]*\r?\n[ \t]*$/;

export function pripremiTekst(tekst: string): PripremljenTekst {
  const sirove: Sirova[] = [];
  for (const m of tekst.matchAll(/[\p{L}\p{N}\p{M}\p{Cf}]+/gu)) {
    const r = ocisti(m[0], m.index);
    if (r) sirove.push(r);
  }
  // Cijela rijec od slicnih cirilicnih slova (npr. veznik "а") zamjena je samo
  // kad stoji izmedju latinicnih rijeci; pravi cirilicni navod ostaje kakav jest.
  const latinicna = (r: Sirova | undefined) => r === undefined || LATINICA.test(r.rijec);
  const zamjene = sirove.map((r, i) => r.cirilica && sirove.length > 1
    && latinicna(sirove[i - 1]) && latinicna(sirove[i + 1]));
  const rijeci: RijecTeksta[] = [];
  const nevidljivi: Zapazanje = { vrsta: "nevidljivi-znakovi", broj: 0, mjesta: [] };
  const slova: Zapazanje = { vrsta: "slova-drugog-pisma", broj: 0, mjesta: [] };
  let prethodna: Sirova | null = null;
  sirove.forEach((r, i) => {
    if (zamjene[i]) {
      const z = Array.from(r.rijec);
      r.rijec = z.map((x) => CIRILICA[x]).join("");
      r.zamijenjenih = z.length;
    }
    const raspon = { pocetak: r.pocetak, kraj: r.kraj };
    if (r.nevidljivih > 0) { nevidljivi.broj += r.nevidljivih; nevidljivi.mjesta.push(raspon); }
    if (r.zamijenjenih > 0) { slova.broj += r.zamijenjenih; slova.mjesta.push(raspon); }
    const mala = r.rijec.toLowerCase();
    if (prethodna && /\p{L}{2,}$/u.test(prethodna.rijec) && /^\p{Ll}{2,}/u.test(r.rijec)
      && PRIJELOM.test(tekst.slice(prethodna.kraj, r.pocetak))) {
      const z = rijeci[rijeci.length - 1];
      z.rijec += mala;
      z.kraj = r.kraj;
    } else {
      rijeci.push({ rijec: mala, ...raspon });
    }
    prethodna = r;
  });
  return { rijeci, zapazanja: [nevidljivi, slova].filter((z) => z.broj > 0) };
}

/** Recenica za izvjestaj; ista je za studenta i nastavnika. */
export function opisZapazanja(z: Zapazanje): string {
  if (z.vrsta === "tekst-bez-prikaza") {
    return `U datoteci ima teksta koji se ne vidi na stranici (znakova: ${z.broj}), na primjer bijelih ili presitnih slova. Može ostati iz predloška ili pretvorbe.`;
  }
  const u = `(znakova: ${z.broj}, riječi: ${z.mjesta.length})`;
  return z.vrsta === "nevidljivi-znakovi"
    ? `Unutar riječi ima znakova koji se ne vide u prikazu ${u}. Mogu nastati pri prijenosu teksta s weba ili iz PDF-a. Usporedba ih zanemaruje.`
    : `U riječima ima slova iz drugog pisma koja izgledaju kao latinična ${u}. Usporedba ih čita kao latinična.`;
}
