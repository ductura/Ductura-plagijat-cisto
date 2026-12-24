import { test } from "node:test";
import assert from "node:assert/strict";
import {
  provjeriCitateIBibliografiju, doiImaDobarOblik, istoPrezime,
  tekstIzvjestajaCitata,
} from "../src/citati-bibliografija.ts";

const vrste = (tekst: string, opcije = {}) =>
  provjeriCitateIBibliografiju(tekst, opcije).nalazi.map((n) => n.vrsta);

const ISPRAVAN = `Digitalni alati u nastavi

Studenti češće vježbaju gradivo kad dobivaju brzu povratnu informaciju
(Horvat, 2020). Horvat i Kovač (2021) pokazuju da povratna informacija
pomaže i slabijim studentima, a novija istraživanja to potvrđuju
(Horvat i sur., 2023). Pojam „akademska čestitost“ ovdje znači pošten
rad uz navedene izvore. Kako navodi Horvat (2020, str. 5): „Vježba bez
povratne informacije rijetko mijenja navike učenja studenata tijekom
semestra i zato nastavnik mora planirati redovite provjere znanja.“

Zaključak je da alati pomažu kad su dio nastave, a ne zamjena za nju.

Literatura

Horvat, I. (2020). Digitalni alati i povratna informacija u nastavi. Zagreb: Školska knjiga.
Horvat, I. i Kovač, M. (2021). Povratna informacija slabijim studentima. Časopis za obrazovanje, 12(2), 45-61. https://doi.org/10.1234/ce.2021.45
Horvat, I., Kovač, M. i Novak, P. (2023). Redovite provjere znanja u visokom obrazovanju. Odgojne znanosti, 25(1), 10-29.`;

test("ispravan rad autor godina bez nalaza", () => {
  const r = provjeriCitateIBibliografiju(ISPRAVAN);
  assert.deepEqual(r.nalazi, [], JSON.stringify(r.nalazi, null, 2));
  assert.equal(r.sazetak.citatiUTekstu, 3);
  assert.equal(r.sazetak.stavkeBibliografije, 3);
});

test("ispravan brojčani stil bez nalaza", () => {
  const tekst = `Uvod u temu rada i pregled ranijih nalaza [1]. Metoda je
opisana u ranijem radu [2], a rezultati se slažu s pregledom [1, 3].

Popis literature

[1] Horvat I. Digitalni alati u nastavi. Časopis za obrazovanje. 2020;12(2):45-61.
[2] Kovač M. Metoda istraživanja u obrazovanju. Zagreb: Naklada; 2019.
[3] Novak P. Pregled istraživanja učenja. Odgojne znanosti. 2022;24(1):5-20.`;
  assert.deepEqual(vrste(tekst), []);
});

test("citat bez stavke i stavka bez citata", () => {
  const tekst = `Tvrdnja iz rada (Horvat, 2020) i druga tvrdnja (Babić, 2019).

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Kovač, M. (2021). Nikad citiran izvor o nastavi. Zagreb: Naklada.`;
  const v = vrste(tekst);
  assert.ok(v.includes("citat-bez-stavke"), v.join(","));
  assert.ok(v.includes("stavka-bez-citata"), v.join(","));
});

test("nema bibliografije uz citate", () => {
  const v = vrste("Tvrdnja (Horvat, 2020) bez popisa literature na kraju rada.");
  assert.ok(v.includes("nema-bibliografije"), v.join(","));
});

test("godina citata ne odgovara stavci", () => {
  const tekst = `Tvrdnja (Horvat, 2021) o alatima u nastavi.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`;
  const v = vrste(tekst);
  assert.deepEqual(v, ["godina-ne-podudara"]);
});

test("slično prezime u citatu i popisu", () => {
  const tekst = `Tvrdnja (Horvath, 2020) o alatima u nastavi.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`;
  assert.deepEqual(vrste(tekst), ["autor-ne-podudara"]);
});

test("dvosmislen citat istog autora i godine", () => {
  const tekst = `Tvrdnja (Horvat, 2020) o alatima.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Horvat, I. (2020). Provjere znanja u nastavi. Zagreb: Školska knjiga.`;
  assert.deepEqual(vrste(tekst), ["dvosmislen-citat"]);
});

test("brojčani citat izvan popisa", () => {
  const tekst = `Tvrdnja iz pregleda [7] i raniji nalaz [1].

Literatura

[1] Horvat I. Digitalni alati u nastavi. Časopis za obrazovanje. 2020;12(2):45-61.`;
  assert.deepEqual(vrste(tekst), ["citat-bez-stavke"]);
});

test("dug navod bez izvora, kratak pojam bez nalaza", () => {
  const dug = "Studenti koji redovito koriste digitalne alate postižu bolje " +
    "rezultate na ispitima jer češće vježbaju gradivo i dobivaju bržu " +
    "povratnu informaciju od nastavnika tijekom cijelog semestra nastave";
  const v = vrste(`Pojam „čestitost“ je važan. Netko je rekao: „${dug}“. Kraj.`);
  assert.deepEqual(v, ["navod-bez-izvora"]);
});

test("blok citat bez izvora", () => {
  const tekst = `Uvod u temu rada o digitalnim alatima u visokom obrazovanju.

> Studenti koji redovito koriste digitalne alate postižu bolje rezultate
> na ispitima jer češće vježbaju gradivo tijekom cijelog semestra.

Zaključak rada o alatima i nastavi u visokom obrazovanju danas.`;
  assert.deepEqual(vrste(tekst), ["navod-bez-izvora"]);
});

test("oblik DOI-ja", () => {
  assert.ok(doiImaDobarOblik("10.1234/ce.2021.45"));
  assert.ok(doiImaDobarOblik("https://doi.org/10.12345/abc-def"));
  assert.ok(!doiImaDobarOblik("10.123/abc"));
  assert.ok(!doiImaDobarOblik("10.1234"));
  assert.ok(!doiImaDobarOblik("10,1234/abc"));
  const tekst = `Tvrdnja (Horvat, 2020) o alatima.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Časopis, 1(1), 1-9. doi: 10.123/abc`;
  assert.ok(vrste(tekst).includes("doi-los-oblik"));
});

test("katalog: izvor nije pronađen, naslov i godina ne odgovaraju", () => {
  const tekst = `Tvrdnje (Horvat, 2020) i (Kovač, 2021) i (Novak, 2018).

Literatura

Horvat, I. (2020). Izmišljeni naslov o nečem drugom. Časopis, 1(1), 1-9. https://doi.org/10.1234/pravi.1
Kovač, M. (2021). Rad koji ne postoji nigdje. Časopis, 2(1), 1-9. https://doi.org/10.9999/nepostojeci.7
Novak, P. (2018). Provjere znanja u nastavi. Časopis, 3(1), 1-9. https://doi.org/10.1234/provjere.3`;
  const katalog = [
    { doi: "10.1234/pravi.1", naslov: "Digitalni alati i povratna informacija u nastavi", autori: ["Horvat"], godina: 2020 },
    { doi: "10.1234/provjere.3", naslov: "Provjere znanja u nastavi", autori: ["Novak"], godina: 2022 },
  ];
  const v = vrste(tekst, { katalog, katalogPotpun: true });
  assert.ok(v.includes("naslov-ne-podudara"), v.join(","));
  assert.ok(v.includes("izvor-nije-pronadjen-u-katalogu"), v.join(","));
  assert.ok(v.includes("godina-ne-podudara"), v.join(","));
});

test("katalog: autor ne odgovara, nepotpun katalog ne prijavljuje nepoznat", () => {
  const tekst = `Tvrdnja (Horvat, 2020) o alatima.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Časopis, 1(1), 1-9. https://doi.org/10.1234/alati.1`;
  const katalog = [
    { doi: "10.1234/alati.1", naslov: "Digitalni alati u nastavi", autori: ["Babić"], godina: 2020 },
  ];
  assert.deepEqual(vrste(tekst, { katalog }), ["autor-ne-podudara"]);
  assert.deepEqual(vrste(tekst, { katalog: [], katalogPotpun: false }), []);
});

test("dvostruka i nepotpuna stavka i godina u budućnosti", () => {
  const tekst = `Tvrdnje (Horvat, 2020) i (Kovač, 2099).

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Kovač, M. (2099). Budući rad o nastavi. Zagreb: Naklada.
Novak, P. Rad bez godine o nastavi i učenju. Zagreb: Naklada.`;
  const v = vrste(tekst, { trenutnaGodina: 2026 });
  assert.ok(v.includes("dvostruka-stavka"), v.join(","));
  assert.ok(v.includes("godina-u-buducnosti"), v.join(","));
  assert.ok(v.includes("nepotpuna-stavka"), v.join(","));
});

const IZVOR = {
  oznaka: "Horvat 2020",
  autori: ["Horvat"],
  godina: 2020,
  tekst: "Studenti koji redovito koriste digitalne alate postižu bolje " +
    "rezultate na ispitima jer češće vježbaju gradivo i dobivaju bržu " +
    "povratnu informaciju od nastavnika tijekom cijelog semestra nastave.",
};

test("doslovan odlomak s citatom ali bez navodnika", () => {
  const tekst = `Uvod. ${IZVOR.tekst} (Horvat, 2020). Zaključak.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`;
  const v = vrste(tekst, { izvorniTekstovi: [IZVOR] });
  assert.deepEqual(v, ["doslovan-odlomak-bez-navodnika"]);
});

test("doslovan odlomak bez navodnika i bez izvora", () => {
  const tekst = `Uvod u rad o nastavi. ${IZVOR.tekst} Zaključak rada.`;
  const v = vrste(tekst, { izvorniTekstovi: [IZVOR] });
  assert.deepEqual(v, ["doslovan-odlomak-bez-izvora"]);
});

test("doslovno u navodnicima s citatom nije nalaz, parafraza nije nalaz", () => {
  const citiran = `Horvat (2020) kaže: „${IZVOR.tekst}“ To je važno za nastavu
i za planiranje provjera znanja u svakom kolegiju visokog obrazovanja danas.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`;
  assert.deepEqual(vrste(citiran, { izvorniTekstovi: [IZVOR] }), []);
  const parafraziran = `Redovita vježba uz brze povratne informacije povezana je
s boljim ispitnim rezultatima studenata (Horvat, 2020).

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`;
  assert.deepEqual(vrste(parafraziran, { izvorniTekstovi: [IZVOR] }), []);
});

test("previše doslovnog citiranja", () => {
  const navod = "Studenti koji redovito koriste digitalne alate postižu bolje " +
    "rezultate na ispitima jer češće vježbaju gradivo i dobivaju bržu " +
    "povratnu informaciju od nastavnika tijekom cijelog semestra nastave";
  const tekst = `Kratak uvod u temu (Horvat, 2020): „${navod}“ ` +
    `I još jednom (Horvat, 2020): „${navod}“ Kratak zaključak rada.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`;
  const r = provjeriCitateIBibliografiju(tekst);
  assert.ok(r.sazetak.udioDoslovnog > 0.5, String(r.sazetak.udioDoslovnog));
  assert.ok(r.nalazi.some((n) => n.vrsta === "previse-doslovnog-citiranja"));
});

test("sekundarno citiranje je info, ne nedostajuća stavka", () => {
  const tekst = `Raniji nalaz (Babić, 2015, prema Horvat, 2020) i dalje vrijedi.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`;
  const r = provjeriCitateIBibliografiju(tekst);
  assert.deepEqual(r.nalazi.map((n) => n.vrsta), ["sekundarno-citiranje"]);
  assert.equal(r.nalazi[0].razina, "info");
});

test("organizacija kao autor i prezime u kosom padežu", () => {
  const tekst = `Prema Horvatu (2020) alati pomažu, a smjernice daje
(Sveučilište u Zagrebu, 2023).

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Sveučilište u Zagrebu (2023). Smjernice za digitalnu nastavu. Zagreb: Sveučilište u Zagrebu.`;
  assert.deepEqual(vrste(tekst), [], JSON.stringify(vrste(tekst)));
  assert.ok(istoPrezime("Horvatu", "Horvat"));
  assert.ok(!istoPrezime("Horvat", "Kovač"));
});

test("velik nesklad bibliografije i citata", () => {
  const tekst = `Samo jedna tvrdnja (Horvat, 2020) u cijelom radu o nastavi.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Kovač, M. (2021). Prvi necitirani izvor o nastavi. Zagreb: Naklada.
Novak, P. (2022). Drugi necitirani izvor o učenju. Zagreb: Naklada.
Babić, A. (2019). Treći necitirani izvor o provjerama. Zagreb: Naklada.
Marić, J. (2018). Četvrti necitirani izvor o obrazovanju. Zagreb: Naklada.`;
  const v = vrste(tekst);
  assert.ok(v.includes("bibliografija-ne-odgovara-citatima"), v.join(","));
  assert.equal(v.filter((x) => x === "stavka-bez-citata").length, 4);
});

test("svaki nalaz ima mjesto razlog prijedlog i nema ocjene krivnje", () => {
  const r = provjeriCitateIBibliografiju(
    "Tvrdnja (Babić, 2019) bez popisa. " + "Uvodni tekst rada o nastavi i učenju. ".repeat(10) +
    "\n\n„Dug navod bez ikakvog izvora koji " +
    "traje dovoljno dugo da prijeđe prag od petnaest riječi u ovom radu danas ovdje.“");
  assert.ok(r.nalazi.length >= 2);
  for (const n of r.nalazi) {
    assert.ok(n.mjesto.redak >= 1);
    assert.ok(n.mjesto.isjecak.length > 0);
    assert.ok(n.razlog.length > 10);
    assert.ok(n.prijedlog.length > 10);
    assert.ok(!/kriv|plagijat|AI postotak/i.test(n.razlog), n.razlog);
  }
  const tekst = tekstIzvjestajaCitata(r);
  assert.ok(tekst.includes("nije ocjena krivnje"));
  assert.ok(r.granice.length >= 4);
});

test("drugi autor iz citata nedostaje u stavci", () => {
  const tekst = `Tvrdnja (Horvat i Kovač, 2020) o alatima u nastavi.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`;
  assert.deepEqual(vrste(tekst), ["autor-ne-podudara"]);
});

test("citat bez zareza, uglata zagrada, usp i prema", () => {
  const tekst = `Tvrdnja (Horvat 2020) i druga [Kovač, 2021] i treća
(usp. Novak, 2022) i četvrta (prema Babiću, 2019) o nastavi.

Korištena literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Kovač, M. (2021). Metoda istraživanja u obrazovanju. Zagreb: Naklada.
Novak, P. (2022). Provjere znanja u nastavi. Zagreb: Naklada.
Babić, A. (2019). Učenje i pamćenje studenata. Zagreb: Naklada.`;
  assert.deepEqual(vrste(tekst), [], JSON.stringify(vrste(tekst)));
});

test("brojčane stavke u zagradama", () => {
  const tekst = `Tvrdnja iz pregleda [1] i metode [2] o nastavi i učenju.

Popis literature

(1) Horvat I. Digitalni alati u nastavi. Časopis za obrazovanje. 2020;12(2):45-61.
(2) Kovač M. Metoda istraživanja u obrazovanju. Zagreb: Naklada; 2019.`;
  assert.deepEqual(vrste(tekst), [], JSON.stringify(vrste(tekst)));
});
