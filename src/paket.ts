// Konačan paket provjere plagijata, trinaesti krug, izvan produkcije.
// Jedan ulaz za sve module prototipa. Produkcija i dalje traži vlasničku
// odluku: worker s modelom, tablice otisaka i vektora, ugovor s
// fakultetom, GDPR i DPIA prije indeksiranja studentskih radova.
//
// Sličnost nije plagijat. Nema ocjene krivnje i nema AI postotka.
// Nastavnik odlučuje, student vidi isti izvještaj.

export { provjeriPodudarnost, ZbirkaUMemoriji, KATEGORIJE, NAJMANJE_RIJECI, VERZIJA_PROVJERE } from "./provjera.ts";
export type {
  IzvjestajPodudarnosti, IzvorZbirke, Kategorija, OpcijeProvjere, Podudaranje, Pogodak, Zbirka,
} from "./provjera.ts";
export { opisZapazanja, pripremiTekst } from "./tekst.ts";
export { normalizeWords, fingerprints, MemoryIndex, compare } from "./plagijat.ts";
export type { Fingerprint, Match, Report } from "./plagijat.ts";
export { BrziIndeks, brziOtisci, centroidiDokumenata, najslicnijiCentroidi } from "./brzi-indeks.ts";
export { PredmemorijaVektora, hashRecenice, vektoriUzPredmemoriju } from "./predmemorija.ts";
export { dodijeliIzvore, ponderiraniUdjeli } from "./vise-izvora.ts";
export { domenskaSlicnost, domenskaSidra } from "./sidra-domene.ts";
export type { DomenskaOcjena } from "./sidra-domene.ts";
export { pravnaSlicnost, sidra, rijeciSBrojevima } from "./pravno.ts";
export { usporediParafrazu } from "./parafraza.ts";
export {
  IndeksPredloska, PREDLOZAK_FRAZE, pragUcestalosti, pragZaUstanovu,
  ucestalostOtisaka, ukloniStandardneDijelove,
} from "./predlozak.ts";
export type { IzvjestajPredloska, PotisnutSegment } from "./predlozak.ts";
export {
  provjeriCitateIBibliografiju, tekstIzvjestajaCitata,
  doiImaDobarOblik, normalizirajDoi, istoPrezime, GRANICE_CITATA,
} from "./citati-bibliografija.ts";
export type {
  NalazCitata, VrstaNalazaCitata, KatalogIzvora, IzvorniTekst,
  OpcijeCitata, IzvjestajCitata,
} from "./citati-bibliografija.ts";
export {
  izvuciKostur, otisakStrukture, usporediKosture, usporediSKohortom,
  usporediStrukturu, tekstIzvjestajaStrukture, znackeNaslova,
  GRANICE_STRUKTURE,
} from "./struktura-rada.ts";
export type {
  KosturRada, OdjeljakKostura, IzvjestajStrukture, SignalStrukture,
  OpcijeStrukture, VrstaOdjeljka, VrstaTvrdnje, NazivSignala,
} from "./struktura-rada.ts";

export {
  usporediPriloge, tekstIzvjestajaPriloga, otisakSlike,
  usporediOtiskeSlika, parsirajTablicu, parsirajBroj,
  tezinaVrijednosti, vrijednostiIzTeksta, GRANICE_PRILOGA,
} from "./slike-tablice-podaci.ts";
export type {
  PriloziRada, SlikaUlaz, TablicaUlaz, IzvjestajPriloga,
  SignalPriloga, OpcijePriloga, VrstaIzvoraPriloga,
  NazivSignalaPriloga, OtisakSlike, UsporedbaOtisaka, ParsiranaTablica,
} from "./slike-tablice-podaci.ts";

export {
  usporediKodFormule, tekstIzvjestajaKodaFormula,
  normaliziraniTokeniKoda, shingleNormaliziranogKoda, kosturKoda,
  kanonskiZapisFormule2, pripremiZapisFormule, tezinaKonstante,
  GRANICE_KODA_FORMULA,
} from "./kod-formule.ts";
export type {
  KodFormuleRada, IzvjestajKodaFormula, SignalKoda,
  OpcijeKodaFormula, NazivSignalaKoda,
} from "./kod-formule.ts";

// Slojevi paketa i što svaki hvata, za dokumentaciju i izvještaj.
export const SLOJEVI_PAKETA = [
  { naziv: "otisci", hvata: "doslovna podudaranja s izvorima u zbirci ustanove i dopustenim javnim izvorima" },
  { naziv: "semantika", hvata: "moguca slicnost po znacenju (parafraza i prijevod) kao signal za pregled, lokalni model, izvan postotka" },
  { naziv: "domenska sidra", hvata: "stručni tekst: pravo, medicina, statistika, ekonomija, tehnika, biologija, kemija, fizika, informatika i ostale domene" },
  { naziv: "kod formule ocr", hvata: "prepisani kod, formule i tekst sa slike" },
  { naziv: "vise izvora", hvata: "rad sastavljen od više izvora, udio po izvoru" },
  { naziv: "predlozak", hvata: "zajednicki predlozak istog kolegija: standardni dijelovi van, cesti otisci potisnuti uz vidljiv trag" },
  { naziv: "izvjestaj", hvata: "nastavnik vidi postotak, izvore i odlomke, bez ocjene krivnje" },
  { naziv: "citati bibliografija", hvata: "citat bez stavke i obrnuto, navod i doslovan odlomak bez izvora ili navodnika, nepodudaranje autora godine naslova i DOI-ja prema katalogu, udio doslovnog citiranja" },
  { naziv: "struktura rada", hvata: "prepisan kostur uz preformuliranje i prijevod: naslovi, omjeri odjeljaka, mjesta citata slika i tablica, slijed tvrdnji i sidara; visoka razina trazi dva neovisna jaka signala, od toga jedan sidreni" },
  { naziv: "slike tablice podaci", hvata: "preuzeta slika nakon izreza i kontrasta, grafikon precrtan iz tudjih podataka preko oznaka i brojeva, tablica s premjestenim recima, novim zaglavljima, zaokruzivanjem i promjenom jedinice po stupcu, nizovi podataka u tekstu i nakon prijevoda; citirani i dopusteni prilozi iskljuceni, sam otisak slike nikad visoka razina" },
  { naziv: "kod formule", hvata: "prepisan kod s preimenovanjem, premjestenim funkcijama, ekvivalentnim konstrukcijama i promijenjenim konstantama, Python oblik istog rjesenja, izvodjenje s drugim oznakama i ekvivalentnim zapisom formula; predlozak zadatka i zadane formule iskljuceni, kohorta daje tezinu rijetkosti, visoka razina trazi dva neovisna jaka signala od toga jedan sadrzajni, konstante same ne dizu razinu" },
] as const;

// Što paket ne radi, namjerno.
export const GRANICE_PAKETA = [
  "ne daje AI postotak ni ocjenu krivnje",
  "ne trenira model na studentskim radovima",
  "ne indeksira radove bez ugovora, GDPR-a i DPIA-e",
  "sličnost sama nije dokaz, nastavnik odlučuje",
] as const;
