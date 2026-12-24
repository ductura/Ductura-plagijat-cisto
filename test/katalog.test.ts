import test from "node:test";
import assert from "node:assert/strict";
import { citajKatalog, KatalogGreska, zapisKataloga, type StranicaKataloga } from "../src/uvoz/katalog.ts";

const zapis = (n: number, polja: string) => `<record><header><identifier>oai:hrcak.srce.hr:${n}</identifier><datestamp>2026-12-20</datestamp></header><metadata><oai_dc:dc>${polja}</oai_dc:dc></metadata></record>`;
const omot = (t: string, token = "") => `<?xml version="1.0"?><OAI-PMH xmlns="x"><ListRecords>${t}${token && `<resumptionToken completeListSize="3" cursor="0">${token}</resumptionToken>`}</ListRecords></OAI-PMH>\n`;
const NASLOV = '<dc:title xml:lang="hrv">Naslov</dc:title>';

async function prolaz(odgovori: string[], o: Parameters<typeof citajKatalog>[2] = { od: "2026-12-01" }) {
  const zvano: string[] = [], stranice: StranicaKataloga[] = [];
  let greska = "";
  try {
    for await (const s of citajKatalog("hrcak", { dohvati: async (u) => { zvano.push(u.split("ListRecords&")[1]); return Buffer.from(odgovori[zvano.length - 1]); } }, o)) stranice.push(s);
  } catch (g) { assert.ok(g instanceof KatalogGreska); greska = g.message; }
  return { zvano, stranice, greska };
}

test("citac: stranice redom, ukupan broj, povuceni zapisi i nastavak nakon prekida", async () => {
  const obrisan = '<record><header status="deleted"><identifier>oai:hrcak.srce.hr:9</identifier></header></record>';
  const r = await prolaz([omot(zapis(1, NASLOV), "a b"), omot(zapis(2, NASLOV) + obrisan)]);
  assert.deepEqual(r.zvano, ["metadataPrefix=oai_dc&from=2026-12-01", "resumptionToken=a%20b"]);
  assert.deepEqual(r.stranice.map((s) => [s.zapisi.length, s.obrisani, s.ukupno, s.nastavak]), [[1, [], 3, "a b"], [1, ["oai:hrcak.srce.hr:9"], undefined, undefined]]);
  assert.deepEqual((await prolaz([omot(zapis(2, NASLOV))], { nastavak: "a b" })).zvano, ["resumptionToken=a%20b"]);
  assert.deepEqual((await prolaz([omot(zapis(1, NASLOV), "t")], { najviseStranica: 1 })).stranice[0].nastavak, "t", "nedovrsen prolaz se vidi");
});

test("citac: HTML, prekinut ili prazan odgovor je greska, a ne prazan popis", async () => {
  for (const los of ["<html>Odrzavanje</html>", omot(zapis(1, NASLOV)).slice(0, -20), omot("")]) assert.equal((await prolaz([los])).greska, "neispravan-odgovor");
  assert.equal((await prolaz([omot(zapis(1, NASLOV), "t"), omot(zapis(2, NASLOV), "t")])).greska, "ponovljen-nastavak");
  const g = (kod: string) => `<OAI-PMH><error code="${kod}">x</error></OAI-PMH>`;
  assert.equal((await prolaz([g("badResumptionToken")])).greska, "badResumptionToken");
  assert.deepEqual(await prolaz([g("noRecordsMatch")]), { zvano: ["metadataPrefix=oai_dc&from=2026-12-01"], stranice: [], greska: "" });
});

test("zapis Hrcka: sva polja popisa na posluzitelju, bez sazetka i datoteke", async () => {
  const pun = `<dc:title xml:lang="eng">Title &lt;i&gt;x&lt;/i&gt;</dc:title><dc:title xml:lang="hrv">Naslov\u202E  rada</dc:title><dc:title xml:lang="hrv">Drugi</dc:title>
    <dc:creator>Prezime, Ime</dc:creator><dc:date>2026</dc:date><dc:identifier>https://doi.org/10.1234/abc.1</dc:identifier><dc:description>Sazetak</dc:description>
    <dc:source>Casopis : podnaslov</dc:source><dc:source>ISSN 0001-7019 (Print)</dc:source><dc:source>ISSN 1846-041X (Online)</dc:source><dc:source>ISSN-L 0001-7019</dc:source>
    <dc:source>CODEN X</dc:source><dc:source>Volume 60</dc:source><dc:source>Issue 2 (236) (online first)</dc:source><dc:identifier>https://hrcak.srce.hr/file/5</dc:identifier>`;
  const { stranice } = await prolaz([omot(zapis(355618, pun) + zapis(2, NASLOV) + zapis(3, "<dc:creator>X</dc:creator>"))]);
  assert.deepEqual(stranice[0].zapisi.map(zapisKataloga), [
    { catalogue: "hrcak", record_id: "355618", kind: "other", titles: [{ text: "Title <i>x</i>", language: "en" }, { text: "Naslov rada", language: "hr" }], authors: ["Prezime, Ime"], changed_on: "2026-12-20",
      journal: "Casopis : podnaslov", issn: "1846-041X", year: 2026, volume: "60", issue: "2 (236) (online first)", doi: "10.1234/abc.1" },
    { catalogue: "hrcak", record_id: "2", kind: "other", titles: [{ text: "Naslov", language: "hr" }], authors: [], changed_on: "2026-12-20" },
    null,
  ]);
  const dugo = zapisKataloga({ ...stranice[0].zapisi[0], naslovi: [{ tekst: "č".repeat(1500) }], autori: Array(60).fill("A") })!;
  assert.deepEqual([dugo.titles[0].text.length, dugo.authors.length], [1000, 50]);
});

test("zapis Dabra: vrsta, licenca, pristup, ustanova i URN", () => {
  const z = (x: object) => zapisKataloga({ izvor: "oai", naslov: "N", autori: [], naslovi: [{ tekst: "N" }], promijenjen: "2026-12-20", identifikator: "oai:dabar.srce.hr:ufzg_1234", ...x });
  assert.deepEqual(z({ vrste: ["Diplomski rad (sveučilišni)", "Master's thesis", "thesis"], izdavaci: ["Sveučilište. Fakultet"], identifikatori: ["urn:nbn:hr:123:456789"],
    prava: ["info:eu-repo/semantics/openAccess", "http://creativecommons.org/licenses/by-nc-sa/4.0/"] }), {
    catalogue: "dabar", record_id: "ufzg_1234", kind: "master_thesis", titles: [{ text: "N" }], authors: [], changed_on: "2026-12-20",
    licence: "cc_by_nc_sa", licence_version: "4.0", access: "open", publisher: "Sveučilište. Fakultet", urn: "urn:nbn:hr:123:456789",
  });
  // Skupovi vrsta kakvi se stvarno javljaju u katalozima.
  for (const [vrste, kind] of [
    ["Završni rad (stručni)|Undergraduate thesis|thesis", "bachelor_thesis"], ["Diplomski rad (stručni)|Graduate thesis|thesis", "master_thesis"],
    ["Završni specijalistički (sveučilišni)|Master's thesis|thesis", "specialist_thesis"], ["Doktorski rad|Doctoral thesis|dissertation", "doctoral_thesis"],
    ["izvorni znanstveni rad|scientific paper|book-chapter", "book_chapter"], ["pregledni rad (znanstveni)|Review paper (Scientific)|article", "article"],
    ["book|Urednička knjiga - monografija (znanstvena)", "book"], ["thesis", "other"], ["dataset", "other"],
    ["text|info:eu-repo/semantics/article|info:eu-repo/semantics/publishedVersion", "article"], ["info:eu-repo/semantics/review", "article"], ["info:eu-repo/semantics/conferenceObject", "conference_paper"],
  ]) assert.equal(z({ vrste: vrste.split("|") })!.kind, kind, vrste);
  const licenca = (...prava: string[]) => { const x = z({ prava })!; return [x.licence, x.licence_version]; };
  assert.deepEqual(licenca("http://rightsstatements.org/vocab/InC/1.0/"), ["in_copyright", undefined]);
  assert.deepEqual(licenca("https://creativecommons.org/publicdomain/zero/1.0/"), ["cc0", "1.0"]);
  assert.deepEqual(licenca("info:eu-repo/semantics/openAccess"), [undefined, undefined], "otvoren pristup nije licenca");
  assert.deepEqual(licenca("https://creativecommons.org/licenses/by/4.0/", "https://creativecommons.org/licenses/by-nc/4.0/"), [undefined, undefined]);
  for (const identifikator of ["oai:dabar.srce.hr:../x", "oai:drugi.hr:ufzg_1", "oai:dabar.srce.hr:ufzg", "oai:hrcak.srce.hr:x_1"]) assert.equal(z({ identifikator }), null);
});
