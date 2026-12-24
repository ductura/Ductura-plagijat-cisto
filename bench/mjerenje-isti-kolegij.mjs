// Mjerenje rizika istog kolegija, iste ustanove i zajednickog predloska.
// Prototip izvan produkcije.
//
// Pravi tekst: sazeci radova iz Dabra (OAI-PMH, samo openAccess, naslov
// i sazetak), grupirani po repozitoriju kao zamjena za istu ustanovu.
// Puni PDF se ne dira: repozitoriji vracaju HTTP 418 na strojni zahtjev
// i zastita se ne zaobilazi. Robots i Crawl-delay 30 sekundi se postuju,
// najvise tri OAI stranice.
//
// Konstruirano, i tako oznaceno: predlozak kolegija (naslovnica, izjava,
// zahvale, sadrzaj, standardni uvod, metodologija, zakljucak, zajednicka
// literatura) dodan na pravi sazetak. Dio standardnih recenica je u
// popisu stop fraza, dio namjerno nije, da se vidi ucinak samog
// potiskivanja cestih otisaka (IDF). Sazetak je kratak, pa je postotak
// predloska gornja granica; apsolutni broj rijeci predloska je ono sto
// se prenosi na dulji seminarski rad.
//
// Prije: postojeci sloj src/stop.ts (bibliografija i stop fraze).
// Poslije: src/predlozak.ts (standardni dijelovi, fraze predloska,
// potiskivanje cestih otisaka uz vidljive potisnute segmente).
// Isti skup, ista mjerenja, kopiranje od 15, 25 i 50 rijeci unutar
// rada s predloskom, ukljucivo uz sam metodoloski blok.
//
// Tekst zivi samo u memoriji. Na disk idu otisci i metapodaci pravih
// dokumenata (bench/isti-kolegij-indeks.json) i brojevi
// (bench/rezultati-isti-kolegij.json). Predlozak je konstruiran i stoji
// u ovoj skripti.
// Uporaba: node bench/mjerenje-isti-kolegij.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { napraviZapis, parseRobots } from "../src/baza-javnih.ts";
import { parseOaiPmh } from "../src/javni.ts";
import { MemoryIndex, normalizeWords } from "../src/plagijat.ts";
import { dodajOcisceno, provjeriOcisceno } from "../src/stop.ts";
import { IndeksPredloska, pragZaUstanovu } from "../src/predlozak.ts";

const UA = "DucturaPlagijat-prototip (kontakt@ductura.org)";
const spavaj = (ms) => new Promise((r) => setTimeout(r, ms));
const zahtjevi = [];
let pravila = null;
let zadnjiZahtjev = 0;

async function politeFetch(url) {
  const host = new URL(url).host;
  if (!pravila) {
    const r = await fetch(`https://${host}/robots.txt`, { headers: { "User-Agent": UA } });
    pravila = parseRobots(r.ok ? await r.text() : "", "DucturaPlagijat");
    zadnjiZahtjev = Date.now();
    zahtjevi.push({ url: `https://${host}/robots.txt`, status: r.status, crawlDelaySekunde: pravila.crawlDelaySekunde ?? null });
    console.log(`robots ${host} status ${r.status} crawlDelay ${pravila.crawlDelaySekunde ?? "-"}`);
  }
  if (!pravila.dopusteno(new URL(url).pathname)) return { blokiranoRobots: true, status: null, ok: false };
  const delayMs = Math.max(3000, (pravila.crawlDelaySekunde ?? 0) * 1000);
  const cekaj = zadnjiZahtjev + delayMs - Date.now();
  if (cekaj > 0) await spavaj(cekaj);
  const odgovor = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000) });
  zadnjiZahtjev = Date.now();
  zahtjevi.push({ url, status: odgovor.status });
  console.log(`${new Date().toISOString()} ${odgovor.status} ${url}`);
  return odgovor;
}

const medijan = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
const zaokruzi = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const sazetakBrojeva = (a) => ({
  n: a.length,
  medijan: zaokruzi(medijan(a)),
  max: a.length ? zaokruzi(Math.max(...a)) : 0,
  iznad0: a.filter((x) => x > 0).length,
  iznad1: a.filter((x) => x > 1).length,
  iznad5: a.filter((x) => x > 5).length,
  iznad10: a.filter((x) => x > 10).length,
});

// ---------- konstruirani predlosci dviju ustanova ----------
// Recenice oznacene s (poznata) su u PREDLOZAK_FRAZE, ostale nisu ni u
// jednom popisu i mora ih uhvatiti potiskivanje cestih otisaka.
function predlozakA(naslov, autor) {
  return {
    pocetak: [
      "Sveučilište u Zagrebu",
      "Fakultet političkih znanosti",
      "Kolegij: Metode istraživanja društvenih pojava",
      "Mentor: prof. dr. sc. Ivan Horvat",
      `Student: ${autor}`,
      "Seminarski rad",
      naslov,
      "Zagreb, 2026.",
      "",
      "Izjava o samostalnosti",
      "Izjavljujem pod punom moralnom i materijalnom odgovornošću da sam ovaj rad izradio samostalno, koristeći se navedenom literaturom i znanjem stečenim tijekom studija.", // poznata
      "",
      "Zahvale",
      "Ovim putem zahvaljujem svom mentoru na stručnoj pomoći i savjetima tijekom izrade ovog rada te obitelji na potpori i razumijevanju.", // poznata
      "",
      "Sadržaj",
      "1. Uvod .... 2",
      "2. Metodologija .... 3",
      "3. Rezultati i rasprava .... 5",
      "4. Zaključak .... 9",
      "Popis literature .... 10",
      "",
      "1. Uvod",
      "U prvom dijelu rada prikazan je teorijski okvir i pregled dosadašnjih spoznaja o temi, a u drugom dijelu rada prikazani su rezultati istraživanja provedenog za potrebe ovog seminarskog rada na kolegiju.", // djelomicno poznata
      "",
      "2. Metodologija",
      "Istraživanje je provedeno u skladu s etičkim načelima, a svi ispitanici dali su informirani pristanak za sudjelovanje u istraživanju.", // poznata
      "Uzorak je odabran metodom prigodnog uzorkovanja među studentima završnih godina studija tijekom zimskog semestra akademske godine na fakultetu, a odaziv ispitanika bio je zadovoljavajući za potrebe seminarskog rada.", // nepoznata
      "Podaci su prikupljeni putem anketnog upitnika, a statistička obrada podataka provedena je u programskom paketu za društvene znanosti.", // poznata
      "Prije glavnog prikupljanja podataka provedeno je pilot istraživanje na manjoj skupini ispitanika kako bi se provjerila razumljivost pitanja i uklonile nejasnoće u formulaciji pojedinih čestica upitnika.", // nepoznata
      "Razina statističke značajnosti postavljena je na pet posto, a rezultati su prikazani u tablicama i grafikonima u nastavku rada.", // poznata
      "",
      "3. Rezultati i rasprava",
    ].join("\n"),
    kraj: [
      "",
      "4. Zaključak",
      "Na kraju se može zaključiti da rezultati potvrđuju postavljenu hipotezu, a ograničenje ovog istraživanja je relativno malen uzorak ispitanika, pa nalaze treba tumačiti s oprezom i provjeriti na većem uzorku u budućim istraživanjima ove teme.", // djelomicno poznata
      "",
      "Popis literature",
      "Horvat, I. (2024). Metode istraživanja u društvenim znanostima. Zagreb: Naklada.",
      "Kovač, M. (2023). Ankete i uzorkovanje. Rijeka: Sveučilište.",
      "Novak, P. (2022). Statistika za studente. Split: Fakultet.",
      "Babić, A. (2021). Uvod u metodologiju. Osijek: Filozofski fakultet.",
    ].join("\n"),
  };
}

function predlozakB(naslov, autor) {
  return {
    pocetak: [
      "Sveučilište u Rijeci",
      "Filozofski fakultet",
      "Kolegij: Uvod u znanstveni rad",
      "Mentorica: izv. prof. dr. sc. Marija Kovač",
      `Studentica: ${autor}`,
      "Seminarski rad",
      naslov,
      "Rijeka, 2026.",
      "",
      "Izjava o akademskoj čestitosti",
      "Svojim potpisom potvrđujem da sam ovaj rad izradila samostalno i da u njemu nisu korišteni tuđi tekstovi bez navođenja izvora.", // poznata
      "",
      "Zahvala",
      "Zahvaljujem se svima koji su mi pomogli tijekom izrade ovog rada, posebno mentorici na strpljenju, komentarima i korisnim prijedlozima za poboljšanje teksta.", // poznata
      "",
      "Sadržaj",
      "Uvod .... 1",
      "Metode .... 2",
      "Nalazi .... 4",
      "Zaključna razmatranja .... 8",
      "Literatura .... 9",
      "",
      "Uvod",
      "Tema ovog rada odabrana je zbog njezine važnosti za svakodnevnu praksu i zbog nedostatka domaćih istraživanja koja bi sustavno obradila ovo područje na uzorku hrvatskih ispitanika u posljednjih deset godina.", // nepoznata
      "",
      "Metode",
      "Za potrebe ovog rada korištena je metoda analize sadržaja i polustrukturirani intervju s odabranim sugovornicima iz prakse.", // djelomicno poznata
      "Sugovornici su odabrani namjernim uzorkovanjem prema kriteriju stručnosti i dostupnosti, a razgovori su vođeni prema unaprijed pripremljenom vodiču s otvorenim pitanjima o iskustvima iz svakodnevnog rada.", // nepoznata
      "Svi razgovori snimljeni su uz dopuštenje sugovornika, transkribirani u cijelosti i kodirani prema temama koje su se ponavljale u odgovorima više sugovornika tijekom analize prikupljene građe.", // nepoznata
      "",
      "Nalazi",
    ].join("\n"),
    kraj: [
      "",
      "Zaključak",
      "Dobiveni rezultati u skladu su s prethodnim istraživanjima, ali ih zbog malog broja sugovornika nije moguće poopćiti na cijelu populaciju, što ostaje glavno ograničenje ovog rada i poticaj za daljnja istraživanja.", // djelomicno poznata
      "",
      "Literatura",
      "Kovač, M. (2023). Ankete i uzorkovanje. Rijeka: Sveučilište.",
      "Jurić, S. (2020). Kvalitativne metode. Zadar: Sveučilište.",
      "Perić, D. (2019). Akademsko pisanje. Pula: Fakultet.",
    ].join("\n"),
  };
}

const sPredloskom = (dok, varijanta) => {
  const p = varijanta === "A"
    ? predlozakA(dok.naslov, dok.autori[0] ?? "Student")
    : predlozakB(dok.naslov, dok.autori[0] ?? "Student");
  return { ...dok, tekst: `${p.pocetak}\n${dok.tekst}\n${p.kraj}`, predlozak: varijanta };
};

// ---------- mjerenje prije i poslije istim skupom ----------
function mjeri(dokumenti, kategorijaPara) {
  const prijeIndeks = new MemoryIndex();
  for (const d of dokumenti) dodajOcisceno(prijeIndeks, d.id, d.tekst);
  const poslijeIndeks = new IndeksPredloska();
  for (const d of dokumenti) poslijeIndeks.add(d.id, d.tekst, d.repozitorij);
  const siroviIndeks = new MemoryIndex();
  for (const d of dokumenti) siroviIndeks.add(d.id, d.tekst);

  const poDokumentu = [];
  const parovi = { prije: new Map(), poslije: new Map(), sirovo: new Map() };
  for (const d of dokumenti) {
    const prije = provjeriOcisceno(prijeIndeks, d.tekst, d.id);
    const poslije = poslijeIndeks.check(d.tekst, d.id);
    const sirovo = siroviIndeks.check(d.tekst, d.id);
    poDokumentu.push({
      id: d.id, repozitorij: d.repozitorij, predlozak: d.predlozak ?? null,
      rijeci: normalizeWords(d.tekst).length,
      sirovoPosto: sirovo.similarityPercent,
      prijePosto: prije.similarityPercent,
      poslijePosto: poslije.similarityPercent,
      poslijeSiroviPosto: poslije.siroviPosto,
      poslijeIdfPosto: poslije.idfPosto,
      potisnuteRijeci: poslije.potisnuteRijeci,
      iskljuceneRijeci: poslije.excludedWords,
      najduljiSegment: poslije.najduljiSegmentRijeci,
      najduljiPotisnutiSegment: poslije.najduljiPotisnutiSegmentRijeci,
      dugZajednickiSegment: poslije.dugZajednickiSegment,
    });
    const upisi = (karta, izvjestaj) => {
      const poIzvoru = new Map(izvjestaj.sources.map((s) => [s.sourceId, s.matchedWords]));
      for (const drugi of dokumenti) {
        if (drugi.id === d.id) continue;
        const kat = kategorijaPara(d, drugi);
        const lista = karta.get(kat) ?? [];
        lista.push(izvjestaj.wordCount
          ? ((poIzvoru.get(drugi.id) ?? 0) / izvjestaj.wordCount) * 100 : 0);
        karta.set(kat, lista);
      }
    };
    upisi(parovi.prije, prije);
    upisi(parovi.poslije, poslije);
    upisi(parovi.sirovo, sirovo);
  }
  const paroviSazetak = (karta) =>
    Object.fromEntries([...karta.entries()].map(([k, v]) => [k, sazetakBrojeva(v)]));
  return {
    dokumenata: dokumenti.length,
    poDokumentu: {
      sirovoPosto: sazetakBrojeva(poDokumentu.map((d) => d.sirovoPosto)),
      prijePosto: sazetakBrojeva(poDokumentu.map((d) => d.prijePosto)),
      poslijePosto: sazetakBrojeva(poDokumentu.map((d) => d.poslijePosto)),
      poslijeIdfPosto: sazetakBrojeva(poDokumentu.map((d) => d.poslijeIdfPosto)),
      poslijeSiroviPosto: sazetakBrojeva(poDokumentu.map((d) => d.poslijeSiroviPosto)),
      iskljuceneRijeciMedijan: medijan(poDokumentu.map((d) => d.iskljuceneRijeci)),
      potisnuteRijeciMedijan: medijan(poDokumentu.map((d) => d.potisnuteRijeci)),
      potisnuteRijeciMax: Math.max(...poDokumentu.map((d) => d.potisnuteRijeci)),
      dokumenataSDugimZajednickimSegmentom:
        poDokumentu.filter((d) => d.dugZajednickiSegment).length,
      najduljiSegmentMax: Math.max(...poDokumentu.map((d) => d.najduljiSegment)),
      najduljiPotisnutiSegmentMax:
        Math.max(...poDokumentu.map((d) => d.najduljiPotisnutiSegment)),
    },
    usmjereniParovi: {
      sirovo: paroviSazetak(parovi.sirovo),
      prije: paroviSazetak(parovi.prije),
      poslije: paroviSazetak(parovi.poslije),
    },
    pragUstanovePoslije: pragZaUstanovu(poDokumentu.map((d) => d.poslijePosto)),
    pragUstanovePrije: pragZaUstanovu(poDokumentu.map((d) => d.prijePosto)),
    detaljiPoDokumentu: poDokumentu,
  };
}

// Kopiranje unutar rada s predloskom. Umetak ide na kraj tijela, odmah
// prije zakljucka predloska, dakle uz standardni tekst.
function kopiranje(dokumentiS, dokumentiPravi, duljine, pokusaja = 12) {
  const prijeIndeks = new MemoryIndex();
  for (const d of dokumentiS) dodajOcisceno(prijeIndeks, d.id, d.tekst);
  const poslijeIndeks = new IndeksPredloska();
  for (const d of dokumentiS) poslijeIndeks.add(d.id, d.tekst, d.repozitorij);
  const izvori = dokumentiPravi
    .filter((d) => normalizeWords(d.tekst).length >= 220)
    .slice(0, 20);
  const rezultat = {};
  for (const duljina of duljine) {
    const prije = [], poslije = [];
    for (let i = 0; i < pokusaja; i++) {
      const izvor = izvori[i % izvori.length];
      const metaPravi = dokumentiPravi[(dokumentiPravi.indexOf(izvor) + 9 + i) % dokumentiPravi.length];
      const meta = dokumentiS.find((d) => d.id === metaPravi.id);
      const rijeciIzvora = izvor.tekst.split(/\s+/).filter(Boolean);
      const pocetak = 40 + i * 11;
      const odlomak = rijeciIzvora.slice(pocetak, pocetak + duljina).join(" ");
      // Umetak prije zakljucka: zadnji standardni dio ostaje iza njega.
      const tekstSMeta = meta.tekst.replace("\n4. Zaključak", `\n${odlomak}\n4. Zaključak`);
      const rPrije = provjeriOcisceno(prijeIndeks, tekstSMeta, meta.id);
      const rPoslije = poslijeIndeks.check(tekstSMeta, meta.id);
      const odIzvora = (r) => r.sources.find((s) => s.sourceId === izvor.id)?.matchedWords ?? 0;
      prije.push({ pronaden: odIzvora(rPrije) > 0, pokrivenost: zaokruzi((odIzvora(rPrije) / duljina) * 100, 1) });
      poslije.push({ pronaden: odIzvora(rPoslije) > 0, pokrivenost: zaokruzi((odIzvora(rPoslije) / duljina) * 100, 1) });
    }
    rezultat[duljina] = {
      pokusaja,
      prijePronaden: prije.filter((x) => x.pronaden).length,
      prijePokrivenostMedijan: medijan(prije.map((x) => x.pokrivenost)),
      poslijePronaden: poslije.filter((x) => x.pronaden).length,
      poslijePokrivenostMedijan: medijan(poslije.map((x) => x.pokrivenost)),
      poslijePokrivenostMin: Math.min(...poslije.map((x) => x.pokrivenost)),
    };
  }
  return rezultat;
}

// ---------- postojeci indeks Dabra: ucestalost i parovi, bez zahtjeva ----------
function analizaPostojecegIndeksa() {
  const putanja = new URL("../podaci/dabar-indeks.json", import.meta.url).pathname;
  if (!existsSync(putanja)) return null;
  const zapisi = JSON.parse(readFileSync(putanja, "utf8"));
  const repoOd = (z) => z.id.split(":").at(-1).split("_")[0];
  const poOtisku = new Map();
  zapisi.forEach((z, i) => {
    for (const h of new Set(z.otisci)) {
      const lista = poOtisku.get(h) ?? [];
      lista.push(i);
      poOtisku.set(h, lista);
    }
  });
  const dfRaspodjela = {};
  for (const lista of poOtisku.values()) {
    const kljuc = lista.length >= 5 ? "5+" : String(lista.length);
    dfRaspodjela[kljuc] = (dfRaspodjela[kljuc] ?? 0) + 1;
  }
  const paroviZaPrag = (pragDf) => {
    const parovi = new Map();
    for (const lista of poOtisku.values()) {
      if (lista.length >= pragDf) continue; // potisnut cest otisak
      for (let i = 0; i < lista.length; i++) {
        for (let j = i + 1; j < lista.length; j++) {
          const kljuc = `${lista[i]}|${lista[j]}`;
          parovi.set(kljuc, (parovi.get(kljuc) ?? 0) + 1);
        }
      }
    }
    let istiRepo = 0, razlicitRepo = 0, maxZajednickih = 0;
    for (const [kljuc, zajednickih] of parovi) {
      const [i, j] = kljuc.split("|").map(Number);
      if (repoOd(zapisi[i]) === repoOd(zapisi[j])) istiRepo++;
      else razlicitRepo++;
      maxZajednickih = Math.max(maxZajednickih, zajednickih);
    }
    return { parovaSZajednickim: parovi.size, istiRepozitorij: istiRepo, razlicitRepozitorij: razlicitRepo, maxZajednickihOtisaka: maxZajednickih };
  };
  const poRepozitoriju = {};
  for (const z of zapisi) poRepozitoriju[repoOd(z)] = (poRepozitoriju[repoOd(z)] ?? 0) + 1;
  return {
    zapisa: zapisi.length,
    poRepozitoriju,
    jedinstvenihOtisaka: poOtisku.size,
    raspodjelaUcestalosti: dfRaspodjela,
    bezPotiskivanja: paroviZaPrag(Infinity),
    potisnutiDfNajmanje3: paroviZaPrag(3),
    potisnutiDfNajmanje5: paroviZaPrag(5),
    napomena: "Otisci su od naslova i sazetka. Parovi iz iste serije dijele rijetke otiske (ucestalost 2) i potiskivanje ih namjerno ne uklanja.",
  };
}

// ---------- Dabar: najvise tri OAI stranice ----------
async function dabarStranica(from, until) {
  const url = `https://dabar.srce.hr/oai/?verb=ListRecords&metadataPrefix=oai_dc&from=${from}&until=${until}`;
  const odgovor = await politeFetch(url);
  if (!odgovor.ok) return { url, status: odgovor.status, kandidati: [], zapisa: 0, openAccess: 0 };
  const xml = await odgovor.text();
  const sirovi = [...xml.matchAll(/<record>([\s\S]*?)<\/record>/g)].map((m) => m[1]);
  const { zapisi } = parseOaiPmh(xml);
  const poId = new Map(zapisi.map((z) => [z.identifikator, z]));
  let openAccess = 0;
  const kandidati = [];
  for (const s of sirovi) {
    const id = s.match(/<header>\s*<identifier>([^<]+)<\/identifier>/)?.[1];
    const meta = id ? poId.get(id) : undefined;
    if (!meta) continue;
    const prava = [...s.matchAll(/<dc:rights[^>]*>([^<]+)<\/dc:rights>/g)].map((m) => m[1]);
    if (!prava.some((p) => p.includes("openAccess"))) continue;
    openAccess++;
    if (!meta.sazetak || normalizeWords(meta.sazetak).length < 100) continue;
    kandidati.push({
      id, naslov: meta.naslov, autori: meta.autori, godina: meta.godina,
      poveznica: meta.poveznica, prava,
      repozitorij: id.split(":").at(-1).split("_")[0],
      tekst: [meta.naslov, meta.sazetak].join("\n"),
    });
  }
  return { url, status: odgovor.status, zapisa: sirovi.length, openAccess, kandidati };
}

const stranice = [];
let kandidati = [];
for (const [from, until] of [["2025-01-01", "2025-06-30"], ["2024-01-01", "2024-06-30"], ["2023-01-01", "2023-06-30"]]) {
  const stranica = await dabarStranica(from, until);
  stranice.push({ from, until, status: stranica.status, zapisa: stranica.zapisa, openAccess: stranica.openAccess, kandidata: stranica.kandidati.length });
  const vidjeni = new Set(kandidati.map((k) => k.id));
  kandidati.push(...stranica.kandidati.filter((k) => !vidjeni.has(k.id)));
  if (kandidati.length >= 150) break;
}

// Izbor: najvece skupine istog repozitorija (ista ustanova), do 10 po
// skupini, najdulji sazeci prvi, plus dokumenti iz drugih repozitorija.
const poRepozitoriju = new Map();
for (const k of [...kandidati].sort((a, b) => normalizeWords(b.tekst).length - normalizeWords(a.tekst).length)) {
  poRepozitoriju.set(k.repozitorij, [...(poRepozitoriju.get(k.repozitorij) ?? []), k]);
}
const skupine = [...poRepozitoriju.entries()]
  .filter(([, lista]) => lista.length >= 6)
  .sort((a, b) => b[1].length - a[1].length)
  .slice(0, 4);
const dokumenti = [];
for (const [, lista] of skupine) dokumenti.push(...lista.slice(0, 10));
const uSkupinama = new Set(dokumenti.map((d) => d.id));
for (const [repo, lista] of [...poRepozitoriju.entries()].sort((a, b) => b[1].length - a[1].length)) {
  if (skupine.some(([r]) => r === repo)) continue;
  for (const d of lista.slice(0, 2)) {
    if (dokumenti.length >= 56) break;
    if (!uSkupinama.has(d.id)) dokumenti.push(d);
  }
}
console.log(`kandidata ${kandidati.length}, odabrano ${dokumenti.length}, skupine ${skupine.map(([r, l]) => `${r}:${Math.min(l.length, 10)}`).join(", ")}`);

const istiRepo = (a, b) => (a.repozitorij === b.repozitorij ? "istiRepozitorij" : "razlicitRepozitorij");
const pravi = mjeri(dokumenti, istiRepo);

// Isti predlozak za sve: jedan kolegij, jedna ustanova.
const sviA = dokumenti.map((d) => sPredloskom(d, "A"));
const istiPredlozak = mjeri(sviA, istiRepo);

// Dva predloska: skupina repozitorija odreduje varijantu, kao dvije
// ustanove s vlastitim predloskom u istom indeksu.
const varijantaOd = new Map(skupine.map(([repo], i) => [repo, i % 2 === 0 ? "A" : "B"]));
const mjesano = dokumenti.map((d) => sPredloskom(d, varijantaOd.get(d.repozitorij) ?? "B"));
const razlicitPredlozak = mjeri(mjesano, (a, b) =>
  a.predlozak === b.predlozak ? "istiPredlozak" : "razlicitPredlozak");

const kopiranjeRezultat = kopiranje(sviA, dokumenti, [15, 25, 50]);
const postojeciIndeks = analizaPostojecegIndeksa();

const rijeciPredloska = normalizeWords(sviA[0].tekst).length - normalizeWords(dokumenti[0].tekst).length;
const rezultati = {
  izmjereno: new Date().toISOString(),
  napomena: "Pravi tekst je naslov i sazetak iz Dabra. Predlozak je konstruiran u skripti i dodan na pravi tekst. Tekst nije spremljen, otisci i metapodaci su u isti-kolegij-indeks.json.",
  zahtjevi,
  dabar: {
    stranice,
    kandidataUkupno: kandidati.length,
    odabranoDokumenata: dokumenti.length,
    skupineIstogRepozitorija: Object.fromEntries(skupine.map(([r, l]) => [r, Math.min(l.length, 10)])),
    repozitorijaUkupno: new Set(dokumenti.map((d) => d.repozitorij)).size,
    rijeciMedijan: medijan(dokumenti.map((d) => normalizeWords(d.tekst).length)),
    rijeciUkupno: dokumenti.reduce((s, d) => s + normalizeWords(d.tekst).length, 0),
    rijeciKonstruiranogPredloskaA: rijeciPredloska,
  },
  praviBezPredloska: pravi,
  istiPredlozakZaSve: istiPredlozak,
  dvaPredloska: razlicitPredlozak,
  kopiranjeUnutarPredloska: kopiranjeRezultat,
  postojeciIndeksDabra371: postojeciIndeks,
};
writeFileSync(new URL("rezultati-isti-kolegij.json", import.meta.url), JSON.stringify(rezultati, null, 2));
writeFileSync(new URL("isti-kolegij-indeks.json", import.meta.url), JSON.stringify(
  dokumenti.map((d) => ({
    ...napraviZapis(d.tekst, {
      id: d.id, izvor: "dabar", naslov: d.naslov, autori: d.autori, godina: d.godina,
      poveznica: d.poveznica, licenca: d.prava.join("; "), preuzeto: new Date().toISOString(),
    }),
    repozitorij: d.repozitorij,
    opseg: "naslov i sazetak, bez konstruiranog predloska",
  })),
));

const kratko = (m) => ({
  poDokumentu: m.poDokumentu,
  paroviPrije: m.usmjereniParovi.prije,
  paroviPoslije: m.usmjereniParovi.poslije,
  pragPrije: m.pragUstanovePrije,
  pragPoslije: m.pragUstanovePoslije,
});
console.log(JSON.stringify({
  dabar: rezultati.dabar,
  praviBezPredloska: kratko(pravi),
  istiPredlozakZaSve: kratko(istiPredlozak),
  dvaPredloska: kratko(razlicitPredlozak),
  kopiranjeUnutarPredloska: kopiranjeRezultat,
  postojeciIndeksDabra371: postojeciIndeks,
}, null, 2));
