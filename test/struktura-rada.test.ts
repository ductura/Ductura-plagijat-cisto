import { test } from "node:test";
import assert from "node:assert/strict";
import {
  izvuciKostur, otisakStrukture, usporediKosture, usporediSKohortom,
  usporediStrukturu, tekstIzvjestajaStrukture, znackeNaslova,
} from "../src/struktura-rada.ts";

// Ogledni rad: odjeljci zadane duljine, odlomci s oznakama tvrdnji,
// sidrima (brojevi, imena) i citatima. Punilo se mijenja po sjemenu,
// pa prepisan kostur nema zajednickih recenica s izvornikom.
const punilo = (n: number, sjeme: number) =>
  Array.from({ length: n }, (_, i) => `pojam${sjeme}stavka${i % 41}`).join(" ");

interface OdjeljakSpec {
  naslov: string;
  rijeci: number;
  odlomci: { oznaka: string; sidro: string; citat?: string }[];
  slika?: boolean;
  tablica?: boolean;
}

function sastavi(odjeljci: OdjeljakSpec[], sjeme: number): string {
  const dijelovi: string[] = [];
  for (const o of odjeljci) {
    dijelovi.push(`## ${o.naslov}\n`);
    const poOdlomku = Math.max(20, Math.floor(o.rijeci / o.odlomci.length));
    o.odlomci.forEach((odl, i) => {
      dijelovi.push(
        `${odl.oznaka} ${odl.sidro}. ${punilo(poOdlomku, sjeme + i)}` +
        `${odl.citat ? ` (${odl.citat})` : ""}.\n`);
      if (o.slika && i === 0) dijelovi.push("Slika 1. Prikaz vrijednosti\n");
      if (o.tablica && i === 1) dijelovi.push("Tablica 1. Usporedba vrijednosti\n");
    });
  }
  return dijelovi.join("\n");
}

const IZVOR: OdjeljakSpec[] = [
  { naslov: "Uvod", rijeci: 120, odlomci: [
    { oznaka: "Podaci pokazuju da je udio", sidro: "42 posto u Zagrebu", citat: "Horvat, 2020" },
    { oznaka: "Na primjer, skola biljezi", sidro: "17 posto rasta u Splitu", citat: "Kovac, 2021" },
  ] },
  { naslov: "Digitalni alati i povratna informacija ucenicima", rijeci: 420, slika: true, odlomci: [
    { oznaka: "Podaci pokazuju da povratna informacija podize ocjene za", sidro: "13 posto u Rijeci", citat: "Novak, 2019" },
    { oznaka: "Na primjer, razred ima", sidro: "28 ucenika i 6 tableta", citat: "Babic, 2022" },
    { oznaka: "Medutim, kriticari upozoravaju na trosak od", sidro: "900 eura po ucionici", citat: "Maric, 2018" },
    { oznaka: "U usporedbi s ranijom godinom, udio je", sidro: "55 posto u Osijeku", citat: "Juric, 2023" },
  ] },
  { naslov: "Vecernje navike ucenja i umor", rijeci: 260, tablica: true, odlomci: [
    { oznaka: "Rezultati pokazuju da ucenje poslije", sidro: "22 sata smanjuje pamcenje za 19 posto", citat: "Peric, 2020" },
    { oznaka: "Na primjer, ucenik u Zadru uci", sidro: "3 sata prije ispita", citat: "Kovac, 2021" },
    { oznaka: "Ogranicenje istrazivanja je uzorak od", sidro: "64 ispitanika iz jedne skole", citat: "Novak, 2019" },
  ] },
  { naslov: "Troskovi opreme u ruralnim skolama", rijeci: 200, odlomci: [
    { oznaka: "Podaci pokazuju da oprema kosta", sidro: "4500 eura u Varazdinu", citat: "Maric, 2018" },
    { oznaka: "Preporucuje se ulaganje od", sidro: "1200 eura godisnje u Karlovcu", citat: "Babic, 2022" },
  ] },
  { naslov: "Zakljucak", rijeci: 100, odlomci: [
    { oznaka: "Zakljucno, udio od", sidro: "42 posto ostaje kljucan nalaz", citat: "Horvat, 2020" },
  ] },
];

const PREPISAN: OdjeljakSpec[] = [
  { naslov: "Uvod", rijeci: 130, odlomci: IZVOR[0].odlomci },
  { naslov: "Povratna informacija kroz digitalne alate", rijeci: 400, slika: true, odlomci: IZVOR[1].odlomci },
  { naslov: "Umor i vecernje ucenje", rijeci: 250, tablica: true, odlomci: IZVOR[2].odlomci },
  { naslov: "Oprema i troskovi ruralnih skola", rijeci: 210, odlomci: IZVOR[3].odlomci },
  { naslov: "Zakljucak", rijeci: 95, odlomci: IZVOR[4].odlomci },
];

const POSTEN: OdjeljakSpec[] = [
  { naslov: "Uvod", rijeci: 300, odlomci: [
    { oznaka: "Podaci pokazuju da je udio", sidro: "8 posto u Puli", citat: "Horvat, 2020" },
    { oznaka: "Tvrdnja rada odnosi se na", sidro: "knjiznice u Dalmaciji", citat: "Simek, 2017" },
  ] },
  { naslov: "Povijest knjiznica u Dalmaciji", rijeci: 180, odlomci: [
    { oznaka: "Na primjer, arhiv cuva", sidro: "1200 svezaka iz Sibenika", citat: "Simek, 2017" },
    { oznaka: "U usporedbi s obalom, zaledje ima", sidro: "4 knjiznice manje", citat: "Vukic, 2016" },
    { oznaka: "Medutim, kriticari upozoravaju na", sidro: "nedostatak prostora u Zadru" },
  ] },
  { naslov: "Citateljske navike umirovljenika", rijeci: 380, odlomci: [
    { oznaka: "Rezultati pokazuju da umirovljenici citaju", sidro: "2 knjige mjesecno u Dubrovniku", citat: "Vukic, 2016" },
    { oznaka: "Ogranicenje istrazivanja je uzorak od", sidro: "31 ispitanika iz Dakovu" },
    { oznaka: "Preporucuje se program od", sidro: "6 radionica u Vukovaru", citat: "Simek, 2017" },
  ] },
  { naslov: "Zakljucak", rijeci: 240, odlomci: [
    { oznaka: "Zakljucno, knjiznice trebaju", sidro: "nove prostore u Gospiću" },
  ] },
];

test("kostur: naslovi, omjeri, citati, slike, tablice, tvrdnje", () => {
  const k = izvuciKostur(sastavi(IZVOR, 1));
  assert.equal(k.odjeljci.length, 5);
  assert.ok(k.ukupnoRijeci > 1000);
  const zbroj = k.odjeljci.reduce((z, o) => z + o.udio, 0);
  assert.ok(Math.abs(zbroj - 1) < 0.02, `zbroj udjela ${zbroj}`);
  assert.equal(k.slike.length, 1);
  assert.equal(k.tablice.length, 1);
  assert.ok(k.citatiNiz.length >= 6);
  assert.ok(k.tvrdnjeNiz.includes("dokaz"));
  assert.ok(k.tvrdnjeNiz.includes("protuargument"));
  assert.ok(k.sidraPoOdlomku.flat().length > 10);
});

test("standardni dijelovi i literatura iskljuceni iz tijela", () => {
  const tekst = sastavi(IZVOR, 1) +
    "\n## Zahvale\n\nHvala mentoru na pomoci tijekom izrade rada i savjetima.\n" +
    "\n## Literatura\n\nHorvat, I. (2020). Digitalni alati u nastavi. Zagreb: Naklada.\n" +
    "Kovac, M. (2021). Navike ucenja. Casopis, 4(1), 10-20.\n";
  const k = izvuciKostur(tekst);
  assert.ok(k.iskljuceniStandardni.includes("Zahvale"));
  assert.ok(k.iskljuceniStandardni.includes("Literatura"));
  const r = usporediStrukturu(tekst, sastavi(POSTEN, 7));
  assert.ok(r.iskljuceno.some((i) => i.includes("Literatura")));
});

test("prepisan kostur uz preformuliranje je visoka razina, dva jaka signala", () => {
  const r = usporediStrukturu(sastavi(IZVOR, 1), sastavi(PREPISAN, 50));
  assert.equal(r.razina, "visoka", JSON.stringify(r.signali, null, 2));
  assert.ok(r.jakiSignali.length >= 2);
});

test("posten rad istog predloska nije visoka ni srednja", () => {
  const r = usporediStrukturu(sastavi(IZVOR, 1), sastavi(POSTEN, 7));
  assert.equal(r.razina, "niska", JSON.stringify(r.signali, null, 2));
});

test("samo prepisani naslovi nisu visoka razina", () => {
  const samoNaslovi: OdjeljakSpec[] = PREPISAN.map((o, i) => ({
    ...o,
    rijeci: [350, 150, 420, 130, 300][i],
    slika: false, tablica: false,
    odlomci: POSTEN[Math.min(i, 3)].odlomci.map((odl) => ({ ...odl, citat: undefined })),
  }));
  const r = usporediStrukturu(sastavi(IZVOR, 1), sastavi(samoNaslovi, 80));
  assert.notEqual(r.razina, "visoka", JSON.stringify(r.signali, null, 2));
  assert.ok(r.jakiSignali.length <= 1);
});

test("samo isti citati i prilozi nisu visoka razina", () => {
  const samoCitati: OdjeljakSpec[] = POSTEN.map((o) => ({ ...o }));
  samoCitati[1] = { ...samoCitati[1], slika: true, odlomci: IZVOR[1].odlomci.map((odl) => ({ oznaka: "Tvrdnja bez oznake o temi", sidro: "opcenito razmatranje gradiva", citat: odl.citat })) };
  samoCitati[2] = { ...samoCitati[2], tablica: true, odlomci: IZVOR[2].odlomci.map((odl) => ({ oznaka: "Tvrdnja bez oznake o temi", sidro: "opcenito razmatranje gradiva", citat: odl.citat })) };
  const r = usporediStrukturu(sastavi(IZVOR, 1), sastavi(samoCitati, 90));
  assert.notEqual(r.razina, "visoka", JSON.stringify(r.signali, null, 2));
});

test("prijevod: engleski naslovi i oznake, ista sidra i citati", () => {
  const preveden: OdjeljakSpec[] = [
    { naslov: "Introduction", rijeci: 125, odlomci: [
      { oznaka: "Data show that the share is", sidro: "42 posto in Zagreb", citat: "Horvat, 2020" },
      { oznaka: "For example, a school records", sidro: "17 posto growth in Split", citat: "Kovac, 2021" },
    ] },
    { naslov: "Digital technology and feedback for students", rijeci: 410, slika: true, odlomci: [
      { oznaka: "Results show that feedback raises grades by", sidro: "13 posto in Rijeka", citat: "Novak, 2019" },
      { oznaka: "For example, a class has", sidro: "28 students and 6 tablets", citat: "Babic, 2022" },
      { oznaka: "However, critics argue about a cost of", sidro: "900 euros per classroom", citat: "Maric, 2018" },
      { oznaka: "Compared with the previous year, the share is", sidro: "55 posto in Osijek", citat: "Juric, 2023" },
    ] },
    { naslov: "Evening learning habits and fatigue", rijeci: 255, tablica: true, odlomci: [
      { oznaka: "Findings show that learning after", sidro: "22 hours reduces memory by 19 posto", citat: "Peric, 2020" },
      { oznaka: "For example, a student in Zadar studies", sidro: "3 hours before the exam", citat: "Kovac, 2021" },
      { oznaka: "Limitation of the study is a sample of", sidro: "64 participants from one school", citat: "Novak, 2019" },
    ] },
    { naslov: "Equipment costs in rural schools", rijeci: 205, odlomci: [
      { oznaka: "Data show that equipment costs", sidro: "4500 euros in Varazdin", citat: "Maric, 2018" },
      { oznaka: "It is recommended to invest", sidro: "1200 euros yearly in Karlovac", citat: "Babic, 2022" },
    ] },
    { naslov: "Conclusion", rijeci: 98, odlomci: [
      { oznaka: "In conclusion, the share of", sidro: "42 posto remains the key finding", citat: "Horvat, 2020" },
    ] },
  ];
  // Napomena: sidra s rijecju posto zadrzana su da ogledni prijevod
  // zadrzi brojeve; imena gradova i citati nose signal.
  const r = usporediStrukturu(sastavi(IZVOR, 1), sastavi(preveden, 60));
  assert.equal(r.razina, "visoka", JSON.stringify(r.signali, null, 2));
});

test("znacke naslova: prijevod i padezi daju iste znacke", () => {
  const hr = new Set(znackeNaslova("Utjecaj digitalnih alata na ucenje studenata"));
  const en = new Set(znackeNaslova("Impact of digital technology on student learning"));
  const zajednicke = [...hr].filter((z) => en.has(z));
  assert.ok(zajednicke.length >= 3, `zajednicke ${zajednicke.length}`);
});

test("predlozak kolegija iskljucuje zadane naslove", () => {
  const r = usporediStrukturu(sastavi(IZVOR, 1), sastavi(PREPISAN, 50), {
    predlozakNaslovi: [
      "Digitalni alati i povratna informacija ucenicima",
      "Povratna informacija kroz digitalne alate",
      "Vecernje navike ucenja i umor",
      "Umor i vecernje ucenje",
      "Troskovi opreme u ruralnim skolama",
      "Oprema i troskovi ruralnih skola",
    ],
  });
  const naslovi = r.signali.find((s) => s.naziv === "naslovi");
  assert.equal(naslovi?.dostupan, false);
  assert.ok(r.iskljuceno.some((i) => i.includes("predloska")));
});

test("kohorta: obvezna literatura ne dize razinu", () => {
  // Sest radova istog kolegija dijele iste cetiri obvezna citata.
  const kohorta = Array.from({ length: 6 }, (_, i) => {
    const spec: OdjeljakSpec[] = POSTEN.map((o, j) => ({
      ...o,
      naslov: j === 1 ? `Tema kolegija broj ${i} i knjiznice` : o.naslov,
      odlomci: o.odlomci.map((odl, k) => ({
        ...odl,
        sidro: `${odl.sidro} varijanta ${i}${k}`,
        citat: ["Horvat, 2020", "Kovac, 2021", "Novak, 2019", "Babic, 2022"][k % 4],
      })),
    }));
    return { id: `rad${i}`, kostur: izvuciKostur(sastavi(spec, 100 + i)) };
  });
  const cilj = kohorta[0].kostur;
  const rezultati = usporediSKohortom(cilj, kohorta, { iskljuciId: "rad0" });
  assert.equal(rezultati.length, 5);
  for (const { izvjestaj } of rezultati) {
    assert.notEqual(izvjestaj.razina, "visoka",
      JSON.stringify(izvjestaj.signali, null, 2));
  }
});

test("kohorta: prepisan rad odskace od postenih", () => {
  const posteni = Array.from({ length: 6 }, (_, i) => ({
    id: `posten${i}`,
    kostur: izvuciKostur(sastavi(POSTEN.map((o) => ({
      ...o,
      odlomci: o.odlomci.map((odl, k) => ({ ...odl, sidro: `${odl.sidro} zapis ${i}${k}` })),
    })), 200 + i)),
  }));
  const izvor = { id: "izvor", kostur: izvuciKostur(sastavi(IZVOR, 1)) };
  const prepisan = izvuciKostur(sastavi(PREPISAN, 50));
  const rezultati = usporediSKohortom(prepisan, [...posteni, izvor]);
  assert.equal(rezultati[0].id, "izvor");
  assert.equal(rezultati[0].izvjestaj.razina, "visoka",
    JSON.stringify(rezultati[0].izvjestaj.signali, null, 2));
});

test("premalo strukture nije dokaz izvornosti", () => {
  const r = usporediStrukturu("Uvod\n\nKratak tekst bez strukture i odlomaka.",
    sastavi(IZVOR, 1));
  assert.equal(r.dovoljnoStrukture, false);
  assert.equal(r.razina, "niska");
  assert.ok(r.napomena.includes("nije dostupan"));
});

test("otisak strukture nema naslova ni teksta", () => {
  const k = izvuciKostur(sastavi(IZVOR, 1));
  const otisak = otisakStrukture(k);
  const zapis = JSON.stringify(otisak);
  assert.ok(!zapis.includes("Digitalni"));
  assert.ok(!zapis.includes("pojam1stavka"));
  assert.ok(!zapis.includes("Horvat"));
  // Usporedba radi i na otiscima.
  const r = usporediKosture(otisak, otisakStrukture(izvuciKostur(sastavi(PREPISAN, 50))));
  assert.equal(r.razina, "visoka");
});

test("brojcani citati ne usporedjuju se medju radovima", () => {
  const a = sastavi(IZVOR, 1).replace(/\([A-Z][a-z]+, \d{4}\)/g, "[3]");
  const b = sastavi(POSTEN, 7).replace(/\([A-Z][a-z]+, \d{4}\)/g, "[3]");
  const ka = izvuciKostur(a), kb = izvuciKostur(b);
  assert.equal(ka.citatiNiz.length, 0);
  assert.equal(kb.citatiNiz.length, 0);
  assert.ok(ka.odjeljci[0].brojCitata > 0);
});

test("numerirani naslovi i naslov rada", () => {
  const tekst = `# Naslov rada o digitalnim alatima\n\n## 1. Uvod\n\n${punilo(80, 3)}.\n\n## 2. Navike ucenja studenata\n\n${punilo(160, 4)}.\n\n## 3. Troskovi opreme skola\n\n${punilo(120, 5)}.\n\n## 4. Zakljucak\n\n${punilo(60, 6)}.\n`;
  const k = izvuciKostur(tekst);
  const naslovi = k.odjeljci.map((o) => o.naslov);
  assert.ok(!naslovi.some((n) => n.includes("Naslov rada")), naslovi.join("|"));
  assert.ok(naslovi.some((n) => n.includes("Navike")));
});

test("izvjestaj: bez ocjene krivnje i bez AI postotka", () => {
  const r = usporediStrukturu(sastavi(IZVOR, 1), sastavi(PREPISAN, 50));
  const tekst = tekstIzvjestajaStrukture(r);
  assert.ok(tekst.includes("nije ocjena krivnje"));
  assert.ok(!/AI postotak|kriv je|plagijat je dokazan/i.test(tekst));
  assert.ok(r.granice.length >= 4);
});

test("isti standardni naslovi sami ne daju signal naslova", () => {
  const samoStandardni = (sjeme: number) => sastavi([
    { naslov: "Uvod", rijeci: 200, odlomci: POSTEN[0].odlomci },
    { naslov: "Metodologija", rijeci: 200, odlomci: POSTEN[1].odlomci },
    { naslov: "Rezultati", rijeci: 200, odlomci: POSTEN[2].odlomci },
    { naslov: "Zakljucak", rijeci: 200, odlomci: POSTEN[3].odlomci },
  ], sjeme);
  const r = usporediStrukturu(samoStandardni(1), samoStandardni(2));
  const naslovi = r.signali.find((s) => s.naziv === "naslovi");
  assert.equal(naslovi?.dostupan, false);
  assert.notEqual(r.razina, "visoka");
});

test("premjesten redoslijed odjeljaka slabi signal naslova", () => {
  const premjesten: OdjeljakSpec[] = [
    PREPISAN[0], PREPISAN[3], PREPISAN[2], PREPISAN[1], PREPISAN[4],
  ];
  const izravno = usporediStrukturu(sastavi(IZVOR, 1), sastavi(PREPISAN, 50));
  const premjesteno = usporediStrukturu(sastavi(IZVOR, 1), sastavi(premjesten, 50));
  const ocjena = (r: typeof izravno) =>
    r.signali.find((s) => s.naziv === "naslovi")?.ocjena ?? 0;
  assert.ok(ocjena(premjesteno) < ocjena(izravno),
    `${ocjena(premjesteno)} prema ${ocjena(izravno)}`);
});

test("naslovi i omjeri sami nisu visoka razina, mogu biti predlozak", () => {
  // Isti naslovi i gotovo isti omjeri, ali druga sidra, citati i
  // tvrdnje: kao radovi iz iste serije po zadanom predlosku.
  const serija: OdjeljakSpec[] = PREPISAN.map((o, i) => ({
    ...o, slika: false, tablica: false,
    odlomci: POSTEN[Math.min(i, 3)].odlomci.map((odl) => ({ ...odl })),
  }));
  const r = usporediStrukturu(sastavi(IZVOR, 1), sastavi(serija, 120));
  assert.notEqual(r.razina, "visoka", JSON.stringify(r.signali, null, 2));
});
