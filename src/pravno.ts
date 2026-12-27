// Pravni jezik, deseti krug, izvan produkcije.
// Parafraza pravnog teksta slabo se hvata jer se mijenjaju upravo nosive
// riječi (raskid, trgovac, rok), a brojevi prelaze iz riječi u znamenke
// ("četrnaest dana" postane "14 dana"). Ovaj modul dodaje tri sloja:
// 1. brojevi riječima svode se na znamenke, pa normalizacija čuva broj,
// 2. sidra: broj s jedinicom, članak i stavak, postotak, iznos,
// 3. pravni rječnik sinonima nad korijenima iz parafraza.ts.
// Sidro samo po sebi nije dokaz: rok od 14 dana imaju svi. Zato sidra
// nose ograničen udio ocjene i broje se samo uz sadržajnu sličnost.

import { normalizeWords } from "./plagijat.ts";
import { korijeniTeksta } from "./parafraza.ts";

// Brojevi riječima, oblici bez dijakritike kakve daje normalizeWords.
// Pokriveni su padeži koji se javljaju uz rokove i iznose.
export const BROJEVI_RIJECIMA: Record<string, number> = {
  jedan: 1, jedna: 1, jedno: 1, jednog: 1, jednom: 1, jednu: 1, jedne: 1,
  dva: 2, dvije: 2, dvaju: 2, dvjema: 2, dvama: 2,
  tri: 3, triju: 3, trima: 3,
  cetiri: 4, cetiriju: 4, cetirima: 4,
  pet: 5, petero: 5, sest: 6, sedam: 7, osam: 8, devet: 9, deset: 10,
  jedanaest: 11, dvanaest: 12, trinaest: 13, cetrnaest: 14, petnaest: 15,
  sesnaest: 16, sedamnaest: 17, osamnaest: 18, devetnaest: 19,
  dvadeset: 20, trideset: 30, cetrdeset: 40, pedeset: 50, sezdeset: 60,
  sedamdeset: 70, osamdeset: 80, devedeset: 90,
  sto: 100, stotinu: 100, dvjesto: 200, tristo: 300, cetiristo: 400,
  petsto: 500, seststo: 600, sedamsto: 700, osamsto: 800, devetsto: 900,
  tisucu: 1000, tisuca: 1000, tisuce: 1000,
};

// Jedinice uz koje broj postaje sidro. Ključ je korijen, vrijednost kanon.
const JEDINICE: Record<string, string> = {
  dan: "dan", dana: "dan", danu: "dan", danima: "dan",
  mjesec: "mjesec", mjeseca: "mjesec", mjeseci: "mjesec", mjesecu: "mjesec",
  godina: "godina", godine: "godina", godinu: "godina", godinama: "godina",
  tjedan: "tjedan", tjedna: "tjedan", tjedana: "tjedan", tjednu: "tjedan",
  sat: "sat", sata: "sat", sati: "sat", satima: "sat",
  eur: "eur", eura: "eur", euro: "eur",
  kun: "kn", kuna: "kn", kune: "kn", kunu: "kn",
  posto: "posto", postotak: "posto", postotka: "posto",
};

// Tekst u riječi s brojevima svedenim na znamenke. "Četrnaest dana" i
// "14 dana" daju isti niz, pa ih vide i otisci i korijeni.
export function rijeciSBrojevima(tekst: string): string[] {
  const rijeci = normalizeWords(tekst, true);
  const out: string[] = [];
  for (let i = 0; i < rijeci.length; i++) {
    const n = BROJEVI_RIJECIMA[rijeci[i]];
    if (n === undefined) {
      out.push(rijeci[i]);
      continue;
    }
    // Složeni brojevi: "dvadeset pet" je 25, "stotinu dvadeset" je 120,
    // "šezdeset dvije" je 62. Bez spajanja sidro postaje "5 godina".
    let zbroj = n;
    let j = i + 1;
    while (j < rijeci.length) {
      const sljedeci = BROJEVI_RIJECIMA[rijeci[j]];
      if (sljedeci === undefined) break;
      const zadnji = zbroj % 100;
      const spaja =
        (zbroj >= 100 && zbroj % 100 === 0 && sljedeci < 100) ||
        (zadnji >= 20 && zadnji % 10 === 0 && sljedeci < 10);
      if (!spaja) break;
      zbroj += sljedeci;
      j++;
    }
    out.push(String(zbroj));
    i = j - 1;
  }
  return out;
}

export interface Sidra {
  // "14 dan", "12 mjesec", "cl3st1", "5 posto", "1000 eur"
  jaka: Set<string>;
  // sami brojevi bez jedinice, slabiji signal
  brojevi: Set<string>;
}

// Sidra iz teksta: članak i stavak u svim zapisima ("čl. 3. st. 1.",
// "članak 3. stavak 1.", "članka 3 stavka 1"), broj s jedinicom i
// postotak zapisan znakom.
export function sidra(tekst: string): Sidra {
  const jaka = new Set<string>();
  const brojevi = new Set<string>();
  const t = tekst.toLowerCase();

  const clanak =
    /(?:članak|članka|članku|člankom|čl\.?)\s*(\d+)\s*\.?\s*(?:stavak|stavka|stavku|stavkom|st\.?)?\s*(\d+)?/g;
  for (const m of t.matchAll(clanak)) {
    jaka.add(m[2] ? `cl${m[1]}st${m[2]}` : `cl${m[1]}`);
  }
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)) {
    jaka.add(`${m[1].replace(",", ".")} posto`);
  }

  const rijeci = rijeciSBrojevima(tekst);
  for (let i = 0; i < rijeci.length; i++) {
    if (!/^\d+$/.test(rijeci[i])) continue;
    brojevi.add(rijeci[i]);
    const sljedeca = rijeci[i + 1];
    if (sljedeca && JEDINICE[sljedeca]) {
      jaka.add(`${rijeci[i]} ${JEDINICE[sljedeca]}`);
    }
  }
  return { jaka, brojevi };
}

// Pravni sinonimi nad korijenima. Ključevi su korijeni kakve daje
// korijenRijeci. Namjerno usko: samo zamjene koje parafraza pravnog
// teksta stvarno radi, ne opći rječnik.
export const PRAVNI_SINONIMI: Record<string, string> = {
  prekid: "raskid", razvod: "raskid", otkaz: "raskid",
  prodavatel: "trgovk", prodavac: "trgovk", prodajalac: "trgovk",
  kupac: "potrosk", kup: "potrosk",
  klauz: "odredb", uvjet: "odredb",
  suglasn: "pristank", privol: "pristank", odobren: "pristank",
  trosk: "cijen",
  produzav: "produl", produz: "produl",
  identifik: "otkr", utvrd: "otkr",
  stran: "osob",
  prav: "stvarn",
  sklap: "sklopljen", zakljuc: "sklopljen",
  obavjest: "obavijest", informir: "obavijest",
  vrac: "vrak", vrat: "vrak",
  jasn: "razumljiv",
  sudsk: "sud", sud: "sud",
  praks: "praks",
  neposten: "neposten",
  zal: "zalb", zalb: "zalb",
  isporuk: "isporuc", isporuc: "isporuc", dostav: "isporuc",
  sadrzaj: "sadrzaj", digitaln: "digitaln",
  oglas: "oglas", reklam: "oglas",
  korak: "korak", faz: "korak",
};

// Korijeni teksta s pravnim sinonimima i brojevima kao znamenkama.
// Broj ostaje u nizu, pa "rok od 14 dana" i "rok od četrnaest dana"
// dijele i korijene i bigrame.
export function pravniKorijeni(tekst: string): string[] {
  const korijeni = korijeniTeksta(
    rijeciSBrojevima(tekst).join(" "),
  );
  return korijeni.map((k) => (Object.hasOwn(PRAVNI_SINONIMI, k) ? PRAVNI_SINONIMI[k] : k));
}

function dice(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let zajedno = 0;
  for (const x of a) if (b.has(x)) zajedno++;
  return (2 * zajedno) / (a.size + b.size);
}

function bigrami(korijeni: string[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + 1 < korijeni.length; i++) {
    out.add(korijeni[i] + " " + korijeni[i + 1]);
  }
  return out;
}

export interface PravnaOcjena {
  postotak: number;
  sadrzaj: number;
  sidraOcjena: number;
  zajednickaSidra: string[];
  napomena: string;
}

// Ocjena parafraze pravnog teksta: 75 posto sadržaj (korijeni s pravnim
// sinonimima i brojevima), 25 posto sidra. Bez ijednog sidra na obje
// strane sidra nose 0 i ocjena je čisti sadržaj umanjen za taj udio,
// pa se prag čita zajedno s poljem sidraOcjena.
export function pravnaSlicnost(a: string, b: string): PravnaOcjena {
  const ka = pravniKorijeni(a);
  const kb = pravniKorijeni(b);
  const dKorijena = dice(new Set(ka), new Set(kb));
  const dBigrama = dice(bigrami(ka), bigrami(kb));
  const sadrzaj = 0.65 * dKorijena + 0.35 * dBigrama;

  const sa = sidra(a);
  const sb = sidra(b);
  const zajednicka = [...sa.jaka].filter((x) => sb.jaka.has(x)).sort();
  let sidraOcjena = dice(sa.jaka, sb.jaka);
  // Sami brojevi bez jedinice vrijede upola i samo ako nema jakih sidara.
  if (sa.jaka.size === 0 && sb.jaka.size === 0) {
    sidraOcjena = 0.5 * dice(sa.brojevi, sb.brojevi);
  }

  // Bez sidara i brojeva na obje strane ocjena je čisti sadržaj, inače
  // bi pravni sloj kažnjavao tekstove koji sidra uopće nemaju.
  const imaSidra = sa.jaka.size + sb.jaka.size + sa.brojevi.size + sb.brojevi.size > 0;
  const ukupno = imaSidra ? 0.75 * sadrzaj + 0.25 * sidraOcjena : sadrzaj;
  const postotak = Math.round(ukupno * 1000) / 10;
  return {
    postotak,
    sadrzaj: Math.round(sadrzaj * 1000) / 10,
    sidraOcjena: Math.round(sidraOcjena * 1000) / 10,
    zajednickaSidra: zajednicka,
    napomena: "Sličnost pravnog teksta nije plagijat. Nastavnik odlučuje.",
  };
}

// Degenerirana parafraza iz generatora: isti kratki niz ponavlja se.
// Takav tekst nije parafraza nego pokvaren izlaz i ne smije se brojiti
// kao promašaj detekcije. Vraća udio riječi u ponovljenim trigramima.
export function udioPonavljanja(tekst: string): number {
  const rijeci = normalizeWords(tekst, true);
  if (rijeci.length < 6) return 0;
  const brojac = new Map<string, number>();
  for (let i = 0; i + 3 <= rijeci.length; i++) {
    const g = rijeci.slice(i, i + 3).join(" ");
    brojac.set(g, (brojac.get(g) ?? 0) + 1);
  }
  let ponovljeno = 0;
  for (const [g, n] of brojac) if (n > 1) ponovljeno += n * 3;
  return Math.min(1, ponovljeno / rijeci.length);
}
