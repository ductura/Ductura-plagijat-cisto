import { test } from "node:test";
import assert from "node:assert/strict";
import { usporediSnimkeVeritasa } from "../src/veritas-promjene.ts";

const h = (id: number, date: string) => JSON.stringify({
  source: "Hrčak", url: "https://hrcak.srce.hr/" + id, title: "Ogledni zapis", date,
});
const o = { source: "OpenAlex", url: "https://openalex.org/W1", title: "Ogledni zapis",
  date: "2020-02-29", doi: "https://doi.org/10.1234/primjer" };

test("izostanak ide na pregled, drugi URL istoga DOI-ja je zaseban zapis", () => {
  const izmjena = { ...o, url: o.url + "2" };
  const x = usporediSnimkeVeritasa([JSON.stringify(o), h(1, "2020")], [h(1, "2020"), JSON.stringify(izmjena)]);
  assert.deepEqual(x.nedostajuZaPregled.map(i => i.url), [o.url]);
  assert.deepEqual(x.dodani.map(i => i.url), [izmjena.url]);
  assert.equal(x.nepromijenjenih, 1);
  assert.equal(x.izmjene.length, 0);
  assert.equal(x.dodani[0].dopustenoIndeksiratiTekst, false);
});

test("precizniji i manje precizan datum razlikuju se od proturječnih datuma", () => {
  const a = [h(1, "2020"), h(2, "2021-01-03"), h(3, "2022"), h(4, "2020-02-29")];
  const b = [h(1, "2020-02-29"), h(2, "2021"), h(3, "2021-02-01"), h(4, "2020-02-28")];
  const x = usporediSnimkeVeritasa(a, b);
  assert.deepEqual(x.izmjene.map(i => i.promjenaDatuma), ["precizniji", "manje-precizan", "proturjecan", "proturjecan"]);
  assert.deepEqual(usporediSnimkeVeritasa(a.reverse(), [...b.reverse(), b[0]]), x);
});

test("isti URL čuva obje verzije metapodataka pri promjeni naslova i DOI-ja", () => {
  const x = usporediSnimkeVeritasa([JSON.stringify(o)], [JSON.stringify({ ...o, title: "Ispravak", doi: null })]);
  assert.equal(x.izmjene[0].izmijenjenDoi, true);
  assert.equal(x.izmjene[0].izmijenjenNaslov, true);
  assert.equal(x.izmjene[0].promjenaDatuma, null);
  assert.equal(x.izmjene[0].prije.doi, o.doi);
  assert.equal(x.izmjene[0].sada.doi, null);
});

test("prazna, nevaljana ili proturječna snimka ne proizvodi djelomične promjene", () => {
  const a = [h(1, "2020")];
  assert.throws(() => usporediSnimkeVeritasa(a, [" "]), /Prazna/);
  assert.throws(() => usporediSnimkeVeritasa([], a), /Prazna/);
  assert.throws(() => usporediSnimkeVeritasa(a, [...a, h(1, "2021")]), /Proturječni/);
  assert.throws(() => usporediSnimkeVeritasa(a, [...a, JSON.stringify({ ...o, withdrawn: true })]), /format/);
});
