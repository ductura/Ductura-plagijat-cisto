import { test } from "node:test";
import assert from "node:assert/strict";
import { kronologija } from "../src/kronologija.ts";
import { procitajVeritas } from "../src/veritas-metapodaci.ts";

const zapis = (id: number, datum?: string | null) => ({
  url: "https://hrcak.srce.hr/" + id, izvor: "Hrčak" as const, datum,
});

test("godina se preklapa s najranijim danom te godine bez izmišljanja datuma", () => {
  const m = procitajVeritas([
    '{"source":"Hrčak","title":"A","url":"https://hrcak.srce.hr/1","date":"2020"}',
    '{"source":"OpenAlex","title":"B","url":"https://openalex.org/W2","date":"2020-02-29","doi":null}',
  ]);
  const x = kronologija([...m, zapis(3, "2020-03-01"), zapis(4, "2021")]);
  assert.deepEqual(x.moguciNajranijiDatirani.map(i => [i.datum, i.preciznost]), [["2020", "godina"], ["2020-02-29", "dan"]]);
  assert.deepEqual(x.nepoznatDatum, []);
});

test("isti dan ostaje izjednačen, ulazni redoslijed i ponavljanje ne mijenjaju rezultat", () => {
  const a = zapis(1, "2019-12-31"), b = zapis(2, a.datum), c = zapis(3, "2020");
  assert.deepEqual(kronologija([a, b, c]), kronologija([c, b, a, a]));
  assert.deepEqual(kronologija([c, b, a]).moguciNajranijiDatirani.map(i => i.url), [a.url, b.url]);
  assert.throws(() => kronologija([a, zapis(1, "2022")]), /Proturječni/);
});

test("nepoznati i nevaljani datumi ostaju nerazriješeni čak i uz jedan datirani izvor", () => {
  const bez = [zapis(1), zapis(2, null), zapis(3, "2021-02-29"), zapis(4, "0000")];
  const x = kronologija([...bez, zapis(5, "2020")]);
  assert.deepEqual(x.nepoznatDatum, bez.map(i => i.url));
  assert.equal(x.moguciNajranijiDatirani.length, 1);
  assert.match(x.napomena, /mogu biti raniji/);
  assert.deepEqual(kronologija(bez).moguciNajranijiDatirani, []);
  assert.deepEqual(kronologija([]).moguciNajranijiDatirani, []);
});
