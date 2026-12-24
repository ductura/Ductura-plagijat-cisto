// Negacija i suprotne tvrdnje, izvan produkcije. Bez novih ovisnosti.
//
// Problem iz mjerenja docs/09: rečenice s istim pojmovima i suprotnom
// tvrdnjom imaju visok semantički kosinus, jer embedding mjeri temu,
// ne polaritet. Ovaj modul uspoređuje polaritet dvaju tekstova:
// negacijske riječi i antonimske parove. Kad se polaritet razlikuje,
// hibrid se kažnjava i izvještaj dobiva zastavicu za nastavnika.
// Sličnost nije plagijat, a ni suprotna tvrdnja nije dokaz samostalnosti:
// student može prepisati strukturu i okrenuti zaključak. Zato kazna
// smanjuje postotak, ali ne briše odlomke iz izvještaja.

import { normalizeWords } from "./plagijat.ts";
import { korijenRijeci, STOP_RIJECI } from "./parafraza.ts";

// Negacijske riječi (normalizirane, bez dijakritika). "nedostaje" i
// "manjka" nose negaciju bez riječi "ne", pa parafraza "nemaju pravila"
// prema "nedostaju pravila" ne smije izgledati kao suprotna tvrdnja.
export const NEGACIJE = new Set([
  "ne", "nije", "nisu", "nisam", "nismo", "niste", "nema", "nemaju",
  "nemamo", "nemate", "nece", "necu", "necemo", "necete", "nikad",
  "nikada", "nitko", "nista", "nijedan", "nijedna", "nijedno", "nigdje",
  "nikako", "ni", "niti", "bez", "nedostaje", "nedostaju", "nedostajalo",
  "manjka", "manjkaju", "nedostatak", "nedostaci", "manjak",
  "zabranjeno", "zabranjena", "zabranjen",
  "zabranjuje", "zabranjuju", "onemogucuje", "onemogucuju", "sprijecava",
  "sprijecavaju", "odbija", "odbijaju", "odbacuje", "odbacuju",
  // Engleski, za prevedeni plagijat: izvor na engleskom prema radu na
  // hrvatskom ne smije izgledati kao suprotna tvrdnja samo zato što
  // engleske negacije nisu u popisu.
  // "no" namjerno nije ovdje: na hrvatskom znači "ali".
  "not", "never", "none", "nobody", "nothing", "nowhere",
  "without", "lack", "lacks", "lacking", "cannot", "cant", "dont", "neither",
  "doesnt", "didnt", "isnt", "arent", "wont", "forbidden", "prohibited",
]);

// Antonimski parovi po korijenu. Svaki par je [pozitivan, negativan]
// smjer tvrdnje; prisutnost suprotnih strana u dvama tekstovima znači
// vjerojatno suprotnu tvrdnju o istoj stvari.
export const ANTONIMI: [string, string][] = [
  ["rast", "smanj"], ["visok", "nizak"], ["visok", "nisk"],
  ["velik", "mal"], ["dobr", "los"], ["dobr", "slab"],
  ["uspjeh", "neuspjeh"], ["dopusten", "zabranjen"],
  ["obvezn", "dobrovoljn"], ["moguc", "nemoguk"],
  ["tocn", "netocn"], ["sigurn", "rizik"], ["predn", "nedostatk"],
  ["korisn", "stetn"], ["jak", "slab"], ["jac", "slab"],
  ["brz", "spor"], ["lak", "tesk"], ["lak", "slozen"],
  ["jasn", "nejasn"], ["vazn", "nevazn"], ["prihvak", "odb"],
  ["podrzav", "protiv"], ["otvoren", "zatvoren"],
  ["dostupn", "nedostupn"], ["besplatn", "skup"], ["jeftin", "skup"],
  ["nov", "star"], ["prv", "zadn"], ["uvijek", "nikad"],
  ["ukljuk", "iskljuk"], ["omoguk", "onemoguk"],
  ["pobjed", "poraz"], ["dubok", "plitk"], ["sirok", "usk"],
  ["dug", "kratk"], ["tesk", "lagn"], ["dopust", "zabran"],
  ["pocetak", "kraj"], ["iznad", "ispod"], ["unutar", "izvan"],
  ["uvod", "ukid"], ["uve", "ukin"], ["bogat", "siromasn"],
  ["produl", "skrak"], ["pun", "prazn"], ["moguc", "cannot"],
  ["cest", "rjed"], ["cesk", "rjed"], ["cest", "rijetk"],
  // Dimenzije iz mjerenja 3. kruga: smjer promjene, zaštita, privlačenje,
  // dokazivanje i zarada. Korijeni provjereni korijenRijeci funkcijom:
  // padaju -> smanj i povećava -> rast već spaja rječnik sinonima.
  ["porasl", "smanj"], ["ubrzav", "usporav"], ["ubrzav", "odgad"],
  ["stit", "ugrozav"], ["privlak", "odbij"], ["dokaz", "osporav"],
  ["zarad", "gub"], ["poboljs", "pogorsav"], ["laks", "tez"],
  ["uspj", "prop"], ["prist", "odbij"], ["brz", "kasn"],
  ["hrabr", "oprezn"], ["nastavl", "prekid"],
];

// Samo ove negacije okreću antonim iza sebe. "Nema jasnih pravila" ne
// znači "nejasna pravila", pa egzistencijalne negacije ne okreću.
const OKRECE = new Set([
  "ne", "nije", "nisu", "nisam", "nismo", "niste", "nece", "necu",
  "necemo", "necete", "not", "never",
]);

// Granice zavisne rečenice. Negacija vrijedi u svojoj rečenici:
// "ne znaju što smiju" negira znanje, ne dopuštenje, pa ne smije
// okrenuti "smiju" (korijen dopusten) u zabranjeno. To je bio uzrok
// lažne kazne na parafrazama o pravilima o AI u 3. krugu.
const GRANICE = new Set([
  "sto", "da", "jer", "ali", "dok", "kada", "kad", "ako", "iako",
  "premda", "nego", "kako", "koji", "koja", "koje", "kojeg", "kojoj",
  "kojim", "kojih", "koju", "kojem", "that", "because", "although",
  "while", "which", "who",
]);

// Riječi koje smiju stajati između negacije i antonima koji se okreće:
// pomoćni glagoli i prilozi. Sadržajni glagol između ("ne znaju smiju")
// znači da negacija pripada tom glagolu, ne antonimu.
const IZMEDU = new Set([
  "je", "su", "sam", "si", "smo", "ste", "bio", "bila", "bilo", "biti",
  "vrlo", "uopce", "vise", "samo", "bas", "gotovo", "posve", "potpuno",
  "uvijek", "is", "are", "was", "were", "very", "really", "at", "all",
  "more", "most", "so",
]);

// Hrvatska negativna konkordancija: "ne ulažu ni u dizalice" jedna je
// negacija, ne dvije. Bez ovoga paritet ispadne paran i suprotna
// tvrdnja se promaši (luke i pomorski promet u 3. krugu).
const KONKORDANCIJA = new Set([
  "ni", "niti", "nitko", "nista", "nijedan", "nijedna", "nijedno",
  "nikad", "nikada", "nigdje", "nikako", "nor",
]);

// Implicitna oskudica i težina bez negacijske riječi: "teško nalaze"
// i "struggle to find" ista su tvrdnja kao "nedostaje". Bez ovoga
// parafraza s oskudicom na obje strane izgleda kao suprotna tvrdnja.
const IMPLICITNE = new Set([
  "tesko", "teze", "struggle", "struggles", "struggling", "difficult",
  "difficulty", "oskudica", "oskudijeva", "oskudijevaju",
]);

interface Token { rijec: string; korijen: string; segment: number; }

function tokeniziraj(tekst: string): Token[] {
  // Segment se diže na interpunkciji i na veznicima zavisne rečenice.
  const recenice = tekst.split(/[.!?;]+/);
  const out: Token[] = [];
  let segment = 0;
  for (const recenica of recenice) {
    for (const dio of recenica.split(/[,;:()]+/)) {
      for (const rijec of normalizeWords(dio, true)) {
        if (GRANICE.has(rijec)) segment++;
        out.push({ rijec, korijen: korijenRijeci(rijec), segment });
      }
      segment++;
    }
    segment++;
  }
  return out;
}

export interface Polaritet {
  brojNegacija: number;
  negacije: string[];
  // Antonimske strane prisutne u tekstu, kao "par:strana".
  antonimskeStrane: string[];
  // Sadržajni korijeni za sidro konteksta antonima.
  sadrzajniKorijeni: string[];
  // Antonimski parovi okrenuti negacijom ("nije važna"). Takva negacija
  // ne broji se u brojNegacija, ali vrijedi kao negacija tvrdnje kad
  // drugi tekst taj par uopće nema.
  okrenutiParovi: number[][];
}

export function polaritetTeksta(tekst: string): Polaritet {
  const tokeni = tokeniziraj(tekst);
  const potrosene = new Set<number>();
  const antonimIndeksi = new Set<number>();
  const strane: string[] = [];
  const okrenutiPoNegaciji = new Map<number, number[]>();
  // Točan korijen ili jedan nastavak viška. Prije je razlika do 3 slova
  // hvatala "sigurnosne" (sigurnosn) kao "sigurn", pa su sigurnosne
  // kopije izgledale kao tvrdnja o sigurnosti nasuprot "opasnost".
  const odgovara = (korijen: string, s: string) =>
    korijen === s ||
    (s.length >= 5 && korijen.startsWith(s) && korijen.length - s.length <= 1);
  tokeni.forEach((token, idx) => {
    ANTONIMI.forEach(([a, b], i) => {
      const strana = odgovara(token.korijen, a) ? "a"
        : odgovara(token.korijen, b) ? "b" : null;
      if (!strana) return;
      antonimIndeksi.add(idx);
      let okrenuto = false;
      const negacijeOkretanja: number[] = [];
      for (let j = idx - 1; j >= Math.max(0, idx - 3); j--) {
        if (tokeni[j].segment !== token.segment) break;
        if (OKRECE.has(tokeni[j].rijec) && !antonimIndeksi.has(j)) {
          okrenuto = !okrenuto;
          potrosene.add(j);
          negacijeOkretanja.push(j);
        } else if (!IZMEDU.has(tokeni[j].rijec)) break;
      }
      // Negativni pridjev ("nedostupni", "nejasni") sam nosi negaciju:
      // vrijedi kao okrenuti par kad drugi tekst par nema, kao "nije važna".
      if (!okrenuto && strana === "b" && token.rijec.startsWith("ne") &&
          b.startsWith("ne")) {
        if (!okrenutiPoNegaciji.has(idx)) okrenutiPoNegaciji.set(idx, []);
        if (!okrenutiPoNegaciji.get(idx)!.includes(i)) okrenutiPoNegaciji.get(idx)!.push(i);
      }
      if (okrenuto) for (const j of negacijeOkretanja) {
        if (!okrenutiPoNegaciji.has(j)) okrenutiPoNegaciji.set(j, []);
        if (!okrenutiPoNegaciji.get(j)!.includes(i)) okrenutiPoNegaciji.get(j)!.push(i);
      }
      const konacna = okrenuto ? (strana === "a" ? "b" : "a") : strana;
      const zapis = i + ":" + konacna;
      if (!strane.includes(zapis)) strane.push(zapis);
    });
  });
  // Negacije po segmentu, s konkordancijom i implicitnom oskudicom.
  // Iz brojanja izlaze negacijski glagoli koji su ujedno antonim
  // ("zabranjeno", "onemogućuje", "cannot"), ne i imenice poput
  // "nedostatak", koje nose negaciju tvrdnje.
  const negacije: string[] = [];
  const segmenti = new Map<number, number[]>();
  tokeni.forEach((t, idx) => {
    if (!segmenti.has(t.segment)) segmenti.set(t.segment, []);
    segmenti.get(t.segment)!.push(idx);
  });
  for (const indeksi of segmenti.values()) {
    const obicne = indeksi.filter((idx) =>
      !potrosene.has(idx) &&
      (NEGACIJE.has(tokeni[idx].rijec) || IMPLICITNE.has(tokeni[idx].rijec) ||
        // Englesko "no" ispred imenice ("has no access", "there is no
        // evidence") negacija je; hrvatsko "no" znači "ali" i stoji
        // na početku rečenice ili iza zareza, ne iza have/is/there.
        (tokeni[idx].rijec === "no" && idx > 0 &&
          ["have", "has", "had", "is", "are", "was", "were", "there", "with"]
            .includes(tokeni[idx - 1].rijec))) &&
      !KONKORDANCIJA.has(tokeni[idx].rijec) &&
      !(antonimIndeksi.has(idx) &&
        /^(zabran|onemoguc|sprijec|odbij|odbac|cannot|cant)/.test(tokeni[idx].rijec)));
    const konkord = indeksi.filter((idx) =>
      KONKORDANCIJA.has(tokeni[idx].rijec) && !potrosene.has(idx));
    for (const idx of obicne) negacije.push(tokeni[idx].rijec);
    if (!obicne.length && konkord.length) negacije.push(tokeni[konkord[0]].rijec);
  }
  const antonimKorijeni = new Set(ANTONIMI.flat());
  const sadrzajniKorijeni = [...new Set(tokeni
    .filter((t) => t.korijen.length >= 4 && !STOP_RIJECI.has(t.rijec) &&
      !antonimKorijeni.has(t.korijen))
    .map((t) => t.korijen))];
  return {
    brojNegacija: negacije.length, negacije,
    antonimskeStrane: strane, sadrzajniKorijeni,
    okrenutiParovi: [...okrenutiPoNegaciji.values()],
  };
}

export interface UsporedbaPolariteta {
  suprotno: boolean;
  // 0 do 1: koliko je jaka sumnja na suprotnu tvrdnju.
  jakost: number;
  razlozi: string[];
}

// Usporedba polariteta. Dvostruka negacija ("nije zabranjeno") poništava
// se parno, pa se broji paritet negacija, ne sam broj. Antonimski par
// broji puno samo uz zajedničko sidro konteksta (zajednički sadržajni
// korijen), inače ista dimenzija u drugoj temi lažno okida.
export function usporediPolaritet(a: string, b: string): UsporedbaPolariteta {
  const pa = polaritetTeksta(a);
  const pb = polaritetTeksta(b);
  const razlozi: string[] = [];
  let jakost = 0;

  const imaPar = (pol: Polaritet, par: number) =>
    pol.antonimskeStrane.some((x) => x.startsWith(par + ":"));
  const brojA = pa.brojNegacija +
    pa.okrenutiParovi.filter((parovi) => !parovi.some((par) => imaPar(pb, par))).length;
  const brojB = pb.brojNegacija +
    pb.okrenutiParovi.filter((parovi) => !parovi.some((par) => imaPar(pa, par))).length;
  // Zajedničke negacije poništavaju se prije pariteta: "bez kabela
  // nemaju internet" prema "bez kabela imaju internet" razlika je
  // nemaju, a "bez" je na obje strane i ne smije je prikriti.
  const brojPoTokenu = (xs: string[]) => {
    const m = new Map<string, number>();
    for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
    return m;
  };
  const tokeniA = brojPoTokenu(pa.negacije);
  const tokeniB = brojPoTokenu(pb.negacije);
  let zajednickih = 0;
  for (const [t, n] of tokeniA) zajednickih += Math.min(n, tokeniB.get(t) ?? 0);
  const ostA = brojA - zajednickih;
  const ostB = brojB - zajednickih;
  const paritetA = ostA % 2;
  const paritetB = ostB % 2;
  if (paritetA !== paritetB) {
    if (ostA === 0 || ostB === 0) {
      // Negacija samo u jednom tekstu klasičan je znak okrenute tvrdnje.
      jakost = Math.max(jakost, 0.8);
      razlozi.push(
        `negacija samo u jednom tekstu (${pa.negacije.join(", ") || "nema"} prema ${pb.negacije.join(", ") || "nema"})`,
      );
    } else {
      // Negacija na obje strane: parafraza često mijenja oblik negacije
      // ("nema pravila, ne znaju" prema "pravila nedostaju, ne znaju"),
      // pa razlika pariteta sama nije dokaz suprotnosti. Slaba zastavica.
      jakost = Math.max(jakost, 0.35);
      razlozi.push(
        `negacija na obje strane, paritet se razlikuje (${pa.negacije.join(", ")} prema ${pb.negacije.join(", ")})`,
      );
    }
  } else if (Math.abs(ostA - ostB) >= 2) {
    const jednaStranaBez = ostA === 0 || ostB === 0;
    jakost = Math.max(jakost, jednaStranaBez ? 0.6 : 0.3);
    razlozi.push(`razlika u broju negacija ${ostA} prema ${ostB}`);
  }

  const zajednicki = pa.sadrzajniKorijeni.filter(
    (k) => pb.sadrzajniKorijeni.includes(k));
  const straneA = new Set(pa.antonimskeStrane);
  const straneB = new Set(pb.antonimskeStrane);
  for (const s of straneA) {
    const [par, strana] = s.split(":");
    const suprotna = par + ":" + (strana === "a" ? "b" : "a");
    if (straneB.has(suprotna) && !straneA.has(suprotna) && !straneB.has(s)) {
      const [x, y] = ANTONIMI[Number(par)];
      if (zajednicki.length) {
        jakost = Math.max(jakost, 0.85);
        razlozi.push(`antonimi ${x} prema ${y} uz zajednički kontekst ${zajednicki.slice(0, 3).join(", ")}`);
      } else {
        jakost = Math.max(jakost, 0.4);
        razlozi.push(`antonimi ${x} prema ${y} bez zajedničkog konteksta`);
      }
    }
  }

  return { suprotno: jakost >= 0.5, jakost, razlozi };
}

// Kazna za hibridni postotak, u postotnim bodovima. Najviše 55 bodova
// po kalibraciji u docs/10: suprotna tvrdnja spušta rezultat ispod
// praga, ali odlomci ostaju vidljivi nastavniku, jer prepisana
// struktura s okrenutim zaključkom i dalje traži pogled.
export function kaznaZaSuprotnost(
  u: UsporedbaPolariteta,
  najvise = 55,
): number {
  return Math.round(u.jakost * najvise * 10) / 10;
}

export interface PolaritetParova {
  // Najjača suprotnost među podudaranim parovima rečenica, za zastavicu.
  najjaca: number;
  // Jakost za kaznu: sličnošću ponderiran prosjek po parovima. Jedna
  // okrenuta rečenica među prepisanima kažnjava razmjerno, ne cijeli rad.
  jakost: number;
  // Sličnošću ponderiran prosjek jakosti po parovima.
  prosjecna: number;
  suprotnihParova: number;
  ukupnoParova: number;
  razlozi: string[];
}

// Polaritet po paru podudaranih rečenica, ne cijelog teksta. Tekst
// često sadrži oba smjera u različitim rečenicama ("smanjenje prometa
// poboljšava zrak"), pa usporedba cijelog teksta promaši okrenutu
// tvrdnju. Parovi dolaze iz semantičkog sloja (indeksi i sličnost).
export function usporediPolaritetParova(
  receniceA: string[],
  receniceB: string[],
  parovi: { indeksA: number; indeksB: number; slicnost: number }[],
  pragSlicnosti = 0.5,
): PolaritetParova {
  const relevantni = parovi.filter((p) => p.slicnost >= pragSlicnosti &&
    receniceA[p.indeksA] && receniceB[p.indeksB]);
  let najjaca = 0, zbroj = 0, tezina = 0, suprotnih = 0;
  const razlozi: string[] = [];
  for (const p of relevantni) {
    const u = usporediPolaritet(receniceA[p.indeksA], receniceB[p.indeksB]);
    najjaca = Math.max(najjaca, u.jakost);
    zbroj += u.jakost * p.slicnost;
    tezina += p.slicnost;
    if (u.suprotno) {
      suprotnih++;
      razlozi.push(...u.razlozi);
    }
  }
  const prosjecna = tezina ? Math.round((zbroj / tezina) * 1000) / 1000 : 0;
  return {
    najjaca,
    jakost: prosjecna,
    prosjecna,
    suprotnihParova: suprotnih,
    ukupnoParova: relevantni.length,
    razlozi: [...new Set(razlozi)],
  };
}
