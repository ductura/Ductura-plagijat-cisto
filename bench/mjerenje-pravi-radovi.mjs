// Mjerenje na pravim javnim tekstovima. Prototip izvan produkcije.
// Dabar: jedna OAI-PMH stranica (metapodaci CC0, harvest dopusten;
// politika podataka dopusta indeksiranje cjelovitih tekstova, ali ne
// posluzivanje teksta). Samo openAccess zapisi. Pokusaj punog PDF-a na
// najvise 6 razlicitih hostova, uz robots.txt i pauzu od najmanje 3 s;
// 403/418/429 znaci da se host vise ne dira i zastita se ne zaobilazi.
// Tekst zivi samo u memoriji. Na disk idu otisci, metapodaci, poveznica
// (bench/pravi-radovi-indeks.json) i brojevi (bench/rezultati-pravi-radovi.json).
// Ako puni tekst Dabra nije dostupan, puni tekst se mjeri na hrvatskoj
// Wikipediji (CC BY-SA 4.0), javne stranice clanaka uz robots i Crawl-delay.
// Uporaba: node bench/mjerenje-pravi-radovi.mjs
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { napraviZapis, parseRobots } from "../src/baza-javnih.ts";
import { parseOaiPmh } from "../src/javni.ts";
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
    zahtjevi.push({ url: `https://${host}/robots.txt`, status: r.status });
  }
  const putanja = new URL(url).pathname;
  if (!pravila.dopusteno(putanja)) return { blokiranoRobots: true, status: null };
  const delayMs = Math.max(3000, (pravila.crawlDelaySekunde ?? 0) * 1000);
  const cekaj = (zadnjiZahtjev.get(host) ?? 0) + delayMs - Date.now();
  if (cekaj > 0) await spavaj(cekaj);
  const odgovor = await fetch(url, {
    headers: { "User-Agent": UA }, signal: AbortSignal.timeout(45000),
  });
  zadnjiZahtjev.set(host, Date.now());
  zahtjevi.push({ url, status: odgovor.status });
  console.log(`${new Date().toISOString()} ${odgovor.status} ${url}`);
  return odgovor;
}

const medijan = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const zaokruzi = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;

function izmjeriDokumente(dokumenti, ponavljanja) {
  // dokumenti: {id, naslov, poveznica, tekst, ...} tekst se ne sprema
  const poDokumentu = dokumenti.map((d) => {
    const vremena = [];
    let otisci;
    for (let i = 0; i < ponavljanja; i++) {
      const t0 = performance.now();
      otisci = fingerprints(d.tekst);
      vremena.push(performance.now() - t0);
    }
    const jedinstveni = new Set(otisci.map((f) => f.hash)).size;
    return {
      id: d.id, naslov: d.naslov, poveznica: d.poveznica,
      rijeci: normalizeWords(d.tekst).length,
      otisaka: otisci.length, jedinstvenihOtisaka: jedinstveni,
      otisakaPo1000Rijeci: zaokruzi((otisci.length / normalizeWords(d.tekst).length) * 1000, 1),
      vrijemeOtisakaMsMedijan: zaokruzi(medijan(vremena), 3),
    };
  });
  // Slicnost medju razlicitim pravim dokumentima: svaki prema indeksu ostalih.
  const indeks = new MemoryIndex();
  for (const d of dokumenti) indeks.add(d.id, d.tekst);
  const parovi = [];
  const vremenaProvjere = [];
  for (const d of dokumenti) {
    const t0 = performance.now();
    const r = indeks.check(d.tekst, d.id);
    vremenaProvjere.push(performance.now() - t0);
    parovi.push({
      id: d.id, slicnostPosto: r.similarityPercent, podudarnihRijeci: r.matchedWords,
      najjaciIzvor: r.sources[0] ?? null,
      najduljePodudaranjeRijeci: r.matches[0]?.lengthWords ?? 0,
    });
  }
  const postoci = parovi.map((p) => p.slicnostPosto);
  return {
    poDokumentu,
    ukupno: {
      dokumenata: dokumenti.length,
      rijeciUkupno: poDokumentu.reduce((s, d) => s + d.rijeci, 0),
      otisakaUkupno: poDokumentu.reduce((s, d) => s + d.otisaka, 0),
      jedinstvenihOtisakaUkupno: poDokumentu.reduce((s, d) => s + d.jedinstvenihOtisaka, 0),
      rijeciMedijan: medijan(poDokumentu.map((d) => d.rijeci)),
      otisakaMedijan: medijan(poDokumentu.map((d) => d.otisaka)),
      vrijemeOtisakaMsMedijan: zaokruzi(medijan(poDokumentu.map((d) => d.vrijemeOtisakaMsMedijan)), 3),
      vrijemeProvjereMsMedijan: zaokruzi(medijan(vremenaProvjere), 3),
    },
    slicnostMedjuRazlicitima: {
      poDokumentu: parovi,
      maxPosto: Math.max(...postoci),
      medijanPosto: medijan(postoci),
      dokumenataIznad0: postoci.filter((p) => p > 0).length,
      dokumenataIznad1Posto: postoci.filter((p) => p > 1).length,
      dokumenataIznad5Posto: postoci.filter((p) => p > 5).length,
    },
  };
}

function kontroliranoKopiranje(dokumenti, duljinaOdlomka) {
  const izvor = [...dokumenti].sort((a, b) => normalizeWords(b.tekst).length - normalizeWords(a.tekst).length)[0];
  const meta = dokumenti.find((d) => d.id !== izvor.id);
  const rijeciIzvora = izvor.tekst.split(/\s+/).filter(Boolean);
  const pocetak = Math.floor(rijeciIzvora.length / 3);
  const odlomak = rijeciIzvora.slice(pocetak, pocetak + duljinaOdlomka).join(" ");
  const bezKvacica = odlomak.replace(/[čćžšđČĆŽŠĐ]/g, (c) =>
    ({ č: "c", ć: "c", ž: "z", š: "s", đ: "d", Č: "C", Ć: "C", Ž: "Z", Š: "S", Đ: "D" })[c]);
  const indeks = new MemoryIndex();
  indeks.add(izvor.id, izvor.tekst);
  const varijante = {};
  for (const [ime, umetak] of [["tocnaKopija", odlomak], ["bezDijakritika", bezKvacica]]) {
    const cilj = meta.tekst + "\n" + umetak;
    const t0 = performance.now();
    const r = indeks.check(cilj);
    varijante[ime] = {
      umetnutoRijeci: duljinaOdlomka,
      ciljRijeciUkupno: r.wordCount,
      podudarnihRijeci: r.matchedWords,
      udioUmetkaPokivenPosto: zaokruzi((r.matchedWords / duljinaOdlomka) * 100, 1),
      slicnostCiljaPosto: r.similarityPercent,
      najduljePodudaranjeRijeci: r.matches[0]?.lengthWords ?? 0,
      izvorPronaden: r.sources[0]?.sourceId === izvor.id,
      vrijemeMs: zaokruzi(performance.now() - t0, 3),
    };
  }
  return { izvorId: izvor.id, izvorNaslov: izvor.naslov, ciljId: meta.id, ciljNaslov: meta.naslov, varijante };
}

// ---------- Dabar: jedna OAI stranica ----------
const oaiUrl = "https://dabar.srce.hr/oai/?verb=ListRecords&metadataPrefix=oai_dc";
const oaiOdgovor = await politeFetch(oaiUrl);
if (!oaiOdgovor.ok) throw new Error(`OAI HTTP ${oaiOdgovor.status}`);
const xml = await oaiOdgovor.text();
const sirovi = [...xml.matchAll(/<record>([\s\S]*?)<\/record>/g)].map((m) => m[1]);
const { zapisi } = parseOaiPmh(xml);
const poId = new Map(zapisi.map((z) => [z.identifikator, z]));

const pravaBrojanje = {};
let openAccess = 0;
const kandidati = [];
for (const s of sirovi) {
  const id = s.match(/<header>\s*<identifier>([^<]+)<\/identifier>/)?.[1];
  const meta = id ? poId.get(id) : undefined;
  if (!meta) continue;
  const prava = [...s.matchAll(/<dc:rights[^>]*>([^<]+)<\/dc:rights>/g)].map((m) => m[1]);
  for (const p of prava) pravaBrojanje[p] = (pravaBrojanje[p] ?? 0) + 1;
  if (!prava.some((p) => p.includes("openAccess"))) continue;
  openAccess++;
  const sazetakRijeci = meta.sazetak ? normalizeWords(meta.sazetak).length : 0;
  if (sazetakRijeci < 80) continue;
  const base = s.match(/<baseURL>(https?:\/\/[^<]+)<\/baseURL>/)?.[1];
  const lokalni = [...s.matchAll(/<identifier>oai:[^<]+:([A-Za-z0-9]+)_(\d+)<\/identifier>/g)].at(-1);
  const pdfUrl = base && lokalni
    ? `https://${new URL(base).host}/islandora/object/${lokalni[1]}%3A${lokalni[2]}/datastream/PDF/view`
    : null;
  kandidati.push({
    id, naslov: meta.naslov, autori: meta.autori, godina: meta.godina,
    poveznica: meta.poveznica ?? pdfUrl, pdfUrl, prava,
    repozitorij: id.split(":").at(-1).split("_")[0],
    tekst: [meta.naslov, meta.sazetak].join("\n"),
  });
}
// Raznolikost: round-robin po repozitoriju, unutar njega najdulji sazetak prvi.
const poRepozitoriju = new Map();
for (const k of kandidati.sort((a, b) => normalizeWords(b.tekst).length - normalizeWords(a.tekst).length)) {
  poRepozitoriju.set(k.repozitorij, [...(poRepozitoriju.get(k.repozitorij) ?? []), k]);
}
const dabarDokumenti = [];
for (let i = 0; dabarDokumenti.length < 15; i++) {
  let dodano = false;
  for (const lista of poRepozitoriju.values()) {
    if (lista[i] && dabarDokumenti.length < 15) { dabarDokumenti.push(lista[i]); dodano = true; }
  }
  if (!dodano) break;
}

// Pokusaj punog teksta: najvise 6 razlicitih hostova. --bez-pdf preskace
// pokusaje, da se host koji je vec vratio 418 ne dira ponovno isti dan.
const bezPdf = process.argv.includes("--bez-pdf");
const pdfPokusaji = bezPdf
  ? [{ ishod: "preskoceno u ovom pokretanju (--bez-pdf), vidi nalaz za ranije pokusaje" }]
  : [];
const vidjeniHostovi = new Set();
for (const d of dabarDokumenti) {
  if (bezPdf || pdfPokusaji.length >= 6 || !d.pdfUrl) continue;
  const host = new URL(d.pdfUrl).host;
  if (vidjeniHostovi.has(host)) continue;
  vidjeniHostovi.add(host);
  try {
    const r = await politeFetch(d.pdfUrl);
    if (r.blokiranoRobots) { pdfPokusaji.push({ id: d.id, host, ishod: "robots zabranjuje" }); continue; }
    if (!r.ok) { pdfPokusaji.push({ id: d.id, host, ishod: `HTTP ${r.status}` }); continue; }
    const pdf = Buffer.from(await r.arrayBuffer());
    if (!pdf.subarray(0, 4).equals(Buffer.from("%PDF"))) {
      pdfPokusaji.push({ id: d.id, host, ishod: "odgovor nije PDF", bajtova: pdf.length });
      continue;
    }
    const t0 = performance.now();
    const tekst = execFileSync("pdftotext", ["-", "-"], { input: pdf, maxBuffer: 64 * 1024 * 1024 }).toString("utf8");
    pdfPokusaji.push({
      id: d.id, host, ishod: "PDF preuzet", bajtova: pdf.length,
      rijeci: normalizeWords(tekst).length, otisaka: fingerprints(tekst).length,
      vrijemeIzvlacenjaIOtisakaMs: zaokruzi(performance.now() - t0, 1),
    });
  } catch (e) {
    pdfPokusaji.push({ id: d.id, host, ishod: `greska: ${e.message}` });
  }
}

const dabarMjerenje = izmjeriDokumente(dabarDokumenti, 5);
const dabarKopiranje = kontroliranoKopiranje(dabarDokumenti, 50);

// ---------- Wikipedija: puni tekst, CC BY-SA 4.0 ----------
// robots.txt hr.wikipedije zabranjuje /w/ i /api/ za genericki agent, pa se
// citaju javne stranice clanaka /wiki/... uz Crawl-delay iz robots.txt.
const naslovi = [
  "Fotosinteza", "Umjetna inteligencija", "Klimatske promjene", "Zagreb",
  "Nikola Tesla", "Evolucija", "Internet", "Demokracija", "Glazba",
  "Nogomet", "Ocean", "Vulkan", "Ekonomija", "Pravo", "Gravitacija", "Antibiotik",
];
function tekstIzHtml(html) {
  let tijelo = html.match(/<div class="mw-parser-output"[^>]*>([\s\S]*)/)?.[1] ?? html;
  // Bez podnozja stranice, kategorija i navigacijskih predlozaka: to nije
  // tekst clanka i dijelilo bi se medju svim clancima (lazna slicnost).
  tijelo = tijelo.split(/<div class="printfooter"|<div id="catlinks"|<div class="catlinks"/)[0];
  tijelo = tijelo
    .replace(/<table[^>]*class="[^"]*(?:navbox|vertical-navbox)[^"]*"[^>]*>[\s\S]*?<\/table>/gi, " ")
    .replace(/<ol class="references"[\s\S]*?<\/ol>/gi, " ")
    .replace(/<div id="toc"[\s\S]*?<\/div>/gi, " ");
  // Samo odlomci tijela clanka: tablice, popisi, predlosci i poveznice na
  // kraju dijele se medju clancima i nisu sadrzaj koji se mjeri.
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
for (const naslov of naslovi) {
  if (wikiDokumenti.length >= 12) break;
  const poveznica = `https://hr.wikipedia.org/wiki/${encodeURIComponent(naslov.replaceAll(" ", "_"))}`;
  const odgovor = await politeFetch(poveznica);
  if (odgovor.blokiranoRobots || !odgovor.ok) {
    console.log(`preskacem ${naslov}: ${odgovor.blokiranoRobots ? "robots" : odgovor.status}`);
    continue;
  }
  const rijeci = tekstIzHtml(await odgovor.text()).split(/\s+/).filter(Boolean);
  if (rijeci.length < 1200) continue;
  wikiDokumenti.push({
    id: `hrwiki:${naslov}`, naslov, poveznica,
    autori: ["suradnici hrvatske Wikipedije"],
    tekst: rijeci.slice(0, 7000).join(" "),
    rijeciIzvorno: rijeci.length, skraceno: rijeci.length > 7000,
  });
}
const wikiMjerenje = izmjeriDokumente(wikiDokumenti, 3);
const wikiKopiranje = kontroliranoKopiranje(wikiDokumenti, 120);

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
writeFileSync(new URL("pravi-radovi-indeks.json", import.meta.url), JSON.stringify(indeksZapisi));

const rezultati = {
  izmjereno: new Date().toISOString(),
  napomena: "Tekst nije spremljen. Otisci i metapodaci: pravi-radovi-indeks.json.",
  zahtjevi,
  dabar: {
    oaiStranicaZapisa: sirovi.length, openAccess, kandidataSaSazetkom80Plus: kandidati.length,
    pravaNaStranici: pravaBrojanje,
    repozitorijiUzorak: [...new Set(dabarDokumenti.map((d) => d.repozitorij))],
    pdfPokusaji, mjerenjeSazetaka: dabarMjerenje, kontroliranoKopiranje: dabarKopiranje,
  },
  wikipedija: {
    clanaka: wikiDokumenti.length,
    izvornoRijeci: wikiDokumenti.map((d) => ({ naslov: d.naslov, rijeciIzvorno: d.rijeciIzvorno, skraceno: d.skraceno })),
    mjerenje: wikiMjerenje, kontroliranoKopiranje: wikiKopiranje,
  },
};
writeFileSync(new URL("rezultati-pravi-radovi.json", import.meta.url), JSON.stringify(rezultati, null, 2));
console.log(JSON.stringify({
  zahtjeva: zahtjevi.length,
  dabar: {
    stranica: sirovi.length, openAccess, uzorak: dabarDokumenti.length,
    repozitoriji: rezultati.dabar.repozitorijiUzorak, pdfPokusaji,
    ukupno: dabarMjerenje.ukupno,
    slicnostMax: dabarMjerenje.slicnostMedjuRazlicitima.maxPosto,
    slicnostMedijan: dabarMjerenje.slicnostMedjuRazlicitima.medijanPosto,
    kopiranje: dabarKopiranje.varijante,
  },
  wikipedija: {
    clanaka: wikiDokumenti.length, ukupno: wikiMjerenje.ukupno,
    slicnostMax: wikiMjerenje.slicnostMedjuRazlicitima.maxPosto,
    slicnostMedijan: wikiMjerenje.slicnostMedjuRazlicitima.medijanPosto,
    iznad1: wikiMjerenje.slicnostMedjuRazlicitima.dokumenataIznad1Posto,
    kopiranje: wikiKopiranje.varijante,
  },
}, null, 2));
