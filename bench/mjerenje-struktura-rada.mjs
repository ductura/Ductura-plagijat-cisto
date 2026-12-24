// Mjerenje modula strukture rada. Prototip izvan produkcije.
//
// Ogledni dio: posteni radovi istog kolegija (isti standardni naslovi,
// ista obvezna literatura, razlicite teme, sidra i omjeri), prepisan
// kostur uz preformuliranje (novo punilo, preimenovani naslovi, isti
// citati, sidra, prilozi i omjeri), preveden kostur (engleski naslovi
// i oznake tvrdnji, ista sidra i citati) i djelomicno prepisan kostur
// (samo naslovi, samo citati i prilozi, samo slijed tvrdnji).
//
// Pravi dio: dokumenti iz mape funkcije kao pravi strukturirani
// tekstovi, parovi razlicitih dokumenata i kostur jednog dokumenta
// s rijecima zamijenjenima punilom uz sacuvane naslove, brojeve,
// imena, citate i odlomke. Tekst se ne sprema, samo brojevi.
//
// Javni dio, samo uz zastavicu --javni: clanci hrvatske Wikipedije
// (CC BY-SA), robots i pauza od najmanje 3 s po hostu, tekst zivi
// samo u memoriji, na disk idu poveznice i brojevi.
//
// Ogledne radove sastavio je isti autor kao i modul, pa je
// uhvacenost gornja procjena, ne obecanje za prave radove.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  izvuciKostur, usporediKosture, usporediSKohortom,
} from "../src/struktura-rada.ts";

const ovdje = dirname(fileURLToPath(import.meta.url));

// --- deterministicki generator oglednih radova ---

function rng(sjeme) {
  let a = sjeme >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const izaberi = (r, niz) => niz[Math.floor(r() * niz.length)];
const punilo = (n, sjeme) =>
  Array.from({ length: n }, (_, i) => `pojam${sjeme}stavka${i % 43}`).join(" ");

const TEME = [
  ["Digitalni alati i povratna informacija ucenicima", "Povratna informacija kroz digitalne alate", "Digital technology and feedback for students"],
  ["Vecernje navike ucenja i umor", "Umor i vecernje ucenje studenata", "Evening learning habits and fatigue"],
  ["Troskovi opreme u ruralnim skolama", "Oprema i troskovi ruralnih skola", "Equipment costs in rural schools"],
  ["Knjiznice i citateljske navike umirovljenika", "Citateljske navike i knjiznice", "Libraries and reading habits"],
  ["Sport i zdravlje mladih u gradovima", "Zdravlje mladih i sport", "Sport and health of youth"],
  ["Turizam u obalnim gradovima i sezonalnost", "Sezonalnost turizma obalnih gradova", "Tourism in coastal cities"],
  ["Poljoprivreda i navodnjavanje u susnim godinama", "Navodnjavanje poljoprivrede u susi", "Agriculture and irrigation"],
  ["Promet u gradskim sredistima i guzve", "Guzve i promet gradskih sredista", "Transport in city centres"],
  ["Mediji i drustvene mreze mladih", "Drustvene mreze i mediji", "Media and social networks"],
  ["Klima i energetska obnova zgrada", "Energetska obnova zgrada i klima", "Climate and energy renovation"],
  ["Pravo i zastita potrosaca na mrezi", "Zastita potrosaca i pravo", "Law and consumer protection"],
  ["Jezik u javnom prostoru i natpisi", "Natpisi i jezik javnog prostora", "Language in public space"],
  ["Hrana i navike studenata u menzama", "Navike studenata i hrana", "Food and habits of students"],
  ["Voda i opskrba otoka ljeti", "Opskrba otoka vodom", "Water supply of islands"],
  ["Rad od kuce i produktivnost timova", "Produktivnost timova i rad od kuce", "Work from home and productivity"],
  ["Kultura i posjecenost muzeja", "Posjecenost muzeja i kultura", "Culture and museum visits"],
];
const GRADOVI = ["Zagrebu", "Splitu", "Rijeci", "Osijeku", "Zadru", "Puli", "Varazdinu", "Karlovcu", "Sibeniku", "Dubrovniku"];
const PREZIMENA = ["Horvat", "Kovac", "Novak", "Babic", "Maric", "Juric", "Peric", "Simek", "Vukic", "Lovric", "Markovic", "Petrovic", "Tomic", "Kralj", "Baric", "Grgic", "Pavlovic", "Radic", "Simic", "Knez"];
const OZNAKE = [
  ["Podaci pokazuju da je udio", "Data show that the share is"],
  ["Na primjer, biljezi se vrijednost", "For example, the value is"],
  ["Medutim, kriticari upozoravaju na trosak", "However, critics argue about a cost"],
  ["U usporedbi s ranijom godinom, udio je", "Compared with the previous year, the share is"],
  ["Rezultati pokazuju da se vrijednost mijenja za", "Results show that the value changes by"],
  ["Ogranicenje istrazivanja je uzorak od", "Limitation of the study is a sample of"],
  ["Preporucuje se ulaganje od", "It is recommended to invest"],
  ["Tvrdnja rada odnosi se na vrijednost", "The claim concerns a value of"],
];
const OBVEZNI_CITATI = ["Horvat, 2020", "Kovac, 2021", "Novak, 2019"];

// Specifikacija rada: naslovi, rijeci po odjeljku, odlomci sa sidrima.
function specifikacija(r, indeks) {
  const teme = [...TEME].sort(() => r() - 0.5).slice(0, 3);
  const odjeljci = [];
  const napraviOdlomke = (broj, sObveznim) => Array.from({ length: broj }, (_, i) => {
    const oznaka = izaberi(r, OZNAKE);
    const brojSidra = 3 + Math.floor(r() * 4000);
    const grad = izaberi(r, GRADOVI);
    const citat = sObveznim && i < OBVEZNI_CITATI.length
      ? OBVEZNI_CITATI[i]
      : `${izaberi(r, PREZIMENA)}, ${2015 + Math.floor(r() * 9)}`;
    return { oznaka, sidro: `${brojSidra} jedinica u ${grad}`, citat };
  });
  odjeljci.push({ tema: null, naslov: "Uvod", rijeci: 100 + r() * 200, odlomci: napraviOdlomke(2, true) });
  teme.forEach((tema, i) => {
    odjeljci.push({
      tema, naslov: tema[0], rijeci: 180 + r() * 320,
      odlomci: napraviOdlomke(2 + Math.floor(r() * 3), i === 0),
      slika: r() < 0.5, tablica: r() < 0.5,
    });
  });
  odjeljci.push({ tema: null, naslov: "Zakljucak", rijeci: 80 + r() * 160, odlomci: napraviOdlomke(1, false) });
  return { indeks, odjeljci };
}

function sastavi(spec, sjeme, jezik = 0) {
  const dijelovi = [];
  for (const o of spec.odjeljci) {
    const naslov = jezik === 2 && o.tema ? o.tema[2]
      : jezik === 2 && o.naslov === "Uvod" ? "Introduction"
      : jezik === 2 && o.naslov === "Zakljucak" ? "Conclusion"
      : o.naslov;
    dijelovi.push(`## ${naslov}\n`);
    const poOdlomku = Math.max(25, Math.floor(o.rijeci / o.odlomci.length));
    o.odlomci.forEach((odl, i) => {
      dijelovi.push(`${odl.oznaka[jezik === 2 ? 1 : 0]} ${odl.sidro}. ` +
        `${punilo(poOdlomku, sjeme + i)} (${odl.citat}).\n`);
      if (o.slika && i === 0) dijelovi.push("Slika 1. Prikaz vrijednosti\n");
      if (o.tablica && i === 1) dijelovi.push("Tablica 1. Usporedba vrijednosti\n");
    });
  }
  return dijelovi.join("\n");
}

const kopijaSpec = (spec, r, nacin) => ({
  indeks: spec.indeks,
  odjeljci: spec.odjeljci.map((o) => ({
    ...o,
    naslov: nacin === "parafraza" && o.tema ? o.tema[1] : o.naslov,
    rijeci: o.rijeci * (0.92 + r() * 0.16),
    odlomci: o.odlomci.map((odl) => ({ ...odl })),
  })),
});

function detaljiSignala(parovi) {
  const nazivi = ["naslovi", "omjeri", "citati-prilozi", "tvrdnje"];
  const out = {};
  for (const naziv of nazivi) {
    const dostupni = parovi.map((r) => r.signali.find((s) => s.naziv === naziv))
      .filter((s) => s.dostupan);
    out[naziv] = {
      dostupno: dostupni.length,
      jaki: dostupni.filter((s) => s.jak).length,
      prosjecnaOcjena: dostupni.length
        ? Math.round(dostupni.reduce((z, s) => z + s.ocjena, 0) / dostupni.length * 1000) / 1000
        : null,
    };
  }
  return out;
}

function razine(parovi) {
  const broj = { niska: 0, srednja: 0, visoka: 0 };
  let maxOcjena = 0;
  for (const r of parovi) {
    broj[r.razina]++;
    maxOcjena = Math.max(maxOcjena, r.ukupnaOcjena);
  }
  return {
    parova: parovi.length, ...broj,
    najvecaOcjena: Math.round(maxOcjena * 1000) / 1000,
    signali: detaljiSignala(parovi),
  };
}

// --- ogledni dio ---

const r = rng(20261217);
const posteniSpec = Array.from({ length: 24 }, (_, i) => specifikacija(r, i));
const posteni = posteniSpec.map((spec, i) => ({
  id: `posten${i}`, kostur: izvuciKostur(sastavi(spec, 1000 + i)),
}));
const kohortaKosturi = posteni.map((p) => p.kostur);

// Posteni prema kohorti: svaki rad prema ostalima istog kolegija.
const posteniParovi = [];
for (const p of posteni) {
  for (const { izvjestaj } of usporediSKohortom(p.kostur, posteni, { iskljuciId: p.id })) {
    posteniParovi.push(izvjestaj);
  }
}

const izvoriSpec = Array.from({ length: 12 }, (_, i) => specifikacija(r, 100 + i));
const usporediSKohortomOpcije = { kohorta: kohortaKosturi };

const parafraze = izvoriSpec.map((spec, i) => usporediKosture(
  izvuciKostur(sastavi(spec, 2000 + i)),
  izvuciKostur(sastavi(kopijaSpec(spec, r, "parafraza"), 3000 + i)),
  usporediSKohortomOpcije));

const prijevodi = izvoriSpec.map((spec, i) => usporediKosture(
  izvuciKostur(sastavi(spec, 2000 + i)),
  izvuciKostur(sastavi(kopijaSpec(spec, r, "prijevod"), 4000 + i, 2)),
  usporediSKohortomOpcije));

// Djelomicno: samo naslovi izvora, ostatak postenog rada.
const samoNaslovi = izvoriSpec.map((spec, i) => {
  const drugi = specifikacija(r, 200 + i);
  drugi.odjeljci.forEach((o, j) => {
    if (spec.odjeljci[j]?.tema) { o.tema = spec.odjeljci[j].tema; o.naslov = spec.odjeljci[j].tema[1]; }
  });
  return usporediKosture(
    izvuciKostur(sastavi(spec, 2000 + i)),
    izvuciKostur(sastavi(drugi, 5000 + i)),
    usporediSKohortomOpcije);
});

// Djelomicno: samo citati i prilozi izvora, naslovi i sidra drugi.
const samoCitati = izvoriSpec.map((spec, i) => {
  const drugi = specifikacija(r, 300 + i);
  drugi.odjeljci.forEach((o, j) => {
    const izvor = spec.odjeljci[j];
    if (!izvor) return;
    o.slika = izvor.slika; o.tablica = izvor.tablica;
    o.odlomci = izvor.odlomci.map((odl, k) => ({
      oznaka: OZNAKE[7],
      sidro: `${7000 + i * 100 + k} jedinica u ${GRADOVI[(i + k) % GRADOVI.length]}`,
      citat: odl.citat,
    }));
  });
  return usporediKosture(
    izvuciKostur(sastavi(spec, 2000 + i)),
    izvuciKostur(sastavi(drugi, 6000 + i)),
    usporediSKohortomOpcije);
});

// Djelomicno: samo slijed tvrdnji i sidra izvora, naslovi i citati drugi.
const samoTvrdnje = izvoriSpec.map((spec, i) => {
  const drugi = specifikacija(r, 400 + i);
  drugi.odjeljci.forEach((o, j) => {
    const izvor = spec.odjeljci[j];
    if (!izvor) return;
    o.odlomci = izvor.odlomci.map((odl) => ({
      ...odl, citat: `${PREZIMENA[(i + 7) % PREZIMENA.length]}, 2014`,
    }));
  });
  return usporediKosture(
    izvuciKostur(sastavi(spec, 2000 + i)),
    izvuciKostur(sastavi(drugi, 7000 + i)),
    usporediSKohortomOpcije);
});

// --- pravi lokalni dokumenti ---

const mapaFunkcija = join(ovdje, "..", "..");
const datoteke = readdirSync(mapaFunkcija).filter((f) => f.endsWith(".md"));
const praviDokumenti = [];
for (const f of datoteke) {
  const tekst = readFileSync(join(mapaFunkcija, f), "utf8");
  const kostur = izvuciKostur(tekst);
  const naslovi = kostur.odjeljci.filter((o) => !o.standardni && o.naslov).length;
  if (kostur.ukupnoRijeci >= 800 && naslovi >= 4 && kostur.odlomciUkupno >= 8) {
    praviDokumenti.push({ id: f, tekst, kostur });
  }
}
const praviParovi = [];
for (let i = 0; i < praviDokumenti.length; i++) {
  for (let j = i + 1; j < praviDokumenti.length; j++) {
    praviParovi.push(usporediKosture(
      praviDokumenti[i].kostur, praviDokumenti[j].kostur,
      { kohorta: praviDokumenti.map((d) => d.kostur) }));
  }
}

// Kostur pravog dokumenta s punilom: naslovi, odlomci, brojevi, imena,
// citati i oznake tvrdnji ostaju, ostale rijeci postaju punilo.
const OZNAKE_ZASTITA = [
  "podaci pokazuju", "rezultati pokazuju", "na primjer", "primjerice",
  "međutim", "s druge strane", "u usporedbi", "ograničenje",
  "preporučuje se", "zaključno", "definira se",
];
function kosturSPunilom(tekst, sjeme) {
  let brojac = 0;
  return tekst.split(/\r?\n/).map((retak) => {
    if (/^#{1,6}\s/.test(retak.trim())) return retak;
    const zasticeno = [];
    let s = retak;
    const zastiti = (re) => {
      s = s.replace(re, (m) => {
        zasticeno.push(m);
        return `\u0001${zasticeno.length - 1}\u0002`;
      });
    };
    zastiti(/\([^()]*\b(?:19|20)\d{2}[^()]*\)/g);
    for (const oznaka of OZNAKE_ZASTITA) {
      zastiti(new RegExp(oznaka.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"));
    }
    zastiti(/\b\d+(?:[.,]\d+)?\s*%?/g);
    zastiti(/(?<=[a-zčćžšđ,(\s])\b[A-ZČĆŽŠĐ][\p{L}'-]{2,}\b/gu);
    s = s.replace(/[\p{L}]{3,}/gu, () => `pojam${sjeme}stavka${(brojac++) % 43}`);
    return s.replace(/\u0001(\d+)\u0002/g, (_, i) => zasticeno[Number(i)]);
  }).join("\n");
}

const ciljniDokument = praviDokumenti.find((d) => d.id === "plagijat-drugi-nacini.md")
  ?? praviDokumenti[0];
const kosturPravog = ciljniDokument ? usporediKosture(
  ciljniDokument.kostur,
  izvuciKostur(kosturSPunilom(ciljniDokument.tekst, 99)),
  { kohorta: praviDokumenti.map((d) => d.kostur) }) : null;

// --- javni dio, samo uz --javni ---

async function javniDio() {
  const naslovi = [
    "Umjetna inteligencija", "Hrvatska", "Zagreb", "Klimatske promjene",
    "Nogomet", "Europska unija", "Povijest Hrvatske", "Jadransko more",
  ];
  const UA = "DucturaPlagijat-prototip (kontakt@ductura.org)";
  const robots = await fetch("https://hr.wikipedia.org/robots.txt", {
    headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000),
  });
  const robotsTekst = robots.ok ? await robots.text() : "";
  const crawlDelay = Number(robotsTekst.match(/Crawl-delay:\s*(\d+)/i)?.[1] ?? 0);
  const pauza = Math.max(3000, crawlDelay * 1000);
  const dokumenti = [];
  const zahtjevi = [{ url: "https://hr.wikipedia.org/robots.txt", status: robots.status }];
  for (const naslov of naslovi) {
    await new Promise((res) => setTimeout(res, pauza));
    const url = `https://hr.wikipedia.org/wiki/${encodeURIComponent(naslov.replaceAll(" ", "_"))}`;
    const odgovor = await fetch(url, {
      headers: { "User-Agent": UA }, signal: AbortSignal.timeout(45000),
    });
    zahtjevi.push({ url, status: odgovor.status });
    if (!odgovor.ok) continue;
    const html = await odgovor.text();
    const tekst = html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n\n## $1\n\n")
      .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n\n### $1\n\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
      .replace(/\[\d+\]/g, " ")
      .replace(/[ \t]+/g, " ");
    const kostur = izvuciKostur(tekst);
    dokumenti.push({ id: naslov, url, tekst, kostur, rijeci: kostur.ukupnoRijeci });
  }
  const parovi = [];
  for (let i = 0; i < dokumenti.length; i++) {
    for (let j = i + 1; j < dokumenti.length; j++) {
      parovi.push(usporediKosture(dokumenti[i].kostur, dokumenti[j].kostur,
        { kohorta: dokumenti.map((d) => d.kostur) }));
    }
  }
  const prvi = dokumenti[0];
  const kosturClanka = prvi ? usporediKosture(
    prvi.kostur, izvuciKostur(kosturSPunilom(prvi.tekst, 77)),
    { kohorta: dokumenti.map((d) => d.kostur) }) : null;
  return {
    izvor: "hrvatska Wikipedija, CC BY-SA, tekst nije spremljen",
    zahtjevi,
    clanci: dokumenti.map((d) => ({ naslov: d.id, url: d.url, rijeci: d.rijeci })),
    razlicitiClanci: razine(parovi),
    kosturPrvogClankaSPunilom: kosturClanka && {
      clanak: prvi.id, razina: kosturClanka.razina,
      ukupnaOcjena: kosturClanka.ukupnaOcjena, jakiSignali: kosturClanka.jakiSignali,
    },
  };
}

const rezultati = {
  datum: new Date().toISOString().slice(0, 10),
  napomena: "Ogledni radovi sastavljeni za mjerenje, uhvacenost je gornja procjena. Pravi dokumenti su lokalni dokumenti mape funkcije. Tekst se ne sprema.",
  ogledni: {
    posteniIstogKolegija: razine(posteniParovi),
    prepisanKosturParafraza: razine(parafraze),
    prepisanKosturPrijevod: razine(prijevodi),
    djelomicnoSamoNaslovi: razine(samoNaslovi),
    djelomicnoSamoCitatiPrilozi: razine(samoCitati),
    djelomicnoSamoTvrdnje: razine(samoTvrdnje),
  },
  praviLokalniDokumenti: {
    dokumenata: praviDokumenti.length,
    razlicitiDokumenti: razine(praviParovi),
    kosturDokumentaSPunilom: kosturPravog && {
      dokument: ciljniDokument.id, razina: kosturPravog.razina,
      ukupnaOcjena: kosturPravog.ukupnaOcjena, jakiSignali: kosturPravog.jakiSignali,
      signali: kosturPravog.signali.map((s) => ({
        naziv: s.naziv, dostupan: s.dostupan, ocjena: s.ocjena, jak: s.jak,
      })),
    },
  },
};

if (process.argv.includes("--javni")) {
  try {
    rezultati.javni = await javniDio();
  } catch (e) {
    rezultati.javni = { greska: String(e?.message ?? e) };
  }
}

writeFileSync(join(ovdje, "rezultati-struktura-rada.json"),
  JSON.stringify(rezultati, null, 2) + "\n");
console.log(JSON.stringify(rezultati, null, 2));
