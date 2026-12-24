import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeWords, ngramHashes, winnow, fingerprints,
  MemoryIndex, compare,
} from "../src/plagijat.ts";

const ORIGINAL =
  "Umjetna inteligencija mijenja način na koji studenti pišu seminarski rad " +
  "i kako nastavnici prate nastanak teksta kroz verzije i komentare u sustavu. " +
  "Dokaz autorstva temelji se na povijesti pisanja a ne na ocjeni detektora. " +
  "Fakulteti zato trebaju jasna pravila o uporabi alata u nastavi i ocjenjivanju.";

test("normalizacija: mala slova, interpunkcija, dijakritici", () => {
  assert.deepEqual(normalizeWords("Čovjek, ŽENA! šuma."), ["čovjek", "žena", "šuma"]);
  assert.deepEqual(normalizeWords("Čovjek, ŽENA! šuma.", true), ["covjek", "zena", "suma"]);
});

test("n-grami od 8 riječi", () => {
  const words = normalizeWords(ORIGINAL);
  const fps = ngramHashes(words);
  assert.equal(fps.length, words.length - 7);
  assert.equal(fps[0].hash.length, 32);
});

test("winnowing smanjuje broj otisaka", () => {
  const words = Array.from({ length: 1500 }, (_, i) => "rijec" + (i % 97)).join(" ");
  const all = ngramHashes(normalizeWords(words));
  const sel = winnow(all);
  assert.ok(sel.length < all.length / 2, sel.length + " vs " + all.length);
  assert.ok(sel.length > 100);
});

test("isti tekst: visoka sličnost", () => {
  const r = compare(ORIGINAL, ORIGINAL);
  assert.ok(r.similarityPercent > 80, String(r.similarityPercent));
  assert.ok(r.matches.length >= 1);
});

test("prepisani odlomak se hvata", () => {
  const copy =
    "Uvod je posve drugačiji i govori o povijesti sveučilišta u Zagrebu kroz stoljeća. " +
    "Dokaz autorstva temelji se na povijesti pisanja a ne na ocjeni detektora. " +
    "Zaključak donosi preporuke za daljnji rad i istraživanje u ovom području znanosti.";
  const r = compare(copy, ORIGINAL);
  assert.ok(r.matchedWords >= 11, String(r.matchedWords));
  assert.ok(r.similarityPercent > 10);
});

test("prepisivanje bez kvačica se hvata", () => {
  const copy =
    "Dokaz autorstva temelji se na povijesti pisanja a ne na ocjeni detektora " +
    "i to je glavna tvrdnja ovoga rada o nastavi.";
  const stripped = copy.replace(/[čćžšđ]/g, (c) =>
    ({ č: "c", ć: "c", ž: "z", š: "s", đ: "d" } as Record<string, string>)[c]);
  const r = compare(stripped, ORIGINAL);
  assert.ok(r.matchedWords >= 11, String(r.matchedWords));
});

test("različit tekst: nula sličnosti", () => {
  const other =
    "Rukometna utakmica završila je pobjedom domaćina nakon produžetaka i sedmeraca " +
    "pred punom dvoranom navijača koji su glasno bodrili svoju momčad do kraja susreta.";
  const r = compare(other, ORIGINAL);
  assert.equal(r.similarityPercent, 0);
  assert.equal(r.matches.length, 0);
});

test("indeks u memoriji: više izvora, isključenje vlastitog rada", () => {
  const index = new MemoryIndex();
  index.add("rad-a", ORIGINAL);
  index.add("rad-b", "Potpuno drugi tekst o kuhanju i receptima za nedjeljni ručak obitelji.");
  const r = index.check(ORIGINAL, "rad-a");
  assert.equal(r.similarityPercent, 0);
  const r2 = index.check(ORIGINAL);
  assert.equal(r2.sources[0].sourceId, "rad-a");
});

test("izvještaj ima napomenu da sličnost nije plagijat", () => {
  const r = compare(ORIGINAL, ORIGINAL);
  assert.match(r.note, /nije plagijat/);
});
