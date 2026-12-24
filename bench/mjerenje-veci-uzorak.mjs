// Mjerenje na vecem uzorku pravih javnih tekstova. Prototip izvan produkcije.
// Dabar: OAI-PMH metapodaci (CC0, harvest dopusten), samo openAccess zapisi,
// naslov i sazetak. Puni PDF se ne dira: repozitoriji vracaju HTTP 418 na
// strojni zahtjev i zastita se ne zaobilazi. Najvise dvije OAI stranice.
// Wikipedija: puni tekst clanaka hrvatske Wikipedije (CC BY-SA 4.0), javne
// stranice uz robots.txt i Crawl-delay, samo odlomci tijela.
// Tekst zivi samo u memoriji. Na disk idu otisci, metapodaci, poveznica
// (bench/veci-uzorak-indeks.json) i brojevi (bench/rezultati-veci-uzorak.json).
// Uz to se bez novih zahtjeva analizira postojeci indeks otisaka iz Dabra
// (podaci/dabar-indeks.json, 371 zapis) za zajednicke otiske medju radovima.
// Uporaba: node bench/mjerenje-veci-uzorak.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { napraviZapis, parseRobots } from "../src/baza-javnih.ts";
import { parseOaiPmh } from "../src/javni.ts";
import { detaljiParafraze } from "../src/parafraza.ts";
import { MemoryIndex, fingerprints, normalizeWords } from "../src/plagijat.ts";

const UA = "DucturaPlagijat-prototip (kontakt@ductura.org)";
const spavaj = (ms) => new Promise((r) => setTimeout(r, ms));
const zadnjiZahtjev = new Map();
const robotsCache = new Map();
const zahtjevi = [];

async function politeFetch(url) {
  const host = new URL(url).host;
  let pravila = robotsCache.get(host);
  if (!pravila) {
    const r = await fetch(`https://${host}/robots.txt`, { headers: { "User-Agent": UA } });
    pravila = parseRobots(r.ok ? await r.text() : "", "DucturaPlagijat");
    robotsCache.set(host, pravila);
    zadnjiZahtjev.set(host, Date.now());
    zahtjevi.push({ url: `https://${host}/robots.txt`, status: r.status, crawlDelaySekunde: pravila.crawlDelaySekunde ?? null });
    console.log(`robots ${host} status ${r.status} crawlDelay ${pravila.crawlDelaySekunde ?? "-"}`);
  }
  const putanja = new URL(url).pathname;
  if (!pravila.dopusteno(putanja)) return { blokiranoRobots: true, status: null, ok: false };
  const delayMs = Math.max(3000, (pravila.crawlDelaySekunde ?? 0) * 1000);
  const cekaj = (zadnjiZahtjev.get(host) ?? 0) + delayMs - Date.now();
  if (cekaj > 0) await spavaj(cekaj);
  const odgovor = await fetch(url, {
    headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60000),
  });
  zadnjiZahtjev.set(host, Date.now());
  zahtjevi.push({ url, status: odgovor.status });
  console.log(`${new Date().toISOString()} ${odgovor.status} ${url}`);
  return odgovor;
}

const medijan = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0);
const zaokruzi = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const bezDijakritika = (t) => t.replace(/[čćžšđČĆŽŠĐ]/g, (c) =>
  ({ č: "c", ć: "c", ž: "z", š: "s", đ: "d", Č: "C", Ć: "C", Ž: "Z", Š: "S", Đ: "D" })[c]);

function izmjeriDokumente(dokumenti, skupinaOd) {
  const poDokumentu = dokumenti.map((d) => {
    const vremena = [];
    let otisci;
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now();
      otisci = fingerprints(d.tekst);
      vremena.push(performance.now() - t0);
    }
    const rijeci = normalizeWords(d.tekst).length;
    return {
      id: d.id, naslov: d.naslov, poveznica: d.poveznica, skupina: skupinaOd(d),
      rijeci, otisaka: otisci.length,
      jedinstvenihOtisaka: new Set(otisci.map((f) => f.hash)).size,
      otisakaPo1000Rijeci: zaokruzi((otisci.length / rijeci) * 1000, 1),
      vrijemeOtisakaMsMedijan: zaokruzi(medijan(vremena), 3),
    };
  });
  const indeks = new MemoryIndex();
  for (const d of dokumenti) indeks.add(d.id, d.tekst);
  const parovi = [];
  const vremenaProvjere = [];
  const usmjereni = [];
  for (const d of dokumenti) {
    const t0 = performance.now();
    const r = indeks.check(d.tekst, d.id);
    vremenaProvjere.push(performance.now() - t0);
    const rijeci = normalizeWords(d.tekst).length;
    for (const s of r.sources) {
      const izvor = dokumenti.find((x) => x.id === s.sourceId);
      usmjereni.push({
        od: d.id, prema: s.sourceId, podudarnihRijeci: s.matchedWords,
        postoOdDokumenta: zaokruzi((s.matchedWords / rijeci) * 100, 2),
        istaSkupina: skupinaOd(d) === skupinaOd(izvor),
      });
    }
    parovi.push({
      id: d.id, slicnostPosto: r.similarityPercent, podudarnihRijeci: r.matchedWords,
      najjaciIzvor: r.sources[0] ?? null,
      najduljePodudaranjeRijeci: r.matches[0]?.lengthWords ?? 0,
    });
  }
  const postoci = parovi.map((p) => p.slicnostPosto);
  const iste = usmjereni.filter((u) => u.istaSkupina);
  const razlicite = usmjereni.filter((u) => !u.istaSkupina);
  const sazetakParova = (lista) => ({
    usmjerenihParovaSPogotkom: lista.length,
    maxPosto: lista.length ? Math.max(...lista.map((u) => u.postoOdDokumenta)) : 0,
    maxPodudarnihRijeci: lista.length ? Math.max(...lista.map((u) => u.podudarnihRijeci)) : 0,
  });
  return {
    poDokumentu,
    ukupno: {
      dokumenata: dokumenti.length,
      rijeciUkupno: poDokumentu.reduce((s, d) => s + d.rijeci, 0),
      otisakaUkupno: poDokumentu.reduce((s, d) => s + d.otisaka, 0),
      rijeciMedijan: medijan(poDokumentu.map((d) => d.rijeci)),
      otisakaMedijan: medijan(poDokumentu.map((d) => d.otisaka)),
      otisakaPo1000RijeciMedijan: medijan(poDokumentu.map((d) => d.otisakaPo1000Rijeci)),
      vrijemeOtisakaMsMedijan: zaokruzi(medijan(poDokumentu.map((d) => d.vrijemeOtisakaMsMedijan)), 3),
      vrijemeProvjereMsMedijan: zaokruzi(medijan(vremenaProvjere), 3),
      vrijemeProvjereMsMax: zaokruzi(Math.max(...vremenaProvjere), 3),
    },
    slicnostMedjuRazlicitima: {
      poDokumentu: parovi,
      maxPosto: Math.max(...postoci),
      medijanPosto: medijan(postoci),
      dokumenataIznad0: postoci.filter((p) => p > 0).length,
      dokumenataIznad1Posto: postoci.filter((p) => p > 1).length,
      dokumenataIznad5Posto: postoci.filter((p) => p > 5).length,
      najveciParovi: [...usmjereni].sort((a, b) => b.postoOdDokumenta - a.postoOdDokumenta).slice(0, 10),
      istaSkupina: sazetakParova(iste),
      razlicitaSkupina: sazetakParova(razlicite),
    },
  };
}

const SINONIMI_POVRSINA = {
  istraživanje: "studija", istraživanja: "studije", pokazuju: "ukazuju", pokazuje: "ukazuje",
  važan: "značajan", važna: "značajna", važno: "značajno", rezultat: "nalaz", rezultati: "nalazi",
  metoda: "postupak", metode: "postupci", cilj: "svrha", povećava: "podiže", povećanje: "rast",
  smanjuje: "spušta", smanjenje: "pad", utjecaj: "djelovanje", uporaba: "korištenje",
  upotreba: "korištenje", primjena: "korištenje", korištenje: "uporaba", velik: "znatan",
  velika: "znatna", veliki: "znatni", novi: "suvremeni", nova: "suvremena", dobar: "kvalitetan",
  često: "učestalo", problem: "poteškoća", problemi: "poteškoće", rad: "djelo", radovi: "djela",
  autor: "pisac", autori: "pisci", znanje: "znanost", obrazovanje: "školovanje",
  kvaliteta: "kakvoća", ocjena: "vrednovanje", temelj: "osnova", glavni: "osnovni",
  glavna: "osnovna", težak: "zahtjevan", lak: "jednostavan", zbog: "uslijed", također: "isto tako",
  međutim: "ali", stoga: "zato", odnosno: "to jest", primjer: "primjerice", dio: "segment",
  dijelovi: "segmenti", način: "pristup", područje: "domena", sustav: "sistem",
};
function laganaParafraza(odlomak) {
  return bezDijakritika(odlomak.split(/\s+/).map((r) => {
    const cista = r.toLowerCase().replace(/[^\p{L}]/gu, "");
    return SINONIMI_POVRSINA[cista] ?? r;
  }).join(" "));
}
function jacaMehanickaIzmjena(odlomak) {
  // Nije ljudska parafraza: brise svaku petu rijec i mijenja sinonime gdje ih ima.
  const rijeci = laganaParafraza(odlomak).split(/\s+/).filter(Boolean);
  return rijeci.filter((_, i) => i % 5 !== 4).join(" ");
}

function kontroliranoKopiranje(dokumenti, duljine, pokusaja = 12) {
  const indeks = new MemoryIndex();
  for (const d of dokumenti) indeks.add(d.id, d.tekst);
  const izvori = [...dokumenti]
    .filter((d) => normalizeWords(d.tekst).length >= Math.max(...duljine) + 120)
    .sort((a, b) => normalizeWords(b.tekst).length - normalizeWords(a.tekst).length)
    .slice(0, 20);
  const poDuljini = {};
  for (const duljina of duljine) {
    const varijante = { tocnaKopija: [], bezDijakritika: [], laganaParafraza: [], jacaMehanickaIzmjena: [] };
    const parafrazaPostoci = { laganaParafraza: [], jacaMehanickaIzmjena: [] };
    for (let i = 0; i < pokusaja; i++) {
      const izvor = izvori[i % izvori.length];
      const meta = dokumenti[(dokumenti.indexOf(izvor) + 7 + i) % dokumenti.length];
      const rijeciIzvora = izvor.tekst.split(/\s+/).filter(Boolean);
      const pocetak = Math.floor(rijeciIzvora.length / 4) + i * 13;
      const odlomak = rijeciIzvora.slice(pocetak, pocetak + duljina).join(" ");
      const umetci = {
        tocnaKopija: odlomak,
        bezDijakritika: bezDijakritika(odlomak),
        laganaParafraza: laganaParafraza(odlomak),
        jacaMehanickaIzmjena: jacaMehanickaIzmjena(odlomak),
      };
      for (const [ime, umetak] of Object.entries(umetci)) {
        const r = indeks.check(meta.tekst + "\n" + umetak, meta.id);
        const odIzvora = r.sources.find((s) => s.sourceId === izvor.id)?.matchedWords ?? 0;
        varijante[ime].push({
          izvorPronaden: odIzvora > 0,
          pokrivenostUmetkaPosto: zaokruzi((odIzvora / duljina) * 100, 1),
        });
      }
      parafrazaPostoci.laganaParafraza.push(detaljiParafraze(umetci.laganaParafraza, odlomak).postotak);
      parafrazaPostoci.jacaMehanickaIzmjena.push(detaljiParafraze(umetci.jacaMehanickaIzmjena, odlomak).postotak);
    }
    poDuljini[duljina] = {};
    for (const [ime, lista] of Object.entries(varijante)) {
      poDuljini[duljina][ime] = {
        pokusaja: lista.length,
        izvorPronaden: lista.filter((x) => x.izvorPronaden).length,
        pokrivenostMedijanPosto: medijan(lista.map((x) => x.pokrivenostUmetkaPosto)),
        pokrivenostMinPosto: Math.min(...lista.map((x) => x.pokrivenostUmetkaPosto)),
        ...(parafrazaPostoci[ime]
          ? { parafrazaPostotakMedijan: medijan(parafrazaPostoci[ime]), parafrazaPostotakMin: Math.min(...parafrazaPostoci[ime]) }
          : {}),
      };
    }
  }
  // Osnovica parafraze: nepovezani odlomci iste duljine iz razlicitih dokumenata.
  const nepovezani = [];
  for (let i = 0; i < 20 && i + 10 < izvori.length + 10; i++) {
    const a = izvori[i % izvori.length];
    const b = izvori[(i + 10) % izvori.length];
    if (a.id === b.id) continue;
    const odlomak = (d) => d.tekst.split(/\s+/).filter(Boolean).slice(80, 130).join(" ");
    nepovezani.push(detaljiParafraze(odlomak(a), odlomak(b)).postotak);
  }
  return {
    izvoraUKorpusu: dokumenti.length, izvoriZaUmetke: izvori.length, pokusajaPoDuljini: pokusaja,
    poDuljini,
    parafrazaNepovezani50Rijeci: {
      parova: nepovezani.length, medijanPosto: medijan(nepovezani),
      maxPosto: nepovezani.length ? Math.max(...nepovezani) : 0,
    },
  };
}

// ---------- Dabar: OAI stranice novijeg datuma, najvise dvije ----------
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
    if (!meta.sazetak || normalizeWords(meta.sazetak).length < 80) continue;
    kandidati.push({
      id, naslov: meta.naslov, autori: meta.autori, godina: meta.godina,
      poveznica: meta.poveznica, prava,
      repozitorij: id.split(":").at(-1).split("_")[0],
      tekst: [meta.naslov, meta.sazetak].join("\n"),
    });
  }
  return { url, status: odgovor.status, zapisa: sirovi.length, openAccess, kandidati };
}

const dabarStranice = [];
let dabarKandidati = [];
for (const [from, until] of [["2025-01-01", "2025-06-30"], ["2024-01-01", "2024-06-30"]]) {
  const stranica = await dabarStranica(from, until);
  dabarStranice.push({ from, until, status: stranica.status, zapisa: stranica.zapisa, openAccess: stranica.openAccess, kandidata: stranica.kandidati.length });
  const vidjeni = new Set(dabarKandidati.map((k) => k.id));
  dabarKandidati.push(...stranica.kandidati.filter((k) => !vidjeni.has(k.id)));
  if (dabarKandidati.length >= 80) break;
}
// Raznolikost: naizmjence po repozitoriju, unutar njega najdulji sazetak prvi.
const poRepozitoriju = new Map();
for (const k of [...dabarKandidati].sort((a, b) => normalizeWords(b.tekst).length - normalizeWords(a.tekst).length)) {
  poRepozitoriju.set(k.repozitorij, [...(poRepozitoriju.get(k.repozitorij) ?? []), k]);
}
const dabarDokumenti = [];
for (let i = 0; dabarDokumenti.length < 60; i++) {
  let dodano = false;
  for (const lista of poRepozitoriju.values()) {
    if (lista[i] && dabarDokumenti.length < 60) { dabarDokumenti.push(lista[i]); dodano = true; }
  }
  if (!dodano) break;
}
const dabarMjerenje = izmjeriDokumente(dabarDokumenti, (d) => d.repozitorij);
const dabarKopiranje = kontroliranoKopiranje(dabarDokumenti, [8, 11, 15, 25, 50, 100]);

// ---------- Wikipedija: puni tekst, skupine iste teme ----------
const skupine = {
  medicina: ["Srce", "Mozak", "Rak", "Dijabetes", "Hipertenzija", "Virus", "Bakterija", "Cijepljenje"],
  ekonomijaPravo: ["Inflacija", "Bruto domaći proizvod", "Kapitalizam", "Socijalizam", "Ustav", "Porez", "Banka", "Tržište"],
  povijestGeografija: ["Hrvatska", "Split", "Rijeka", "Osijek", "Dubrovnik", "Jadransko more", "Dunav", "Sava", "Velebit", "Rimsko Carstvo", "Drugi svjetski rat", "Domovinski rat"],
  priroda: ["Sunce", "Mjesec", "Zemlja", "Mars", "Atom", "DNK", "Protein", "Šuma", "Klima"],
  tehnika: ["Računalo", "Telefon", "Automobil", "Zrakoplov", "Električna energija", "Robotska ruka"],
  kulturaSport: ["Film", "Kazalište", "Književnost", "Slikarstvo", "Olimpijske igre", "Tenis", "Košarka", "Rukomet"],
};
function tekstIzHtml(html) {
  let tijelo = html.match(/<div class="mw-parser-output"[^>]*>([\s\S]*)/)?.[1] ?? html;
  tijelo = tijelo.split(/<div class="printfooter"|<div id="catlinks"|<div class="catlinks"/)[0];
  tijelo = tijelo
    .replace(/<table[^>]*class="[^"]*(?:navbox|vertical-navbox)[^"]*"[^>]*>[\s\S]*?<\/table>/gi, " ")
    .replace(/<ol class="references"[\s\S]*?<\/ol>/gi, " ")
    .replace(/<div id="toc"[\s\S]*?<\/div>/gi, " ");
  const odlomci = [...tijelo.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => m[1]);
  return (odlomci.length ? odlomci.join("\n") : tijelo)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<sup[^>]*class="[^"]*reference[^"]*"[^>]*>[\s\S]*?<\/sup>/gi, " ")
    .replace(/<span class="mw-editsection"[\s\S]*?<\/span>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (cijeli, tijeloEntiteta) => {
      if (tijeloEntiteta.startsWith("#")) {
        const n = tijeloEntiteta[1] === "x"
          ? parseInt(tijeloEntiteta.slice(2), 16) : parseInt(tijeloEntiteta.slice(1), 10);
        return Number.isNaN(n) ? " " : String.fromCodePoint(n);
      }
      return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }[tijeloEntiteta] ?? " ";
    })
    .replace(/\s+/g, " ")
    .trim();
}
const wikiDokumenti = [];
const wikiPreskoceni = [];
for (const [skupina, naslovi] of Object.entries(skupine)) {
  for (const naslov of naslovi) {
    if (wikiDokumenti.length >= 40) break;
    const poveznica = `https://hr.wikipedia.org/wiki/${encodeURIComponent(naslov.replaceAll(" ", "_"))}`;
    const odgovor = await politeFetch(poveznica);
    if (odgovor.blokiranoRobots || !odgovor.ok) {
      wikiPreskoceni.push({ naslov, razlog: odgovor.blokiranoRobots ? "robots" : `HTTP ${odgovor.status}` });
      continue;
    }
    const rijeci = tekstIzHtml(await odgovor.text()).split(/\s+/).filter(Boolean);
    if (rijeci.length < 1000) {
      wikiPreskoceni.push({ naslov, razlog: `samo ${rijeci.length} rijeci u odlomcima` });
      continue;
    }
    wikiDokumenti.push({
      id: `hrwiki:${naslov}`, naslov, poveznica, skupina,
      autori: ["suradnici hrvatske Wikipedije"],
      tekst: rijeci.slice(0, 7000).join(" "),
      rijeciIzvorno: rijeci.length, skraceno: rijeci.length > 7000,
    });
  }
  if (wikiDokumenti.length >= 40) break;
}
const wikiMjerenje = izmjeriDokumente(wikiDokumenti, (d) => d.skupina);
const wikiKopiranje = kontroliranoKopiranje(wikiDokumenti, [8, 11, 15, 25, 50, 100, 200]);

// Zajednicki korpus: svaki dokument prema svima ostalima iz oba izvora.
const svi = [
  ...dabarDokumenti.map((d) => ({ ...d, skupina: `dabar:${d.repozitorij}` })),
  ...wikiDokumenti,
];
const zajednickoMjerenje = izmjeriDokumente(svi, (d) => d.skupina);

// ---------- postojeci indeks Dabra: 371 zapis, bez novih zahtjeva ----------
let postojeciIndeks = null;
const putanjaIndeksa = new URL("../podaci/dabar-indeks.json", import.meta.url).pathname;
if (existsSync(putanjaIndeksa)) {
  const zapisi = JSON.parse(readFileSync(putanjaIndeksa, "utf8"));
  const poOtisku = new Map();
  zapisi.forEach((z, i) => {
    for (const h of new Set(z.otisci)) {
      const lista = poOtisku.get(h) ?? [];
      lista.push(i);
      poOtisku.set(h, lista);
    }
  });
  const parovi = new Map();
  for (const lista of poOtisku.values()) {
    for (let i = 0; i < lista.length; i++) {
      for (let j = i + 1; j < lista.length; j++) {
        const kljuc = `${lista[i]}|${lista[j]}`;
        parovi.set(kljuc, (parovi.get(kljuc) ?? 0) + 1);
      }
    }
  }
  const repoOd = (z) => z.id.split(":").at(-1).split("_")[0];
  const listaParova = [...parovi.entries()].map(([kljuc, zajednickih]) => {
    const [i, j] = kljuc.split("|").map(Number);
    return {
      a: zapisi[i].id, naslovA: zapisi[i].naslov, b: zapisi[j].id, naslovB: zapisi[j].naslov,
      istiRepozitorij: repoOd(zapisi[i]) === repoOd(zapisi[j]),
      zajednickihOtisaka: zajednickih,
      manjiBrojOtisaka: Math.min(zapisi[i].otisci.length, zapisi[j].otisci.length),
    };
  }).sort((x, y) => y.zajednickihOtisaka - x.zajednickihOtisaka);
  const ukupnoParova = (zapisi.length * (zapisi.length - 1)) / 2;
  postojeciIndeks = {
    zapisa: zapisi.length,
    otisakaUkupno: zapisi.reduce((s, z) => s + z.otisci.length, 0),
    rijeciUkupno: zapisi.reduce((s, z) => s + (z.brojRijeci ?? 0), 0),
    parovaUkupno: ukupnoParova,
    parovaSZajednickimOtiskom: listaParova.length,
    parovaIstogRepozitorijaSZajednickim: listaParova.filter((p) => p.istiRepozitorij).length,
    maxZajednickihOtisaka: listaParova[0]?.zajednickihOtisaka ?? 0,
    najveciParovi: listaParova.slice(0, 10),
    napomena: "Otisci su od naslova i sazetka. Zajednicki otisak znaci zajednicki niz od 8 rijeci koji je winnowing odabrao u oba zapisa.",
  };
}

// ---------- izlaz: otisci + metapodaci + poveznica, bez teksta ----------
const indeksZapisi = [
  ...dabarDokumenti.map((d) => ({
    ...napraviZapis(d.tekst, {
      id: d.id, izvor: "dabar", naslov: d.naslov, autori: d.autori, godina: d.godina,
      poveznica: d.poveznica, licenca: d.prava.join("; "), preuzeto: new Date().toISOString(),
    }),
    opseg: "naslov i sazetak",
  })),
  ...wikiDokumenti.map((d) => ({
    ...napraviZapis(d.tekst, {
      id: d.id, izvor: "wikipedija", naslov: d.naslov, autori: d.autori,
      poveznica: d.poveznica, licenca: "CC BY-SA 4.0", preuzeto: new Date().toISOString(),
    }),
    opseg: d.skraceno ? "clanak, prvih 7000 rijeci" : "cijeli clanak",
  })),
];
writeFileSync(new URL("veci-uzorak-indeks.json", import.meta.url), JSON.stringify(indeksZapisi));

const rezultati = {
  izmjereno: new Date().toISOString(),
  napomena: "Tekst nije spremljen. Otisci i metapodaci: veci-uzorak-indeks.json.",
  zahtjevi,
  dabar: {
    stranice: dabarStranice,
    kandidataUkupno: dabarKandidati.length,
    repozitorijiUzorak: [...new Set(dabarDokumenti.map((d) => d.repozitorij))],
    mjerenjeSazetaka: dabarMjerenje, kontroliranoKopiranje: dabarKopiranje,
  },
  wikipedija: {
    clanaka: wikiDokumenti.length, preskoceni: wikiPreskoceni,
    skupine: Object.fromEntries(Object.keys(skupine).map((s) => [s, wikiDokumenti.filter((d) => d.skupina === s).length])),
    izvornoRijeci: wikiDokumenti.map((d) => ({ naslov: d.naslov, rijeciIzvorno: d.rijeciIzvorno, skraceno: d.skraceno })),
    mjerenje: wikiMjerenje, kontroliranoKopiranje: wikiKopiranje,
  },
  zajednickiKorpus: {
    ukupno: zajednickoMjerenje.ukupno,
    slicnostMedjuRazlicitima: {
      maxPosto: zajednickoMjerenje.slicnostMedjuRazlicitima.maxPosto,
      medijanPosto: zajednickoMjerenje.slicnostMedjuRazlicitima.medijanPosto,
      dokumenataIznad0: zajednickoMjerenje.slicnostMedjuRazlicitima.dokumenataIznad0,
      dokumenataIznad1Posto: zajednickoMjerenje.slicnostMedjuRazlicitima.dokumenataIznad1Posto,
      dokumenataIznad5Posto: zajednickoMjerenje.slicnostMedjuRazlicitima.dokumenataIznad5Posto,
      najveciParovi: zajednickoMjerenje.slicnostMedjuRazlicitima.najveciParovi,
    },
  },
  postojeciIndeksDabra: postojeciIndeks,
};
writeFileSync(new URL("rezultati-veci-uzorak.json", import.meta.url), JSON.stringify(rezultati, null, 2));
console.log(JSON.stringify({
  zahtjeva: zahtjevi.length,
  dabar: {
    stranice: dabarStranice, uzorak: dabarDokumenti.length,
    repozitoriji: rezultati.dabar.repozitorijiUzorak,
    ukupno: dabarMjerenje.ukupno,
    slicnost: { max: dabarMjerenje.slicnostMedjuRazlicitima.maxPosto, medijan: dabarMjerenje.slicnostMedjuRazlicitima.medijanPosto, iznad0: dabarMjerenje.slicnostMedjuRazlicitima.dokumenataIznad0, iznad1: dabarMjerenje.slicnostMedjuRazlicitima.dokumenataIznad1Posto },
    kopiranje: dabarKopiranje.poDuljini,
    parafrazaNepovezani: dabarKopiranje.parafrazaNepovezani50Rijeci,
  },
  wikipedija: {
    clanaka: wikiDokumenti.length, preskoceni: wikiPreskoceni, skupine: rezultati.wikipedija.skupine,
    ukupno: wikiMjerenje.ukupno,
    slicnost: { max: wikiMjerenje.slicnostMedjuRazlicitima.maxPosto, medijan: wikiMjerenje.slicnostMedjuRazlicitima.medijanPosto, iznad0: wikiMjerenje.slicnostMedjuRazlicitima.dokumenataIznad0, iznad1: wikiMjerenje.slicnostMedjuRazlicitima.dokumenataIznad1Posto, istaSkupina: wikiMjerenje.slicnostMedjuRazlicitima.istaSkupina },
    kopiranje: wikiKopiranje.poDuljini,
    parafrazaNepovezani: wikiKopiranje.parafrazaNepovezani50Rijeci,
  },
  zajednicki: rezultati.zajednickiKorpus,
  postojeciIndeksDabra: postojeciIndeks,
}, null, 2));
