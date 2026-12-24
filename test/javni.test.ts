import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseOaiPmh, CrossrefKlijent, parseCrossrefOdgovor,
  podijeliRecenice, pripremiUpiteZaFraze, pretraziTocneFraze,
  MAX_UPITA_FRAZA, type FetchFn,
} from "../src/javni.ts";

// Primjer OAI-PMH ListRecords odgovora u obliku kakav vraćaju Dabar i
// repozitoriji (oai_dc). Fiktivni podaci, bez mreže.
const OAI_XML = `<?xml version="1.0" encoding="UTF-8"?>
<OAI-PMH xmlns="http://www.openarchives.org/OAI/2.0/">
  <responseDate>2026-12-16T02:00:00Z</responseDate>
  <request verb="ListRecords" metadataPrefix="oai_dc">https://repozitorij.primjer.hr/oai</request>
  <ListRecords>
    <record>
      <header>
        <identifier>oai:repozitorij.primjer.hr:1234</identifier>
        <datestamp>2025-09-01</datestamp>
      </header>
      <metadata>
        <oai_dc:dc xmlns:oai_dc="http://www.openarchives.org/OAI/2.0/oai_dc/"
                   xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:title>Umjetna inteligencija &amp; pravila na fakultetima</dc:title>
          <dc:creator>Horvat, Ana</dc:creator>
          <dc:creator>Kovač, Ivan</dc:creator>
          <dc:description>Kratak opis.</dc:description>
          <dc:description><![CDATA[Rad istražuje kako fakulteti uređuju uporabu umjetne
            inteligencije u nastavi i ocjenjivanju studentskih radova.]]></dc:description>
          <dc:date>2025-06-15</dc:date>
          <dc:type>info:eu-repo/semantics/masterThesis</dc:type>
          <dc:identifier>https://urn.nsk.hr/urn:nbn:hr:123:456789</dc:identifier>
          <dc:identifier>https://repozitorij.primjer.hr/islandora/object/primjer:1234</dc:identifier>
        </oai_dc:dc>
      </metadata>
    </record>
    <record>
      <header status="deleted">
        <identifier>oai:repozitorij.primjer.hr:9999</identifier>
        <datestamp>2025-10-01</datestamp>
      </header>
    </record>
    <record>
      <header>
        <identifier>oai:repozitorij.primjer.hr:5678</identifier>
        <datestamp>2024-03-02</datestamp>
      </header>
      <metadata>
        <oai_dc:dc xmlns:oai_dc="http://www.openarchives.org/OAI/2.0/oai_dc/"
                   xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:title>Drugi rad bez sažetka</dc:title>
          <dc:creator>Novak, Petra</dc:creator>
          <dc:relation>https://repozitorij.primjer.hr/islandora/object/primjer:5678</dc:relation>
        </oai_dc:dc>
      </metadata>
    </record>
    <resumptionToken completeListSize="120" cursor="0">token-za-sljedecu-stranicu</resumptionToken>
  </ListRecords>
</OAI-PMH>`;

test("OAI-PMH: naslov, autori, datum, identifikator, poveznica, sažetak", () => {
  const { zapisi, resumptionToken, greska } = parseOaiPmh(OAI_XML);
  assert.equal(greska, undefined);
  assert.equal(zapisi.length, 2); // obrisani zapis preskočen
  const prvi = zapisi[0];
  assert.equal(prvi.izvor, "oai");
  assert.equal(prvi.naslov, "Umjetna inteligencija & pravila na fakultetima");
  assert.deepEqual(prvi.autori, ["Horvat, Ana", "Kovač, Ivan"]);
  assert.equal(prvi.datum, "2025-06-15");
  assert.equal(prvi.godina, 2025);
  assert.equal(prvi.identifikator, "oai:repozitorij.primjer.hr:1234");
  // landing stranica ima prednost pred URN-om
  assert.equal(prvi.poveznica, "https://repozitorij.primjer.hr/islandora/object/primjer:1234");
  assert.match(prvi.sazetak ?? "", /uređuju uporabu umjetne inteligencije/);
  assert.equal(prvi.vrsta, "info:eu-repo/semantics/masterThesis");
  assert.equal(resumptionToken, "token-za-sljedecu-stranicu");
});

test("OAI-PMH: bez sažetka i datuma, poveznica iz dc:relation, datum iz datestampa", () => {
  const drugi = parseOaiPmh(OAI_XML).zapisi[1];
  assert.equal(drugi.sazetak, undefined);
  assert.equal(drugi.datum, "2024-03-02");
  assert.equal(drugi.poveznica, "https://repozitorij.primjer.hr/islandora/object/primjer:5678");
});

test("OAI-PMH: greška se vraća kao greska, ne kao zapis", () => {
  const xml = `<OAI-PMH><error code="badVerb">Nepoznat verb</error></OAI-PMH>`;
  const r = parseOaiPmh(xml);
  assert.equal(r.zapisi.length, 0);
  assert.deepEqual(r.greska, { kod: "badVerb", poruka: "Nepoznat verb" });
});

// ---------- Crossref, lažni fetch ----------

const CROSSREF_JSON = {
  message: {
    items: [
      {
        DOI: "10.1234/primjer.2024.1",
        title: ["Dokaz autorstva u doba umjetne inteligencije"],
        author: [
          { given: "Ana", family: "Horvat" },
          { name: "Institut Primjer" },
        ],
        published: { "date-parts": [[2024, 5, 1]] },
        URL: "https://doi.org/10.1234/primjer.2024.1",
        abstract:
          "<jats:title>Abstract</jats:title><jats:p>Rad opisuje &amp; mjeri dokaz nastanka teksta.</jats:p>",
        type: "journal-article",
      },
      {
        DOI: "10.1234/primjer.2023.2",
        title: ["Stariji rad"],
        author: [{ family: "Kovač" }],
        issued: { "date-parts": [[2023]] },
        type: "book-chapter",
      },
    ],
  },
};

test("Crossref: parsiranje odgovora u strukturu izvora", () => {
  const izvori = parseCrossrefOdgovor(CROSSREF_JSON);
  assert.equal(izvori.length, 2);
  assert.equal(izvori[0].izvor, "crossref");
  assert.equal(izvori[0].naslov, "Dokaz autorstva u doba umjetne inteligencije");
  assert.deepEqual(izvori[0].autori, ["Ana Horvat", "Institut Primjer"]);
  assert.equal(izvori[0].datum, "2024-05-01");
  assert.equal(izvori[0].godina, 2024);
  assert.equal(izvori[0].identifikator, "10.1234/primjer.2024.1");
  assert.equal(izvori[0].sazetak, "Rad opisuje & mjeri dokaz nastanka teksta.");
  // bez URL-a poveznica se gradi iz DOI-ja, bez sažetka ostaje undefined
  assert.equal(izvori[1].poveznica, "https://doi.org/10.1234/primjer.2023.2");
  assert.equal(izvori[1].sazetak, undefined);
  assert.equal(izvori[1].datum, "2023");
  assert.deepEqual(parseCrossrefOdgovor({}), []);
});

test("Crossref klijent: upit po naslovu i autoru, lažni fetch bez mreže", async () => {
  const pozivi: { url: string; headers?: Record<string, string> }[] = [];
  const lazniFetch: FetchFn = async (url, init) => {
    pozivi.push({ url, headers: init?.headers });
    return { ok: true, status: 200, json: async () => CROSSREF_JSON };
  };
  const klijent = new CrossrefKlijent(lazniFetch, { mailto: "ductura@primjer.hr" });
  const izvori = await klijent.trazi({ naslov: "Dokaz autorstva", autor: "Horvat", rows: 3 });
  assert.equal(izvori.length, 2);
  assert.equal(pozivi.length, 1);
  const url = new URL(pozivi[0].url);
  assert.equal(url.origin + url.pathname, "https://api.crossref.org/works");
  assert.equal(url.searchParams.get("query.title"), "Dokaz autorstva");
  assert.equal(url.searchParams.get("query.author"), "Horvat");
  assert.equal(url.searchParams.get("rows"), "3");
  assert.equal(url.searchParams.get("mailto"), "ductura@primjer.hr");
  assert.match(pozivi[0].headers?.["User-Agent"] ?? "", /mailto:ductura@primjer\.hr/);
});

test("Crossref klijent: HTTP greška i prazan upit bacaju grešku", async () => {
  const padajuci: FetchFn = async () => ({ ok: false, status: 503, json: async () => ({}) });
  await assert.rejects(() => new CrossrefKlijent(padajuci).trazi({ upit: "nešto" }), /HTTP 503/);
  await assert.rejects(() => new CrossrefKlijent(padajuci).trazi({}), /naslov, autora/);
});

// ---------- točne fraze ----------

function recenica(brojRijeci: number, oznaka: string): string {
  const rijeci = Array.from({ length: brojRijeci - 1 }, (_, i) => `riječ${i}`);
  return `Rečenica${oznaka} ${rijeci.join(" ")}.`;
}

test("dijeljenje rečenica: kratice i inicijali ne režu rečenicu", () => {
  const tekst =
    "Prof. dr. Horvat navodi npr. pravila o citiranju i ocjenjivanju radova. " +
    "Druga rečenica govori o J. K. primjeru iz prakse fakulteta u Zagrebu.";
  const r = podijeliRecenice(tekst);
  assert.equal(r.length, 2);
  assert.match(r[0], /^Prof\. dr\. Horvat/);
});

test("fraze: najviše 20 najduljih rečenica, upiti u navodnicima", () => {
  const tekst = Array.from({ length: 30 }, (_, i) => recenica(10 + i, String(i))).join(" ");
  const upiti = pripremiUpiteZaFraze(tekst);
  assert.equal(upiti.length, MAX_UPITA_FRAZA);
  // najdulja prva (39 riječi), najkraća od odabranih 20 riječi
  assert.equal(upiti[0].brojRijeci, 39);
  assert.equal(upiti[19].brojRijeci, 20);
  for (const u of upiti) {
    assert.ok(u.upit.startsWith('"') && u.upit.endsWith('"'), u.upit);
    assert.ok(!u.fraza.endsWith("."), u.fraza);
  }
  // i kad se traži više od stropa, strop drži
  assert.equal(pripremiUpiteZaFraze(tekst, { maxUpita: 100 }).length, 20);
  assert.equal(pripremiUpiteZaFraze(tekst, { maxUpita: 3 }).length, 3);
  assert.equal(pripremiUpiteZaFraze(tekst, { maxUpita: 0 }).length, 0);
});

test("fraze: kratke i ponovljene rečenice se preskaču, duga se reže na 25 riječi", () => {
  const duga = recenica(40, "D");
  const tekst = `Kratka rečenica. ${duga} ${duga}`;
  const upiti = pripremiUpiteZaFraze(tekst);
  assert.equal(upiti.length, 1);
  assert.equal(upiti[0].fraza.split(/\s+/).length, 25);
});

test("fraze: isključenje po fakultetu i globalno isključenje", async () => {
  const tekst = recenica(15, "A");
  assert.equal(pripremiUpiteZaFraze(tekst, { omoguceno: false }).length, 0);
  assert.equal(
    pripremiUpiteZaFraze(tekst, { fakultet: "EFZG", iskljuceniFakulteti: ["efzg"] }).length,
    0,
  );
  assert.equal(
    pripremiUpiteZaFraze(tekst, { fakultet: "ERF", iskljuceniFakulteti: ["EFZG"] }).length,
    1,
  );

  // kad je isključeno, pretraživač se uopće ne zove
  let poziva = 0;
  const ishodi = await pretraziTocneFraze(
    tekst,
    async () => { poziva++; return []; },
    { fakultet: "EFZG", iskljuceniFakulteti: ["EFZG"] },
  );
  assert.equal(ishodi.length, 0);
  assert.equal(poziva, 0);
});

test("fraze: pretraga poštuje limit, greška jednog upita ne ruši ostale", async () => {
  const tekst = Array.from({ length: 30 }, (_, i) => recenica(10 + i, String(i))).join(" ");
  let poziva = 0;
  const ishodi = await pretraziTocneFraze(tekst, async (upit) => {
    poziva++;
    if (poziva === 2) throw new Error("pretraživač nedostupan");
    return [{ naslov: "Nađeni izvor", poveznica: "https://primjer.hr/rad" }];
  });
  assert.equal(poziva, 20);
  assert.equal(ishodi.length, 20);
  assert.equal(ishodi[0].rezultati[0].poveznica, "https://primjer.hr/rad");
  assert.equal(ishodi[1].greska, "pretraživač nedostupan");
  assert.deepEqual(ishodi[1].rezultati, []);
});
