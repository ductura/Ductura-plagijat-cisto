import test from "node:test";
import assert from "node:assert/strict";
import { navodnici, popisLiterature } from "../src/navodi.ts";
import { postotak, provjeriPodudarnost, ZbirkaUMemoriji, type OpcijeProvjere } from "../src/provjera.ts";

const I = "Građani srednje velikih gradova sve rjeđe koriste autobus za svakodnevne odlaske na posao";
const J = "Vlaga i hrđa na površini uzrokuju poroznost zavara te bitno smanjuju njegovu ukupnu čvrstoću";
const UVOD = "Tema je izabrana nakon razgovora s nekoliko poznanika koji svaki dan putuju iz okolice u središte.";
const KRAJ = "Ostatak poglavlja opisuje kako smo birali sugovornike i zašto smo odustali od upitnika.";
const zbirka = new ZbirkaUMemoriji([
  { id: "I", vrsta: "izvor", tekst: I + "." },
  { id: "J", vrsta: "izvor", tekst: J + "." },
]);
const p = (t: string, o?: OpcijeProvjere, z = zbirka) => provjeriPodudarnost(`${UVOD} ${t} ${KRAJ}`, z, o);
const kat = (t: string, o?: OpcijeProvjere) => p(t, o).podudaranja.map((x) => x.kategorija);

test("raspon pokazuje cijeli preuzeti odlomak, i bez dijakritika", () => {
  const rad = `${UVOD} ${I.replace(/đ/g, "d").replace(/č/g, "c")}. ${KRAJ}`;
  const [n, ...ostalo] = provjeriPodudarnost(rad, zbirka).podudaranja;
  assert.equal(ostalo.length, 0);
  assert.equal(rad.slice(n.pocetak, n.kraj), I.replace(/đ/g, "d").replace(/č/g, "c"));
  assert.deepEqual(n.uIzvoru, { od: 0, do: 13 });
});

const UREDNI = [
  `„${I}.” (Horvat, 2020: 12)`, `„${I}“ (Horvat i Perić 2020, str. 12).`, `»${I}« [3].`, `"${I}" [3, 5-7].`,
  `Horvat (2020: 12) piše: „${I}.”`, `„${I}.”¹² Slijedi objašnjenje.`, `„${I}” (isto, str. 5).`,
  `“${I}” (usp. Horvat, 2020a).`,
];
for (const t of UREDNI) test(`uredan citat: ${t.replace(I, "…")}`, () => {
  assert.deepEqual(kat(t), ["correctly-cited"]);
  assert.equal(p(t).postotak, 0);
  assert.equal(p(t).poKategoriji["correctly-cited"], 13);
});

test("navod bez navodnika, navodnici bez navoda i ni jedno ni drugo", () => {
  assert.deepEqual(kat(`${I} (Horvat, 2020).`), ["cited-without-quotes"]);
  assert.deepEqual(kat(`Prema Horvatu (2020), ${I}.`), ["cited-without-quotes"]);
  assert.deepEqual(kat(`„${I}.” To je opće poznato.`), ["uncited"]);
  assert.equal(p(`„${I}.” To je opće poznato.`).podudaranja[0].uNavodnicima, true);
  assert.deepEqual(kat(`${I}.`), ["uncited"]);
});

test("navod uz drugu recenicu ne pokriva odlomak", () => {
  assert.deepEqual(kat(`${I}. Druge gradove opisuje netko drugi (Perić, 2011).`), ["uncited"]);
  assert.deepEqual(kat(`Druge gradove opisuje netko drugi (Perić, 2011). ${I}.`), ["uncited"]);
});

test("zagrada s godinom bez autora nije navod", () => {
  assert.deepEqual(kat(`${I} (mjereno od 2010. do 2015. godine).`), ["uncited"]);
});

test("navodnici oko nekoliko rijeci ne pokrivaju cijeli odlomak", () => {
  const t = I.replace("sve rjeđe koriste", "„sve rjeđe koriste”") + ".";
  assert.deepEqual(kat(t), ["uncited"]);
  const pola = I.replace("Građani srednje velikih gradova sve rjeđe", "„Građani srednje velikih gradova sve rjeđe” (Horvat, 2020)");
  assert.deepEqual(kat(pola), ["correctly-cited", "cited-without-quotes"], "umetnut navod ne prekida odlomak");
});

test("blok-citat ne trazi navodnike", () => {
  const blok = `\n\n    ${I.replace(" sve ", "\n    sve ")}\n    (Horvat, 2020: 12)\n\n`;
  assert.deepEqual(kat(blok), ["correctly-cited"]);
  assert.deepEqual(kat(blok.replace("(Horvat, 2020: 12)", "")), ["uncited"]);
  const rad = `${UVOD}\n${I} (Horvat, 2020: 12)\n${KRAJ}`;
  const od = rad.indexOf(I);
  const n = provjeriPodudarnost(rad, zbirka, { blokCitati: [[od, od + I.length + 20]] });
  assert.equal(n.podudaranja[0].kategorija, "correctly-cited");
});

test("popis literature izlazi iz nazivnika, tekst ispod naslova Izvori ne", () => {
  const popis = "\nLiteratura\nHorvat, A. (2020). Naslov. Zagreb.\nPerić, B. (2011). Drugi naslov. Split.\n";
  const r = p(popis.trimEnd() + "\nPrilozi\n");
  assert.equal(r.izuzeto.literatura, 12);
  const zaobilazenje = provjeriPodudarnost(`Izvori\n${UVOD} ${I}. ${KRAJ}`, zbirka);
  assert.equal(zaobilazenje.izuzeto.literatura, 0);
  assert.equal(zaobilazenje.podudarneRijeci, 13);
  assert.deepEqual(popisLiterature("Literatura\nHorvat, A. (2020). Naslov.\nZaključak\nTekst"), [[0, 10], [11, 37]]);
  assert.deepEqual(popisLiterature("Literatura\nTekst bez izvora."), []);
});

test("u poglavlju Izvori izlaze samo stavke, a prepisani odlomci s godinom ostaju", () => {
  const o = [`Promet je 2019. godine bio rjeđi nego danas. ${I}.`, `${J}. To je potvrdilo i mjerenje iz 2021. godine u luci.`];
  const lit = ["Horvat, A. (2020). Prometne navike u srednje velikim gradovima. Zagreb: Naklada.", "Zakon o cestama, NN 84/11.", "Državni zavod za statistiku. 2021. Popis stanovništva.", "[4] A. Kovač, „Zavari”, Strojarstvo, 2018."];
  const c = (t: string) => provjeriPodudarnost(`${UVOD}\n\nIzvori\n\n${t}`, zbirka);
  for (const iza of ["Zaključak", "Rasprava"]) {
    const r = c(`${o.join("\n\n")}\n\n${iza}\n\n${KRAJ}`);
    assert.deepEqual([r.izuzeto.literatura, r.podudarneRijeci], [0, 27], iza);
  }
  const r = c([lit[0], o[0], lit[1], lit[2], o[1], lit[3]].join("\n\n"));
  assert.equal(r.podudarneRijeci, 27, "i kad su odlomci umetnuti u pravi popis");
  assert.equal(r.izuzeto.mjesta.length, 5);
  assert.equal(c(lit.join("\n\n")).podudarneRijeci, 0);
});

test("stavka prelomljena u dva odlomka izlazi cijela, a neprepoznat redak ostaje u usporedbi", () => {
  const t = "Literatura\n\nHorvat, A. (2020). Prometne navike u srednje velikim gradovima i\n\nnjihov utjecaj na javni prijevoz. Zagreb: Naklada.\n\nPerić, B. (2011). Drugi naslov. Split.\n\nInterni zapisnici udruge.";
  assert.equal(popisLiterature(t).at(-1)![1], t.indexOf("\n\nInterni"));
  assert.equal(provjeriPodudarnost(`${UVOD}\n\n${t}`, zbirka).brojeneRijeci, 19);
});

test("prepisana recenica ne izlazi iz usporedbe u devet provjerenih oblika", () => {
  const pravi = ["Horvat, A. (2020). Prometne navike u srednje velikim gradovima. Zagreb: Naklada.", "Perić, B. (2011). Drugi naslov. Split.", "Državni zavod za statistiku (2021). Popis stanovništva. https://primjer.invalid/popis"];
  const recenica = "Mladi koji prate lokalne vijesti češće izlaze na izbore nego oni koji ih ne prate";
  const oblici = [`${recenica}.`, `${recenica}, 2019.`, `${recenica} 2019.`, `${recenica} (2019).`, `${recenica}. https://primjer.invalid/a`, `${recenica} (NN 12/20).`,
    `Zagreb, Split i Rijeka pokazuju da ${recenica.toLowerCase()} od 2019.`, `A. Horvat tvrdi da ${recenica.toLowerCase()}, 2019.`, recenica.toLowerCase()];
  for (const o of oblici) {
    const t = `${UVOD}\n\nIzvori\n\n${[...pravi, o].join("\n\n")}`;
    const mjesta = popisLiterature(t).map(([a, b]) => t.slice(a, b));
    assert.deepEqual(mjesta, ["Izvori", ...pravi], o);
  }
});

test("izuzeta mjesta imaju vrstu i pokrivaju svaku izuzetu rijec", () => {
  const t = `Tema ovog rada je promet u gradu. ${UVOD}\n\nLiteratura\n\nHorvat, A. (2020). Naslov. Zagreb.`;
  const r = provjeriPodudarnost(t, zbirka, { predlosci: ["Tema ovog rada je promet u gradu."] });
  const broj = (v: string) => r.izuzeto.mjesta.filter((m) => m.vrsta === v).reduce((n, m) => n + t.slice(m.pocetak, m.kraj).match(/[\p{L}\p{N}]+/gu)!.length, 0);
  assert.deepEqual([broj("literatura"), broj("predlozak")], [r.izuzeto.literatura, r.izuzeto.predlozak]);
  assert.ok(r.izuzeto.predlozak >= 7);
});

test("uvlaka prvog retka nije blok-citat, a uvucen zaseban odlomak s izvorom jest", () => {
  const odlomak = (x: string) => `\t${x}, što su autori zatim provjerili na još nekoliko primjera iz prakse u drugim sredinama (2020).`;
  const niz = provjeriPodudarnost(`${UVOD}\n${odlomak(I)}\n${odlomak(J)}\n${KRAJ}`, zbirka);
  assert.deepEqual([...new Set(niz.podudaranja.map((x) => x.kategorija))], ["cited-without-quotes"]);
  const razmaknuto = provjeriPodudarnost(`${UVOD}\n\n${odlomak(I)}\n\n${odlomak(J)}\n\n${KRAJ}`, zbirka);
  assert.equal(razmaknuto.podudarneRijeci, 27, "uvlaka koju ima cijeli rad");
  const dug = (UVOD + " " + KRAJ).repeat(2), jedan = provjeriPodudarnost(`${Array(6).fill(dug).join("\n\n")}\n\n${odlomak(I)}\n\n${dug}`, zbirka);
  assert.deepEqual(jedan.podudaranja.map((x) => x.kategorija), ["correctly-cited"]);
});

test("znak za inc ne otvara ni ne zatvara citat", () => {
  assert.deepEqual(kat(`Zaslon ima 5" ${I} od 7" (Horvat, 2020).`), ["cited-without-quotes"]);
  assert.deepEqual(kat(`Piše "${I}" (Horvat, 2020).`), ["correctly-cited"]);
});

test("nezatvoreni navodnici i dugi razmaci ne usporavaju provjeru", () => {
  for (const t of ["„a ".repeat(60_000), "»a „a \"a ".repeat(20_000), "\t".repeat(100_000), " ".repeat(100_000) + "x", "Literatura\n" + " \n".repeat(50_000) + "x"]) {
    // Vrijeme procesora, ne sat: zauzeto racunalo ne smije oboriti test.
    const od = process.cpuUsage();
    navodnici(t); provjeriPodudarnost(t, zbirka);
    const ms = Math.round(process.cpuUsage(od).user / 1000);
    assert.ok(ms < 2000, `${JSON.stringify(t.slice(0, 12))} ${ms} ms`);
  }
});

test("dva izvora u istom radu, rijeci se zbrajaju jednom", () => {
  const z = new ZbirkaUMemoriji([
    { id: "A", vrsta: "izvor", tekst: I }, { id: "B", vrsta: "izvor", tekst: I }, { id: "J", vrsta: "izvor", tekst: J },
  ]);
  const r = p(`${I}. ${J}.`, undefined, z);
  assert.deepEqual(r.izvori.map((x) => [x.izvorId, x.rijeci]), [["J", 14], ["A", 13], ["B", 13]]);
  assert.equal(r.podudarneRijeci, 27);
  assert.equal(r.postotak, postotak(27, r.brojeneRijeci));
});

test("vlastiti raniji rad je zasebna kategorija, drugi izvor ima prednost", () => {
  const raniji = new ZbirkaUMemoriji([{ id: "R", vrsta: "vlastiti-raniji", tekst: I }]);
  assert.equal(p(I, undefined, raniji).poKategoriji["own-earlier"], 13);
  raniji.dodaj({ id: "I", vrsta: "izvor", tekst: I });
  const r = p(I, undefined, raniji);
  assert.deepEqual([r.poKategoriji["own-earlier"], r.poKategoriji.uncited], [0, 13]);
});

test("predlozak zadatka i uobicajene fraze ne broje se", () => {
  const r = p(`${I}.`, { predlosci: [`Zadatak: ${I}.`] });
  assert.equal(r.podudaranja.length, 0);
  assert.equal(r.izuzeto.predlozak, 13);
  const fraza = "istraživanje je provedeno u skladu s etičkim načelima";
  const z = new ZbirkaUMemoriji([{ id: "F", vrsta: "izvor", tekst: `Naše ${fraza} struke` }]);
  assert.equal(p(`Ovo ${fraza} koja vrijede.`, undefined, z).podudaranja.length, 0);
});

test("prekratak ili prazan rad nije provjeren, nema postotak", () => {
  for (const t of ["", "  \n", I.split(" ").slice(0, 7).join(" ")]) {
    const r = provjeriPodudarnost(t, zbirka);
    assert.deepEqual([r.stanje, r.razlog, r.postotak], ["nije-provjeren", "premalo-teksta", null]);
  }
  assert.equal(provjeriPodudarnost(I, zbirka).postotak, 100);
});

test("7 zajednickih rijeci nije podudaranje, 8 jest; granica je postavka", () => {
  const w = I.split(" ");
  assert.equal(p(w.slice(0, 7).join(" ")).podudaranja.length, 0);
  assert.equal(p(w.slice(0, 8).join(" ")).podudaranja.length, 1);
  assert.equal(p(w.slice(0, 7).join(" "), { najmanjeRijeci: 6 }).podudaranja.length, 1);
});

test("isti ulaz daje isti izvjestaj, bez teksta izvora", () => {
  const a = p(`${I}. ${J}.`), b = p(`${I}. ${J}.`);
  assert.deepEqual(a, b);
  assert.doesNotMatch(JSON.stringify(a), /Građani|autobus/);
});

test("zaokruzivanje ne skriva mala podudaranja", () => {
  assert.deepEqual([postotak(1, 100000), postotak(0, 10), postotak(9999, 10000), postotak(10, 10)], [0.1, 0, 99.9, 100]);
});

test("nezatvoren navodnik vrijedi najdalje do kraja odlomka", () => {
  assert.deepEqual(navodnici("„bez kraja\n\nnovi odlomak”"), []);
});

test("ponavljanje istog niza u izvoru ne umnaza podudaranja, i brzo je", () => {
  const z = new ZbirkaUMemoriji([{ id: "P", vrsta: "izvor", tekst: (I + ". ").repeat(100) }]);
  const od = performance.now();
  const r = p((I + ". ").repeat(100), undefined, z);
  assert.equal(r.podudarneRijeci, 1300);
  assert.ok(r.podudaranja.length <= 10);
  assert.ok(performance.now() - od < 3000);
});

// Manje izmjene: primjeri iz dev dijela mjernog skupa.
const O = "Obitelji višeg imovinskog stanja troše na dodatnu nastavu gotovo četiri puta više od ostalih.";
const zo = new ZbirkaUMemoriji([{ id: "O", vrsta: "izvor", tekst: O }]);
const izmijenjeno: [string, string][] = [
  ["zamijenjene rijeci", "Obitelji višeg imovinskog stanja troše na dopunsku nastavu oko četiri puta više od ostalih."],
  ["drugi padez i broj", "Obitelj višeg imovinskog stanja troši na dodatnu nastavu gotovo četiri puta više od ostalih."],
  ["umetnute rijeci", "Obitelji višeg imovinskog stanja danas troše na dodatnu nastavu čak i gotovo četiri puta više od ostalih."],
];
for (const [naziv, t] of izmijenjeno) test(`manja izmjena: ${naziv}`, () => {
  const rad = `${UVOD} ${t} ${KRAJ}`;
  const r = provjeriPodudarnost(rad, zo);
  assert.equal(r.podudaranja.length, 1);
  const n = r.podudaranja[0];
  assert.equal(rad.slice(n.pocetak, n.kraj), t.slice(0, -1));
  assert.deepEqual(n.uIzvoru, { od: 0, do: 14 });
});

test("promijenjena rijec vidi se u odlomku, ali se ne broji", () => {
  const t = izmijenjeno[2][1];
  const n = provjeriPodudarnost(t, zo).podudaranja[0];
  const jednako = n.jednako.map(([a, b]) => t.slice(a, b)).join(" ");
  assert.doesNotMatch(jednako, /danas/);
  assert.match(jednako, /troše na dodatnu nastavu/);
  assert.equal(n.rijeci, jednako.split(" ").length);
});

test("ista tema drugim rijecima i isti izrazi drugim redom nisu podudaranje", () => {
  for (const t of [
    "Za instrukcije imućniji roditelji izdvajaju višestruko više novca nego roditelji s nižim primanjima u istom gradu.",
    "Ostalih četiri puta više nastavu dodatnu troše stanja imovinskog višeg obitelji, gotovo na od danas i ovdje.",
  ]) assert.equal(provjeriPodudarnost(t, zo).podudaranja.length, 0, t);
});

test("kvadratni metar i kemijska oznaka nisu navod izvora", () => {
  assert.deepEqual(kat(`${I} na 20 m² po stanovniku.`), ["uncited"]);
  assert.deepEqual(kat(`${I} po stanovniku².`), ["cited-without-quotes"]);
});
