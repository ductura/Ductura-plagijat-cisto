import assert from "node:assert/strict";
import { test } from "node:test";
import { izvjestajHtml, podaciIzvjestaja } from "../src/agent/izvjestaj.ts";
import { doiLiterature, engleskeKljucne, izvoriZaZnacenje, poZnacenju, spojiRetke } from "../src/agent/prijevodi.ts";
import type { ModelZnacenja } from "../src/znacenje.ts";

const RAD = `Abstract
This thesis examines gardens.
Keywords: urban gardens, local community, food security

Vrtovi u gradu povezuju susjede koji se inače ne bi upoznali. Uprava parka svake godine objavljuje raspored radova za sljedeću sezonu.

Literatura
Marić, A. (2020). Urban gardens and neighbours. Journal of Gardens, 3(1), 1-9. https://doi.org/10.1234/vrt.2020
Horvat, B. (2019). Raspored radova. Zagreb: Park.
`;
const IZVOR = "Gardens in the city connect neighbours who would otherwise never meet. Prices of seed rose sharply in the following decade.";
/** Dvije recenice istog znacenja dobivaju isti vektor. */
const model: ModelZnacenja = { oznaka: "proba", prag: 0.8, vektori: async (t) => t.map((x) => /Vrtovi|Gardens in/.test(x) ? [1, 0, 0] : /Uprava/.test(x) ? [0, 1, 0] : [0, 0, 1]) };
const obrnuto = (t: string) => { const o: Record<string, number[]> = {}; t.split(" ").forEach((w, i) => (o[w] ??= []).push(i)); return o; };

test("iz rada se citaju samo engleske kljucne rijeci i DOI-ji literature", () => {
  assert.deepEqual(engleskeKljucne(RAD), ["urban gardens", "local community", "food security"]);
  assert.deepEqual(engleskeKljucne("Ključne riječi: vrt, grad"), []);
  assert.deepEqual(doiLiterature(RAD), ["10.1234/vrt.2020"]);
});
test("popis radova ne dobiva nijednu recenicu rada, a otvoreni tekst navedenog rada se cita", async () => {
  const adrese: string[] = [], djelo = { id: "https://openalex.org/W1", doi: "https://doi.org/10.1234/vrt.2020", title: "Urban gardens and neighbours", abstract_inverted_index: obrnuto(IZVOR), locations: [{ is_oa: true, pdf_url: "https://journal.example.org/a.pdf" }] };
  const izvori = await izvoriZaZnacenje(RAD, async (u) => { adrese.push(decodeURIComponent(u)); return new TextEncoder().encode(JSON.stringify({ results: u.includes("filter=doi") ? [djelo] : [djelo, { id: "https://openalex.org/W2" }] })); }, async () => "Cijeli tekst.");
  assert.equal(adrese.length, 2);
  assert.ok(adrese.every((a) => a.startsWith("https://api.openalex.org/works?") && !/Vrtovi|Uprava|thesis/.test(a)));
  assert.deepEqual(izvori.map((i) => i.url), ["https://doi.org/10.1234/vrt.2020", "https://journal.example.org/a.pdf"]);
  assert.equal(izvori[0].tekst, IZVOR);
});
test("nedostupan popis je greska, a ne prazan nalaz bez traga", async () => {
  const greske: unknown[] = [];
  assert.deepEqual(await izvoriZaZnacenje(RAD, async () => { throw new Error("429"); }, async () => "", (g) => greske.push(g)), []);
  assert.equal(greske.length, 2);
});
test("prevedena recenica stoji u izvjestaju uz engleski izvornik, a ne mijenja postotak", async () => {
  const izvori = [{ url: "https://doi.org/10.1234/vrt.2020", naslov: "Urban gardens and neighbours", tekst: IZVOR }], z = await poZnacenju(RAD, izvori, model, []);
  assert.equal(z!.nalazi.length, 1);
  assert.match(RAD.slice(z!.nalazi[0].pocetak, z!.nalazi[0].kraj), /^Vrtovi u gradu/);
  const p = podaciIzvjestaja(RAD, [], "1. 1. 2026.", undefined, undefined, undefined, { ...z!, izvori });
  assert.match(p.znacenje!.nalazi[0].odlomakIzvora, /^Gardens in the city/);
  assert.equal(p.izvori[0].id, p.znacenje!.nalazi[0].izvorId);
  assert.equal(p.izvjestaj.podudaranja.length, 0);
  assert.match(izvjestajHtml(p), /Gardens in the city/);
  assert.deepEqual((await poZnacenju(RAD, izvori, model, [[0, RAD.length]]))!.nalazi, []);
});
test("recenica prelomljena u retke PDF-a opet je cijela, a naslov i nova recenica ostaju odvojeni", () => {
  assert.equal(spojiRetke("adjusted in the opposite direc-\n\ntion to the gradient\n\nvector (Figure\n\n2).\n\nMethods\n\nWe asked them."), "adjusted in the opposite direction to the gradient vector (Figure 2).\n\nMethods\n\nWe asked them.");
});
test("nesto dalja recenica ulazi samo uz nadjenu susjednu iz istog dijela izvora", async () => {
  const S = (x: string) => `${x} donosi ovdje jednu sasvim običnu i dovoljno dugu rečenicu o vrtu uz rijeku.`, blizu = [0.76, Math.sqrt(1 - 0.76 ** 2), 0, 0];
  const m: ModelZnacenja = { oznaka: "proba-susjedi", prag: 0.8, vektori: async (t) => t.map((x) => /^(?:Prva|Alfa)/.test(x) ? [0, 0, 1, 0] : /^Druga/.test(x) ? [1, 0, 0, 0] : /^Beta/.test(x) ? blizu : /^(?:Gama|Delta)/.test(x) ? [0, 0, 0, 1] : [0, 0, 0, -1]) };
  const broj = async (rad: string, izvor: string) => (await poZnacenju(rad, [{ url: "https://a.example/", tekst: izvor }], m, []))!.nalazi.length;
  assert.equal(await broj(`${S("Prva")} ${S("Druga")}`, `${S("Alfa")} ${S("Beta")}`), 2);
  assert.equal(await broj(`${S("Druga")}`, `${S("Alfa")} ${S("Beta")}`), 0);
  assert.equal(await broj(`${S("Prva")} ${S("Druga")}`, `${S("Alfa")} ${S("Gama")} ${S("Delta")} ${S("Beta")}`), 1);
});
