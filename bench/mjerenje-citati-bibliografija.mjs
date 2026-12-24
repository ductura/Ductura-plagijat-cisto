// Mjerenje modula citata i bibliografije na oglednim radovima.
// Prototip izvan produkcije.
//
// Ogledni radovi sastavljeni su za ovo mjerenje, nisu pravi studentski
// radovi. Ispravni radovi pokrivaju stil autor godina, brojčani stil,
// narativne citate, organizaciju kao autora, mrežni i pravni izvor,
// blok-citat s izvorom, parafrazu dostavljenog izvornog teksta i
// katalog koji se podudara. Radovi s greškama imaju namjerno unesene
// greške s popisom očekivanih nalaza po radu.
//
// Mjeri se: lažni nalazi na ispravnim radovima, udio uhvaćenih
// očekivanih nalaza i višak nalaza iznad očekivanih na radovima s
// greškama. Katalog je dostavljen kao rezultat provjere postojanja,
// modul sam ne ide na mrežu i ne dokazuje da izvor ne postoji.

import { writeFileSync } from "node:fs";
import { provjeriCitateIBibliografiju } from "../src/citati-bibliografija.ts";

const IZVORNI = {
  oznaka: "Horvat 2020",
  autori: ["Horvat"],
  godina: 2020,
  tekst: "Studenti koji redovito koriste digitalne alate postižu bolje " +
    "rezultate na ispitima jer češće vježbaju gradivo i dobivaju bržu " +
    "povratnu informaciju od nastavnika tijekom cijelog semestra nastave.",
};

const DUG_NAVOD = IZVORNI.tekst;
const PREDUG_NAVOD = Array(6).fill(DUG_NAVOD).join(" ");

const ispravni = [
  {
    naziv: "autor-godina apa",
    tekst: `Alati pomažu kad daju brzu povratnu informaciju (Horvat, 2020).
Horvat i Kovač (2021) to pokazuju i za slabije studente, a pregled
(Horvat i sur., 2023) potvrđuje nalaz u više kolegija.

Literatura

Horvat, I. (2020). Digitalni alati i povratna informacija u nastavi. Zagreb: Školska knjiga.
Horvat, I. i Kovač, M. (2021). Povratna informacija slabijim studentima. Časopis za obrazovanje, 12(2), 45-61.
Horvat, I., Kovač, M. i Novak, P. (2023). Redovite provjere znanja u visokom obrazovanju. Odgojne znanosti, 25(1), 10-29.`,
  },
  {
    naziv: "brojcani vancouver",
    tekst: `Raniji nalazi o alatima u nastavi [1] i metodi istraživanja [2]
slažu se s pregledom učenja [3]. Zajedno ih potvrđuju i noviji radovi [1, 3].

Popis literature

[1] Horvat I. Digitalni alati u nastavi. Časopis za obrazovanje. 2020;12(2):45-61.
[2] Kovač M. Metoda istraživanja u obrazovanju. Zagreb: Naklada; 2019.
[3] Novak P. Pregled istraživanja učenja. Odgojne znanosti. 2022;24(1):5-20.`,
  },
  {
    naziv: "blok citat s izvorom i kratki pojmovi",
    tekst: `Pojam „akademska čestitost“ znači pošten rad uz navedene izvore.
Horvat (2020, str. 5) to opisuje ovako:

> Studenti koji redovito koriste digitalne alate postižu bolje rezultate
> na ispitima jer češće vježbaju gradivo tijekom cijelog semestra nastave.

Zaključak rada slaže se s tim opisom i primjenjuje ga na kolegij.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "organizacija i mrezni izvor",
    tekst: `Smjernice za digitalnu nastavu donosi sveučilište (Sveučilište u Zagrebu, 2023),
a tehničke upute objavljuje Srce (2024) na svojim stranicama.

Izvori

Srce (2024). Upute za digitalnu nastavu. https://www.srce.unizg.hr/upute
Sveučilište u Zagrebu (2023). Smjernice za digitalnu nastavu. Zagreb: Sveučilište u Zagrebu.`,
  },
  {
    naziv: "isti autor dvije godine i slova",
    tekst: `Prvi rad o alatima (Horvat, 2020a) i drugi o provjerama
(Horvat, 2020b) zajedno daju okvir, a kasniji rad (Horvat, 2022) ga širi.

Literatura

Horvat, I. (2020a). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Horvat, I. (2020b). Provjere znanja u nastavi. Zagreb: Školska knjiga.
Horvat, I. (2022). Digitalna nastava nakon pandemije. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "prezime bez dijakritike u citatu",
    tekst: `Nalaz o metodi (Kovac, 2021) i nalaz o učenju (Maric, 2019)
zajedno objašnjavaju rezultate ovog kolegija u prošloj godini.

Literatura

Kovač, M. (2021). Metoda istraživanja u obrazovanju. Zagreb: Naklada.
Marić, J. (2019). Učenje i pamćenje u visokom obrazovanju. Zagreb: Naklada.`,
  },
  {
    naziv: "pravni izvor",
    tekst: `Obveze studenata uređuje zakon (Zakon o visokom obrazovanju i znanstvenoj djelatnosti, 2022),
a tumačenje daje Horvat (2020) u svom pregledu nastave.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Zakon o visokom obrazovanju i znanstvenoj djelatnosti. Narodne novine, 119/2022.`,
  },
  {
    naziv: "doi i katalog koji se podudara",
    tekst: `Nalazi o alatima (Horvat, 2020) i provjerama (Novak, 2022)
potvrđeni su u časopisima s DOI oznakama u popisu literature.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Časopis za obrazovanje, 12(2), 45-61. https://doi.org/10.1234/ce.2020.45
Novak, P. (2022). Provjere znanja u nastavi. Odgojne znanosti, 24(1), 5-20. https://doi.org/10.5678/oz.2022.5`,
    opcije: {
      katalogPotpun: true,
      katalog: [
        { doi: "10.1234/ce.2020.45", naslov: "Digitalni alati u nastavi", autori: ["Horvat"], godina: 2020 },
        { doi: "10.5678/oz.2022.5", naslov: "Provjere znanja u nastavi", autori: ["Novak"], godina: 2022 },
      ],
    },
  },
  {
    naziv: "parafraza dostavljenog izvora",
    tekst: `Redovita vježba uz brze povratne informacije povezana je s boljim
ispitnim rezultatima studenata u ovom kolegiju (Horvat, 2020). Vlastito
mjerenje na kolegiju dalo je sličan smjer, uz manji uzorak i kraće razdoblje
praćenja studenata tijekom jednog semestra nastave na fakultetu.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
    opcije: { izvorniTekstovi: [IZVORNI] },
  },
  {
    naziv: "engleski izvori",
    tekst: `Feedback helps students revise earlier (Smith, 2019), and later
work confirms the effect in online courses (Smith et al., 2021).
Jones and Brown (2020) describe the same pattern in seminars.

References

Jones, A. and Brown, B. (2020). Feedback in seminars. Journal of Teaching, 8(1), 10-25.
Smith, J. (2019). Feedback and revision. Journal of Teaching, 7(2), 30-44.
Smith, J., Lee, K. and Park, S. (2021). Feedback in online courses. Online Learning, 15(3), 100-118.`,
  },
  {
    naziv: "prazni retci i prelomljena stavka",
    tekst: `Tvrdnja o alatima (Horvat, 2020) i tvrdnja o metodi (Kovač, 2021)
zajedno čine okvir ovog rada o digitalnoj nastavi na fakultetu.

Bibliografija

Horvat, I. (2020). Digitalni alati i povratna informacija
u nastavi visokog obrazovanja. Zagreb: Školska knjiga.

Kovač, M. (2021). Metoda istraživanja u obrazovanju.
Zagreb: Naklada.`,
  },
  {
    naziv: "vise citata u zagradi i stranica",
    tekst: `Nalaz se ponavlja u više radova (Horvat, 2020; Kovač, 2021, str. 12),
a isti autor ga razrađuje i kasnije (Horvat, 2020, 2022).

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Horvat, I. (2022). Digitalna nastava nakon pandemije. Zagreb: Školska knjiga.
Kovač, M. (2021). Metoda istraživanja u obrazovanju. Zagreb: Naklada.`,
  },
];

const sGreskama = [
  {
    naziv: "citat bez stavke",
    ocekivano: ["citat-bez-stavke"],
    tekst: `Tvrdnja (Horvat, 2020) i druga tvrdnja (Babić, 2019) o nastavi.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "popis uglavnom necitiran",
    ocekivano: ["stavka-bez-citata", "stavka-bez-citata", "stavka-bez-citata",
      "stavka-bez-citata", "bibliografija-ne-odgovara-citatima"],
    tekst: `Samo jedna tvrdnja (Horvat, 2020) u cijelom radu o nastavi.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Kovač, M. (2021). Prvi necitirani izvor o nastavi. Zagreb: Naklada.
Novak, P. (2022). Drugi necitirani izvor o učenju. Zagreb: Naklada.
Babić, A. (2019). Treći necitirani izvor o provjerama. Zagreb: Naklada.
Marić, J. (2018). Četvrti necitirani izvor o obrazovanju. Zagreb: Naklada.`,
  },
  {
    naziv: "nema popisa literature",
    ocekivano: ["nema-bibliografije"],
    tekst: `Tvrdnja (Horvat, 2020) i druga tvrdnja (Kovač, 2021) bez popisa.`,
  },
  {
    naziv: "godina citata i stavke",
    ocekivano: ["godina-ne-podudara"],
    tekst: `Tvrdnja (Horvat, 2021) o alatima u nastavi ovog kolegija.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "prezime s pogreskom",
    ocekivano: ["autor-ne-podudara"],
    tekst: `Tvrdnja (Horvath, 2020) o alatima u nastavi ovog kolegija.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "dvosmislen citat",
    ocekivano: ["dvosmislen-citat"],
    tekst: `Tvrdnja (Horvat, 2020) o alatima u nastavi ovog kolegija.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Horvat, I. (2020). Provjere znanja u nastavi. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "brojcani citat izvan popisa",
    ocekivano: ["citat-bez-stavke"],
    tekst: `Tvrdnja iz pregleda [7] i raniji nalaz [1] o nastavi.

Literatura

[1] Horvat I. Digitalni alati u nastavi. Časopis za obrazovanje. 2020;12(2):45-61.`,
  },
  {
    naziv: "dug navod bez izvora",
    ocekivano: ["navod-bez-izvora"],
    tekst: `Uvod u rad. Netko je rekao: „${DUG_NAVOD}“ Zaključak rada o nastavi.`,
  },
  {
    naziv: "blok citat bez izvora",
    ocekivano: ["navod-bez-izvora"],
    tekst: `Uvod u rad o digitalnim alatima u visokom obrazovanju danas.

> Studenti koji redovito koriste digitalne alate postižu bolje rezultate
> na ispitima jer češće vježbaju gradivo tijekom cijelog semestra nastave.

Zaključak rada o alatima i nastavi u visokom obrazovanju.`,
  },
  {
    naziv: "doslovno s citatom bez navodnika",
    ocekivano: ["doslovan-odlomak-bez-navodnika"],
    opcije: { izvorniTekstovi: [IZVORNI] },
    tekst: `Uvod u rad. ${IZVORNI.tekst} (Horvat, 2020). Zaključak rada.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "doslovno bez izvora",
    ocekivano: ["doslovan-odlomak-bez-izvora"],
    opcije: { izvorniTekstovi: [IZVORNI] },
    tekst: `Uvod u rad o nastavi. ${IZVORNI.tekst} Zaključak rada o nastavi.`,
  },
  {
    naziv: "izmisljen izvor u katalogu",
    ocekivano: ["izvor-nije-pronadjen-u-katalogu"],
    opcije: {
      katalogPotpun: true,
      katalog: [
        { doi: "10.1234/ce.2020.45", naslov: "Digitalni alati u nastavi", autori: ["Horvat"], godina: 2020 },
      ],
    },
    tekst: `Tvrdnje (Horvat, 2020) i (Kovač, 2021) o nastavi i učenju.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Časopis, 12(2), 45-61. https://doi.org/10.1234/ce.2020.45
Kovač, M. (2021). Rad koji ne postoji nigdje u katalogu. Časopis, 2(1), 1-9. https://doi.org/10.9999/nepostojeci.7`,
  },
  {
    naziv: "naslov autor godina prema katalogu",
    ocekivano: ["naslov-ne-podudara", "autor-ne-podudara", "godina-ne-podudara"],
    opcije: {
      katalogPotpun: true,
      katalog: [
        { doi: "10.1234/pravi.1", naslov: "Digitalni alati i povratna informacija u nastavi", autori: ["Babić"], godina: 2016 },
      ],
    },
    tekst: `Tvrdnja (Horvat, 2020) o alatima u nastavi ovog kolegija.

Literatura

Horvat, I. (2020). Sasvim drugi naslov o nečem trećem. Časopis, 1(1), 1-9. https://doi.org/10.1234/pravi.1`,
  },
  {
    naziv: "doi loseg oblika",
    ocekivano: ["doi-los-oblik", "doi-los-oblik"],
    tekst: `Tvrdnje (Horvat, 2020) i (Kovač, 2021) o nastavi i učenju.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Časopis, 1(1), 1-9. doi: 10.123/abc
Kovač, M. (2021). Metoda istraživanja u obrazovanju. Časopis, 2(1), 1-9. doi: 10,1234/def`,
  },
  {
    naziv: "previse doslovnog citiranja",
    ocekivano: ["previse-doslovnog-citiranja"],
    tekst: `Kratak uvod u temu rada (Horvat, 2020): „${DUG_NAVOD}“ ` +
      `I još jednom isti navod (Horvat, 2020): „${DUG_NAVOD}“ Kratak zaključak.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "predug citat",
    ocekivano: ["predug-citat", "previse-doslovnog-citiranja"],
    tekst: `Uvod u temu rada o alatima. Horvat (2020) kaže: „${PREDUG_NAVOD}“ ` +
      `Zaključak rada o nastavi i alatima u visokom obrazovanju danas ovdje.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
  },
  {
    naziv: "dvostruka nepotpuna i buduca stavka",
    ocekivano: ["dvostruka-stavka", "nepotpuna-stavka", "godina-u-buducnosti", "stavka-bez-citata"],
    opcije: { trenutnaGodina: 2026 },
    tekst: `Tvrdnje (Horvat, 2020) i (Kovač, 2099) o nastavi i učenju.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Kovač, M. (2099). Budući rad o nastavi. Zagreb: Naklada.
Novak, P. Rad bez godine o nastavi i učenju. Zagreb: Naklada.`,
  },
  {
    naziv: "drugi autor i suradnici ne odgovaraju",
    ocekivano: ["autor-ne-podudara", "autor-ne-podudara"],
    tekst: `Tvrdnja (Horvat i Kovač, 2020) i druga (Novak i sur., 2022) o nastavi.

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.
Novak, P. (2022). Provjere znanja u nastavi. Zagreb: Naklada.`,
  },
  {
    naziv: "citati uglavnom bez stavki",
    ocekivano: ["citat-bez-stavke", "citat-bez-stavke", "citat-bez-stavke",
      "bibliografija-ne-odgovara-citatima"],
    tekst: `Tvrdnje (Horvat, 2020), (Kovač, 2021), (Novak, 2022) i (Babić, 2019).

Literatura

Horvat, I. (2020). Digitalni alati u nastavi. Zagreb: Školska knjiga.`,
  },
];

function broji(vrste) {
  const m = new Map();
  for (const v of vrste) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}

const rezultatiIspravni = ispravni.map((rad) => {
  const r = provjeriCitateIBibliografiju(rad.tekst, rad.opcije ?? {});
  return {
    naziv: rad.naziv,
    nalazi: r.nalazi.map((n) => n.vrsta),
    razine: r.nalazi.map((n) => n.razina),
    sazetak: r.sazetak,
  };
});

let ocekivanoUkupno = 0, uhvaceno = 0, visak = 0;
const rezultatiGreske = sGreskama.map((rad) => {
  const r = provjeriCitateIBibliografiju(rad.tekst, rad.opcije ?? {});
  const nadjeno = broji(r.nalazi.map((n) => n.vrsta));
  const ocekivano = broji(rad.ocekivano);
  let uhvacenoRad = 0, visakRad = 0;
  for (const [vrsta, broj] of ocekivano) {
    uhvacenoRad += Math.min(broj, nadjeno.get(vrsta) ?? 0);
  }
  for (const [vrsta, broj] of nadjeno) {
    visakRad += Math.max(0, broj - (ocekivano.get(vrsta) ?? 0));
  }
  ocekivanoUkupno += rad.ocekivano.length;
  uhvaceno += uhvacenoRad;
  visak += visakRad;
  return {
    naziv: rad.naziv,
    ocekivano: rad.ocekivano,
    nadjeno: r.nalazi.map((n) => n.vrsta),
    uhvaceno: uhvacenoRad,
    visak: visakRad,
  };
});

const lazni = rezultatiIspravni.reduce((z, r) => z + r.nalazi.length, 0);
const sazetak = {
  datum: "2026-12-16",
  ispravniRadovi: ispravni.length,
  lazniNalaziNaIspravnima: lazni,
  radoviSGreskama: sGreskama.length,
  ocekivaniNalazi: ocekivanoUkupno,
  uhvaceniNalazi: uhvaceno,
  udioUhvacenih: ocekivanoUkupno ? Math.round(uhvaceno / ocekivanoUkupno * 1000) / 1000 : 0,
  visakNalaza: visak,
};

console.log(JSON.stringify(sazetak, null, 2));
for (const r of rezultatiIspravni.filter((x) => x.nalazi.length)) {
  console.log("LAŽAN", r.naziv, r.nalazi.join(","));
}
for (const r of rezultatiGreske.filter((x) => x.uhvaceno < x.ocekivano.length || x.visak)) {
  console.log("GREŠKA-RAD", r.naziv, "očekivano", r.ocekivano.join(","),
    "nađeno", r.nadjeno.join(","));
}

writeFileSync(new URL("./rezultati-citati-bibliografija.json", import.meta.url),
  JSON.stringify({ sazetak, ispravni: rezultatiIspravni, sGreskama: rezultatiGreske }, null, 2) + "\n");
