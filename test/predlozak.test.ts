import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryIndex } from "../src/plagijat.ts";
import { dodajOcisceno, provjeriOcisceno } from "../src/stop.ts";
import {
  IndeksPredloska, PREDLOZAK_FRAZE, pragUcestalosti, pragZaUstanovu,
  ucestalostOtisaka, ukloniStandardneDijelove,
} from "../src/predlozak.ts";

// Konstruirani predlozak istog kolegija na razlicitim tijelima.
const NASLOVNICA = [
  "Sveučilište u Zagrebu",
  "Fakultet političkih znanosti",
  "Kolegij: Metode istraživanja",
  "Mentor: prof. dr. sc. Ivan Horvat",
  "Student: Ana Kovač",
  "Seminarski rad",
  "Zagreb, 2026.",
].join("\n");
const IZJAVA = [
  "Izjava o samostalnosti",
  "Izjavljujem pod punom moralnom i materijalnom odgovornošću da sam ovaj rad izradila samostalno, koristeći se navedenom literaturom i znanjem stečenim tijekom studija na ovom fakultetu.",
].join("\n");
const ZAHVALE = [
  "Zahvale",
  "Ovim putem zahvaljujem svom mentoru na stručnoj pomoći i savjetima tijekom izrade ovog rada te obitelji na potpori i razumijevanju u svakom trenutku studiranja.",
].join("\n");
const SADRZAJ = [
  "Sadržaj",
  "1. Uvod .... 2",
  "2. Metodologija .... 3",
  "3. Rezultati .... 5",
  "Popis literature .... 10",
].join("\n");
const METODOLOGIJA =
  "Istraživanje je provedeno u skladu s etičkim načelima, a svi ispitanici dali su " +
  "informirani pristanak za sudjelovanje u istraživanju. Podaci su prikupljeni putem " +
  "anketnog upitnika, a statistička obrada podataka provedena je u programskom paketu " +
  "za društvene znanosti. Razina statističke značajnosti postavljena je na pet posto, " +
  "a rezultati su prikazani u tablicama i grafikonima u nastavku rada.";
const LITERATURA = [
  "Popis literature",
  "Horvat, I. (2024). Metode istraživanja u društvenim znanostima. Zagreb: Naklada.",
  "Kovač, M. (2023). Ankete i uzorkovanje. Rijeka: Sveučilište.",
  "Novak, P. (2022). Statistika za studente. Split: Fakultet.",
].join("\n");

const TIJELA = [
  "Politička participacija mladih u lokalnim izborima ovisi o povjerenju u institucije i o dostupnosti informacija o kandidatima u manjim sredinama diljem zemlje tijekom kampanje.",
  "Pomorske luke na Jadranu bilježe rast teretnog prometa, ali lučka infrastruktura i željeznički priključci zaostaju za potrebama prijevoznika koji traže brže koridore prema unutrašnjosti Europe.",
  "Šumski ekosustavi Gorskog kotara osjetljivi su na sušu i nametnike, pa gospodarenje mora pratiti zdravstveno stanje stabala i obnavljati sastojine autohtonim vrstama drveća kroz godine.",
  "Digitalne platforme mijenjaju tržište rada jer algoritmi dodjeljuju zadatke, prate učinak i određuju cijenu, dok radnici nemaju jasnu zaštitu ni pregovaračku snagu prema vlasnicima.",
  "Knjižnice u manjim gradovima postaju mjesta učenja i druženja, nude programe za djecu i starije te pomažu građanima u korištenju javnih digitalnih usluga svaki dan.",
  "Navodnjavanje poljoprivrednih površina u Slavoniji traži ulaganja u kanale i crpne stanice, jer ljetne suše smanjuju prinose kukuruza i suncokreta na velikim oranicama regije.",
];

function rad(tijelo: string, metodologija = METODOLOGIJA): string {
  return [NASLOVNICA, IZJAVA, ZAHVALE, SADRZAJ, "1. Uvod", tijelo,
    "2. Metodologija", metodologija, LITERATURA].join("\n\n");
}

test("standardni dijelovi se uklanjaju, tijelo ostaje", () => {
  const r = ukloniStandardneDijelove(rad(TIJELA[0]));
  assert.ok(r.dijelovi.includes("izjava o samostalnosti"));
  assert.ok(r.dijelovi.includes("zahvale"));
  assert.ok(r.dijelovi.includes("sadrzaj"));
  assert.equal(r.imaBibliografiju, true);
  assert.ok(r.tijelo.includes("Politička participacija"));
  assert.ok(!r.tijelo.includes("zahvaljujem svom mentoru"));
  assert.ok(!r.tijelo.includes("Horvat, I. (2024)"));
  assert.ok(!r.tijelo.includes("Sveučilište u Zagrebu"));
  // Metodologija je tijelo, nju ne uklanja ciscenje dijelova.
  assert.ok(r.tijelo.includes("etičkim načelima"));
});

test("rijec zahvale u tijelu ne reze rad", () => {
  const tekst = TIJELA[0] + "\nZahvale su u ovom odlomku tema rasprave o pristojnosti i akademskim obicajima na fakultetima.";
  const r = ukloniStandardneDijelove(tekst);
  assert.ok(r.tijelo.includes("tema rasprave"));
});

test("isti predlozak prije napuhuje, poslije ne", () => {
  const radovi = TIJELA.map((t, i) => ({ id: `rad${i}`, tekst: rad(t) }));
  // Prije: postojeci sloj stop fraza i bibliografije.
  const prije = new MemoryIndex();
  for (const r of radovi) dodajOcisceno(prije, r.id, r.tekst);
  const prijePostoci = radovi.map((r) => provjeriOcisceno(prije, r.tekst, r.id).similarityPercent);
  // Poslije: predlozak sloj s potiskivanjem cestih otisaka.
  const poslije = new IndeksPredloska();
  for (const r of radovi) poslije.add(r.id, r.tekst);
  const izvjestaji = radovi.map((r) => poslije.check(r.tekst, r.id));
  const poslijePostoci = izvjestaji.map((r) => r.similarityPercent);
  assert.ok(Math.max(...prijePostoci) > 20, `prije ${prijePostoci}`);
  assert.ok(Math.max(...poslijePostoci) < 5, `poslije ${poslijePostoci}`);
  // Potiskivanje nije tiho: sirovi postotak i potisnute rijeci se vide.
  assert.ok(izvjestaji[0].siroviPosto > izvjestaji[0].similarityPercent);
  assert.ok(izvjestaji[0].potisnuteRijeci > 0);
  assert.ok(izvjestaji[0].dijeloviUklonjeni.length >= 3);
});

test("prepisan odlomak od 15 i 25 rijeci unutar predloska se i dalje hvata", () => {
  const radovi = TIJELA.map((t, i) => ({ id: `rad${i}`, tekst: rad(t) }));
  const indeks = new IndeksPredloska();
  for (const r of radovi) indeks.add(r.id, r.tekst);
  for (const duljina of [15, 25]) {
    const odlomak = TIJELA[1].split(/\s+/).slice(0, duljina).join(" ");
    const meta = rad(TIJELA[0] + " " + odlomak);
    const r = indeks.check(meta, "rad0");
    const izvor = r.sources.find((s) => s.sourceId === "rad1");
    assert.ok(izvor && izvor.matchedWords >= 8, `duljina ${duljina}, izvori ${JSON.stringify(r.sources)}`);
    assert.ok(r.najduljiSegmentRijeci >= 8);
  }
});

test("dug zajednicki segment se potiskuje ali dize zastavicu", () => {
  // Metodoloski blok dijeli cijela kohorta: glavni postotak ga ne broji,
  // ali zastavica i potisnuti segmenti ga pokazuju nastavniku.
  const radovi = TIJELA.map((t, i) => ({ id: `rad${i}`, tekst: rad(t) }));
  const indeks = new IndeksPredloska();
  for (const r of radovi) indeks.add(r.id, r.tekst);
  const r = indeks.check(radovi[0].tekst, "rad0");
  assert.equal(r.dugZajednickiSegment, true);
  assert.ok(r.najduljiPotisnutiSegmentRijeci >= 15);
  assert.ok(r.potisnutiSegmenti[0].maxUcestalost >= 3);
  assert.ok(r.idfPosto < r.siroviPosto);
});

test("par iz iste serije se ne potiskuje sam od sebe", () => {
  // Samo dva rada dijele dug odlomak, kohorta je veca: ucestalost 2 je
  // ispod praga 3, pa se segment broji.
  const zajednicki = TIJELA[2] + " " + TIJELA[3];
  const radovi = [
    { id: "a", tekst: rad(TIJELA[0] + " " + zajednicki) },
    { id: "b", tekst: rad(TIJELA[1] + " " + zajednicki) },
    ...TIJELA.slice(2).map((t, i) => ({ id: `x${i}`, tekst: rad(t) })),
  ];
  const indeks = new IndeksPredloska();
  for (const r of radovi) indeks.add(r.id, r.tekst);
  const r = indeks.check(radovi[0].tekst, "a");
  const izvor = r.sources.find((s) => s.sourceId === "b");
  assert.ok(izvor && izvor.matchedWords >= 20, JSON.stringify(r.sources));
});

test("ucestalost i prag kohorte", () => {
  const df = ucestalostOtisaka(TIJELA.map((t, i) => ({ id: `r${i}`, tekst: rad(t) })));
  assert.ok([...df.values()].some((v) => v === TIJELA.length));
  assert.equal(pragUcestalosti(6), 3);
  assert.equal(pragUcestalosti(100), 10);
  assert.ok(PREDLOZAK_FRAZE.length >= 15);
});

test("brisanje iz indeksa predloska", () => {
  const indeks = new IndeksPredloska();
  indeks.add("a", rad(TIJELA[0]));
  indeks.add("b", rad(TIJELA[0]));
  assert.ok(indeks.check(rad(TIJELA[0]), "a").similarityPercent > 50);
  indeks.remove("b");
  assert.equal(indeks.velicina, 1);
  assert.equal(indeks.check(rad(TIJELA[0]), "a").similarityPercent, 0);
});

test("prag za ustanovu iz raspodjele kohorte", () => {
  const mali = pragZaUstanovu([0, 1, 2]);
  assert.ok(mali.napomena.includes("Premalo"));
  const veliki = pragZaUstanovu(Array.from({ length: 40 }, (_, i) => i / 10));
  assert.equal(veliki.dokumenata, 40);
  assert.ok(veliki.preporuceniPragZaPregled >= 5);
  assert.ok(veliki.max > veliki.p95);
});

test("otisak preko uklonjenog naslova ne spaja predlozak i naslov rada", () => {
  const a = rad("Utjecaj klime na prinose kukuruza u Slavoniji tijekom sušnih ljeta i mogućnosti navodnjavanja velikih oraničnih površina u istočnom dijelu zemlje kroz sljedeće desetljeće razvoja poljoprivrede.");
  const b = rad("Utjecaj klime na zdravlje starijih osoba u gradovima tijekom toplinskih valova i uloga zelenih površina u smanjenju temperature zraka u gusto naseljenim četvrtima velikih gradova.");
  const radovi = [a, b, ...TIJELA.slice(2).map((t) => rad(t))];
  const indeks = new IndeksPredloska();
  radovi.forEach((tekst, i) => indeks.add(`r${i}`, tekst));
  const r = indeks.check(a, "r0");
  assert.equal(r.similarityPercent, 0, JSON.stringify(r.matches));
});
