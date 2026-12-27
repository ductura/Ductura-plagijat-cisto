import assert from "node:assert/strict";
import { test } from "node:test";
import { Crossref, doiStavke, dopuniCrossrefom } from "../src/crossref.ts";
import type { ProvjeraLiterature } from "../src/popis-radova.ts";

const NASLOV = "Navike putnika u izmišljenom gradu", TAJNO = "Rečenica iz samog rada koja ne smije van.";
const zapis = (x = {}) => ({ DOI: "10.1234/abc", title: [NASLOV], author: [{ family: "Horvat", given: "Iva" }], issued: { "date-parts": [[2015]] }, ...x });
const POVUCEN = { "updated-by": [{ type: "correction", DOI: "10.1234/c" }, { type: "expression_of_concern", DOI: "10.1234/u" }, { type: "retraction", DOI: "10.1234/r", updated: { "date-time": "2020-02-06T00:00:00Z" } }] };
const rad = (...s: string[]) => `${TAJNO}\n\nLiteratura\n\n${s.join("\n\n")}`;
const APA = `Horvat, I. (2015). ${NASLOV}. Časopis, 3, 1-9.`;
function lazni(odgovori: (string | object)[] | ((u: string) => object | number)) {
  const upiti: string[] = [], pauze: number[] = [];
  const c = new Crossref(async (u) => {
    upiti.push(decodeURIComponent(u.replace(/\+/g, " ")));
    const o = typeof odgovori === "function" ? odgovori(u) : { items: odgovori };
    return typeof o === "number" ? new Response("", { status: o }) : Response.json({ message: o });
  }, async (ms) => { pauze.push(ms); });
  return { c, upiti, pauze };
}

test("strani rad se nade, a van idu samo naslov, prezime i godina", async () => {
  const { c, upiti, pauze } = lazni([zapis()]), t = rad(APA), l = await dopuniCrossrefom(t, null, c);
  assert.deepEqual([l.stavki, l.strani, l.nadeno[0].url, l.nadeno[0].povlacenje], [1, "gotovo", "https://doi.org/10.1234/abc", undefined]);
  assert.equal(t.slice(l.nadeno[0].pocetak, l.nadeno[0].kraj), APA);
  assert.equal(upiti.length, 1);
  assert.deepEqual([...new URL(upiti[0]).searchParams], [["query.bibliographic", `${NASLOV} 2015`], ["query.author", "Horvat"], ["rows", "5"], ["select", "title,author,issued,DOI,updated-by"]]);
  assert.ok(pauze[0] >= 1000);
});

test("povuceni rad ima oznaku, datum i obavijest", async () => {
  const { c } = lazni([zapis({ ...POVUCEN, title: [`RETRACTED: ${NASLOV}`] })]), [n] = (await dopuniCrossrefom(rad(APA), null, c)).nadeno;
  assert.deepEqual([n.naslov, n.povlacenje], [NASLOV, { vrsta: "povucen", datum: "2020-02-06", url: "https://doi.org/10.1234/r" }]);
});

test("bez pune sigurnosti nema oznake povlacenja", async () => {
  const uz = async (...z: object[]) => (await dopuniCrossrefom(rad(APA), null, lazni(z).c)).nadeno[0]?.povlacenje;
  assert.equal(await uz(zapis({ ...POVUCEN, issued: { "date-parts": [[2003]] } })), undefined);
  assert.equal(await uz(zapis({ ...POVUCEN, issued: {} })), undefined);
  assert.equal(await uz(zapis(POVUCEN), zapis({ DOI: "10.1234/drugi" })), undefined);
  assert.equal(await uz(zapis({ ...POVUCEN, author: [{ family: "Babić" }] })), undefined);
  assert.equal(await uz(zapis({ "update-to": [{ type: "retraction", DOI: "10.1234/x" }] })), undefined);
  assert.equal(await uz(zapis({ "updated-by": [{ type: "correction" }] })), undefined);
});

test("DOI ide prvi, a krivo prepisan DOI ne potvrdjuje drugi rad", async () => {
  assert.equal(doiStavke("Naslov (doi:10.1234/abc)."), "10.1234/abc");
  assert.equal(doiStavke("https://doi.org/10.1016/S0140-6736(97)11096-0."), "10.1016/S0140-6736(97)11096-0");
  const dobar = lazni(() => zapis());
  await dopuniCrossrefom(rad(`${APA} https://doi.org/10.1234/abc`), null, dobar.c);
  assert.deepEqual(dobar.upiti, ["https://api.crossref.org/works/10.1234/abc"]);
  const kriv = lazni((u) => u.includes("?") ? { items: [] } : zapis({ title: ["Posve drugi izmišljeni rad o vodi"] }));
  assert.equal((await dopuniCrossrefom(rad(`${APA} https://doi.org/10.1234/zzz`), null, kriv.c)).nadeno.length, 0);
  assert.equal(kriv.upiti.length, 2);
});

test("domaci nalaz ostaje, a pita se samo uz DOI", async () => {
  const domaci = (s: string): ProvjeraLiterature => ({ stavki: 1, nadeno: [{ pocetak: rad(s).indexOf(s), kraj: rad(s).length, naslov: NASLOV, autori: "Horvat, Iva", url: "https://hrcak.example/1" }] });
  const bez = lazni([]);
  assert.equal((await dopuniCrossrefom(rad(APA), domaci(APA), bez.c)).nadeno[0].url, "https://hrcak.example/1");
  assert.equal(bez.upiti.length, 0);
  const s = `${APA} doi:10.1234/abc`, [n] = (await dopuniCrossrefom(rad(s), domaci(s), lazni(() => zapis(POVUCEN)).c)).nadeno;
  assert.deepEqual([n.url, n.povlacenje?.vrsta], ["https://hrcak.example/1", "povucen"]);
});

test("kad Crossref odbije, prestaje se pitati i rezultat je nepotpun", async () => {
  const s = [1, 2, 3, 4, 5].map((i) => `Horvat, I. (201${i}). Izmišljeni naslov broj ${i} o prometu. Časopis, 3.`);
  const odbija = lazni(() => 429), l = await dopuniCrossrefom(rad(...s), null, odbija.c);
  assert.deepEqual([l.stavki, l.strani, odbija.upiti.length], [5, "nepotpuno", 2]);
  const kvar = lazni(() => 500);
  assert.equal((await dopuniCrossrefom(rad(...s), null, kvar.c)).strani, "nepotpuno");
  assert.equal(kvar.upiti.length, 3);
});

test("kratak naslov usred duljeg nije isti rad", async () => {
  const s = "Horvat, I. (2002). Uspon izmišljene gradske mobilnosti. Časopis, 3, 1-9.";
  assert.equal((await dopuniCrossrefom(rad(s), null, lazni([zapis({ title: ["Izmišljene gradske mobilnosti"], issued: { "date-parts": [[2010]] } })]).c)).nadeno.length, 0);
  assert.equal((await dopuniCrossrefom(rad(APA.replace(NASLOV, `${NASLOV}: podnaslov rada`)), null, lazni([zapis()]).c)).nadeno.length, 1);
});

test("medju istoimenim zapisima vrijedi onaj iz navedene godine", async () => {
  const drugi = zapis({ DOI: "10.1234/registar", issued: { "date-parts": [[2016]] } });
  for (const z of [[drugi, zapis(POVUCEN)], [zapis(POVUCEN), drugi]]) {
    const [n] = (await dopuniCrossrefom(rad(APA), null, lazni(z).c)).nadeno;
    assert.deepEqual([n.url, n.povlacenje?.vrsta], ["https://doi.org/10.1234/abc", "povucen"]);
  }
});

test("stavka bez odgovora pita se jos jednom", async () => {
  let n = 0;
  const jednom = lazni(() => ++n === 1 ? 500 : { items: [zapis()] }), l = await dopuniCrossrefom(rad(APA), null, jednom.c);
  assert.deepEqual([l.strani, l.nadeno.length, jednom.upiti.length], ["gotovo", 1, 2]);
});
