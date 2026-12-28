import { test } from "node:test";
import assert from "node:assert/strict";
import { procitajVeritas } from "../src/veritas-metapodaci.ts";

const h = { source: "Hrčak", url: "https://hrcak.srce.hr/123", title: "Ogledni naslov", date: "2020" };
const o = { source: "OpenAlex", url: "https://openalex.org/W123", title: h.title, date: "2020-02-29", doi: "https://doi.org/10.1234/primjer" };
const redci = (...x: unknown[]) => x.map(r => JSON.stringify(r));

test("Veritas čuva izvor, preciznost datuma i zasebne identitete bez prava na tekst", () => {
  const m = procitajVeritas([...redci(h, h, o, { ...o, url: o.url + "4" }), ""]);
  assert.deepEqual(m.map(x => x.url), [h.url, o.url, o.url + "4"]);
  assert.deepEqual(m.map(x => x.datum), ["2020", "2020-02-29", "2020-02-29"]);
  assert.ok(m.every(x => x.dopustenoIndeksiratiTekst === false));
  assert.equal(m[1].doi, o.doi);
  assert.equal(procitajVeritas(redci({ ...o, title: null, doi: null }))[0].doi, null);
});

test("Veritas odbija nepoznate izvore, dodatna polja, neispravne datume i proturječja", () => {
  for (const izmjena of [{ source: "drugo" }, { url: o.url }, { url: h.url + "?pdf" }, { date: "2021-02-29" }, { date: "0000" },
    { title: {} }, { tekst: "privatno" }, { dopustenoIndeksiratiTekst: true }]) {
    assert.throws(() => procitajVeritas(redci({ ...h, ...izmjena })), /format Veritasa u retku 1/);
  }
  assert.throws(() => procitajVeritas(redci({ ...o, doi: "https://drugo.hr/10.1234/xyz" })), /format/);
  assert.throws(() => procitajVeritas(redci(h, { ...h, date: "2021" })), /Proturječni.*2/);
  assert.throws(() => procitajVeritas(["privatno"]), { message: "Neispravan JSON u retku 1" });
});
