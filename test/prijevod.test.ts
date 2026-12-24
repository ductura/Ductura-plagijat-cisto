import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HR_EN_DICTIONARY,
  compareHrWithEnSource,
  translateTextHrEn,
  translateWordHrEn,
  translateWordsHrEn,
  translatedFingerprints,
} from "../src/prijevod.ts";

// Engleski izvor i hrvatski odlomak koji je njegov prijevod.
const EN_SOURCE =
  "Students often use digital tools for writing and teachers regularly check " +
  "the history of versions because evidence of authorship is important " +
  "for academic integrity in higher education today. " +
  "Universities therefore publish clear rules and support teachers " +
  "in assessment of student work.";

const HR_COPIED =
  "Studenti često koriste digitalne alate za pisanje i nastavnici redovito " +
  "provjeravaju povijest verzija jer je dokaz autorstva važan za " +
  "akademski integritet u visokom obrazovanju danas.";

test("rječnik ima najmanje 150 parova, svaki prijevod jedan token", () => {
  const pairs = Object.entries(HR_EN_DICTIONARY);
  assert.ok(pairs.length >= 150, String(pairs.length));
  for (const [hr, en] of pairs) {
    assert.ok(hr.length > 0);
    assert.ok(en.length > 0 && !en.includes(" "), hr + " -> " + en);
  }
});

test("prijevod riječ po riječ, nepoznate riječi ostaju kakve jesu", () => {
  assert.deepEqual(
    translateWordsHrEn("Studenti koriste digitalne alate."),
    ["students", "use", "digital", "tools"],
  );
  assert.equal(translateWordHrEn("nepoznataradnja"), "nepoznataradnja");
  assert.deepEqual(
    translateWordsHrEn("Student piše xyzzy."),
    ["student", "writes", "xyzzy"],
  );
});

test("prijevod radi i bez dijakritika", () => {
  assert.equal(
    translateTextHrEn("istrazivanje i obrazovanje"),
    "research and education",
  );
  assert.equal(translateWordHrEn("istraživanje"), "research");
});

test("otisci se računaju nad prevedenim tekstom", () => {
  const fps = translatedFingerprints(HR_COPIED);
  assert.ok(fps.length > 0);
  for (const f of fps) {
    assert.equal(f.hash.length, 32);
    assert.ok(f.position >= 0);
  }
});

test("prevedeni prepisani odlomak se hvata", () => {
  const hrWork =
    "Uvod govori o povijesti sveučilišta i razvoju nastave kroz godine. " +
    HR_COPIED +
    " Zaključak donosi preporuke za daljnje istraživanje u ovom području.";
  const r = compareHrWithEnSource(hrWork, EN_SOURCE);
  assert.ok(r.matchedWords >= 11, String(r.matchedWords));
  assert.ok(r.similarityPercent > 25, String(r.similarityPercent));
  assert.ok(r.matches.length >= 1);
  assert.ok(r.matches[0].lengthWords >= 11, String(r.matches[0].lengthWords));
  assert.equal(r.sources[0].sourceId, "engleski-izvor");
  assert.equal(r.translatedWords.length, r.wordCount);
  assert.ok(r.dictionaryCoveragePercent > 80, String(r.dictionaryCoveragePercent));
});

test("nepovezan engleski tekst daje nisku sličnost", () => {
  const unrelatedEn =
    "The football match ended with a victory for the home team after " +
    "extra time and penalties in front of a full stadium of fans who " +
    "cheered loudly for their players until the final whistle blew.";
  const r = compareHrWithEnSource(HR_COPIED, unrelatedEn);
  assert.ok(r.similarityPercent < 5, String(r.similarityPercent));
  assert.equal(r.matches.length, 0);
});

test("izvještaj kaže da je signal, ne plagijat", () => {
  const r = compareHrWithEnSource(HR_COPIED, EN_SOURCE);
  assert.match(r.note, /početni signal/i);
  assert.match(r.note, /nije plagijat/);
});

test("prazan tekst ne puca i daje nulu", () => {
  const r = compareHrWithEnSource("", EN_SOURCE);
  assert.equal(r.wordCount, 0);
  assert.equal(r.similarityPercent, 0);
  assert.equal(r.dictionaryCoveragePercent, 0);
  assert.deepEqual(r.matches, []);
});
