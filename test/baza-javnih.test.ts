import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BazaJavnih, cdxUpitUrl, filtrirajCdx, napraviZapis, ocjeniIzvor,
  oaiListRecordsUrl, parseCdx, parseRobots, sljedeciFrom, warcRange,
} from "../src/baza-javnih.ts";

// Mali uzorak uvoza: tri javna izvora, tekst postoji samo u testu.
const TEKST_DABAR =
  "U ovom radu istrazuje se kako studenti pisu seminarske radove uz pomoc " +
  "digitalnih alata i kako nastavnici prate nastanak teksta kroz verzije " +
  "komentare i izvore tijekom cijelog semestra na fakultetu u Zagrebu.";
const TEKST_WEB =
  "Javna stranica fakulteta objavljuje pravila o koristenju umjetne " +
  "inteligencije u nastavi i obvezu studenata da prijave svaku uporabu " +
  "alata u seminarskom radu prije predaje konacne verzije nastavniku.";

function uzorak(): BazaJavnih {
  const baza = new BazaJavnih();
  baza.dodaj(napraviZapis(TEKST_DABAR, {
    id: "oai:dabar:123", izvor: "dabar", naslov: "Pisanje uz digitalne alate",
    autori: ["Primjer Autor"], godina: 2025,
    poveznica: "https://urn.nsk.hr/urn:nbn:hr:123", licenca: "CC BY 4.0",
    preuzeto: "2026-12-16",
  }));
  baza.dodaj(napraviZapis(TEKST_WEB, {
    id: "https://fakultet.hr/pravila#ABC", izvor: "commoncrawl",
    autori: [], poveznica: "https://fakultet.hr/pravila",
    preuzeto: "2026-12-16", digest: "ABC",
  }));
  return baza;
}

test("zapis cuva samo otiske i poveznicu, bez teksta", () => {
  const z = napraviZapis(TEKST_DABAR, {
    id: "x", izvor: "dabar", autori: [], poveznica: "https://primjer.hr",
    preuzeto: "2026-12-16",
  });
  assert.ok(z.otisci.length > 0);
  assert.ok(z.otisci.every((h) => /^[0-9a-f]{32}$/.test(h)));
  const serijalizirano = JSON.stringify(z);
  assert.ok(!serijalizirano.includes("istrazuje se kako studenti"));
  assert.equal(z.brojRijeci, 32);
});

test("provjera nalazi prepisani odlomak i vraca poveznicu izvora", () => {
  const baza = uzorak();
  const rad = "Uvod mog rada. " + TEKST_WEB + " Zakljucak je moj.";
  const ishod = baza.provjeri(rad);
  assert.ok(ishod.postotak > 50);
  assert.equal(ishod.pogoci[0].poveznica, "https://fakultet.hr/pravila");
});

test("nepovezan tekst nema pogodaka", () => {
  const ishod = uzorak().provjeri(
    "Kuhanje rize zahtijeva strpljenje vodu sol i poklopac na laganoj vatri " +
    "dvadeset minuta bez mijesanja dok zrna ne omeksaju potpuno i ravnomjerno.",
  );
  assert.equal(ishod.postotak, 0);
  assert.equal(ishod.pogoci.length, 0);
});

test("deduplikacija po id-u i po digestu sadrzaja", () => {
  const baza = uzorak();
  const isti = napraviZapis(TEKST_WEB, {
    id: "drugi-id", izvor: "commoncrawl", autori: [],
    poveznica: "https://fakultet.hr/pravila", preuzeto: "2026-12-16", digest: "ABC",
  });
  assert.equal(baza.dodaj(isti), false);
  assert.equal(baza.statistika().zapisa, 2);
});

test("uklanjanje po zahtjevu brise zapis i otiske", () => {
  const baza = uzorak();
  assert.equal(baza.ukloni("oai:dabar:123"), true);
  assert.equal(baza.ukloni("oai:dabar:123"), false);
  const ishod = baza.provjeri(TEKST_DABAR);
  assert.equal(ishod.pogoci.length, 0);
});

test("robots: specificna grupa, Allow i crawl-delay", () => {
  const r = parseRobots(
    "User-agent: *\nDisallow: /privatno/\n\n" +
    "User-agent: DucturaPlagijat\nDisallow: /admin/\nAllow: /admin/javni/\nCrawl-delay: 5\n",
  );
  assert.equal(r.dopusteno("/admin/stranica"), false);
  assert.equal(r.dopusteno("/admin/javni/dokument"), true);
  assert.equal(r.dopusteno("/privatno/x"), true); // specificna grupa ima prednost
  assert.equal(r.crawlDelaySekunde, 5);
});

test("robots: bez pravila sve je dopusteno, zvjezdica i dolar rade", () => {
  assert.equal(parseRobots("").dopusteno("/bilo-sto"), true);
  const r = parseRobots("User-agent: *\nDisallow: /*.pdf$\n");
  assert.equal(r.dopusteno("/rad.pdf"), false);
  assert.equal(r.dopusteno("/rad.pdf.html"), true);
});

test("licencna vrata: slobodna, ogranicena, paywall, opt-out", () => {
  assert.equal(ocjeniIzvor({ robotsDopusteno: true, licenca: "CC BY 4.0" }).odluka, "indeksiraj");
  assert.equal(ocjeniIzvor({ robotsDopusteno: true, licenca: "CC0" }).odluka, "indeksiraj");
  assert.equal(ocjeniIzvor({ robotsDopusteno: true, licenca: "CC BY-ND 4.0" }).odluka, "samo-metapodaci");
  assert.equal(ocjeniIzvor({ robotsDopusteno: true, paywall: true }).odluka, "preskoci");
  assert.equal(ocjeniIzvor({ robotsDopusteno: false }).odluka, "preskoci");
  assert.equal(ocjeniIzvor({ robotsDopusteno: true, tdmOptOut: true }).odluka, "preskoci");
  for (const licenca of [undefined, "CC BY-NC 4.0", "CC BY NC 4.0", "info:eu-repo/semantics/openAccess"]) {
    assert.equal(ocjeniIzvor({ robotsDopusteno: true, licenca }).odluka, "samo-metapodaci");
  }
});

test("CDX parser i filter: status, mime, .hr, dedupe po digestu", () => {
  const odgovor = [
    JSON.stringify({ url: "https://fakultet.hr/a", timestamp: "20261101", status: "200", mime: "text/html", digest: "D1", filename: "f.warc.gz", offset: "100", length: "50" }),
    JSON.stringify({ url: "https://fakultet.hr/a", timestamp: "20261201", status: "200", mime: "text/html", digest: "D1" }),
    JSON.stringify({ url: "https://example.com/b", timestamp: "20261201", status: "200", mime: "text/html", digest: "D2" }),
    JSON.stringify({ url: "https://fakultet.hr/c.pdf", timestamp: "20261201", status: "200", mime: "application/pdf", digest: "D3" }),
    JSON.stringify({ url: "https://fakultet.hr/d", timestamp: "20261201", status: "404", mime: "text/html", digest: "D4" }),
    "ovo nije json",
  ].join("\n");
  const svi = parseCdx(odgovor);
  assert.equal(svi.length, 5);
  const hr = filtrirajCdx(svi, { samoHr: true });
  assert.equal(hr.length, 1);
  assert.equal(hr[0].digest, "D1");
});

test("CDX upit i WARC range zaglavlje", () => {
  const url = cdxUpitUrl("CC-MAIN-2026-43", "*.hr/*", 50);
  assert.ok(url.startsWith("https://index.commoncrawl.org/CC-MAIN-2026-43-index?"));
  assert.ok(url.includes("output=json"));
  assert.equal(warcRange("100", "50"), "bytes=100-149");
  assert.throws(() => warcRange("-1", "50"));
});

test("OAI URL: set i from, token sam, inkrementalni from", () => {
  const url = oaiListRecordsUrl("https://dabar.srce.hr/oai", { from: "2026-12-01" });
  assert.ok(url.includes("verb=ListRecords"));
  assert.ok(url.includes("metadataPrefix=oai_dc"));
  assert.ok(url.includes("from=2026-12-01"));
  const token = oaiListRecordsUrl("https://dabar.srce.hr/oai", { resumptionToken: "abc", from: "2026-12-01" });
  assert.ok(token.includes("resumptionToken=abc"));
  assert.ok(!token.includes("metadataPrefix"));
  assert.equal(sljedeciFrom("2026-12-16T10:00:00Z"), "2026-12-15");
});

test("statistika procjenjuje velicinu bez teksta", () => {
  const s = uzorak().statistika();
  assert.equal(s.zapisa, 2);
  assert.ok(s.otisaka > 0);
  assert.ok(s.procjenaBajtova < 100_000);
});
