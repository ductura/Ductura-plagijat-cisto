import { test } from "node:test";
import assert from "node:assert/strict";
import {
  rijeciSBrojevima, sidra, pravnaSlicnost, udioPonavljanja,
} from "../src/pravno.ts";

test("brojevi riječima svode se na znamenke", () => {
  assert.deepEqual(rijeciSBrojevima("rok od četrnaest dana"),
    ["rok", "od", "14", "dana"]);
  assert.deepEqual(rijeciSBrojevima("produljuje se za dvanaest mjeseci"),
    ["produljuje", "se", "za", "12", "mjeseci"]);
});

test("sidra: broj s jedinicom isti u riječi i znamenki", () => {
  assert.ok(sidra("raskid u roku od četrnaest dana").jaka.has("14 dan"));
  assert.ok(sidra("raskid u roku od 14 dana").jaka.has("14 dan"));
});

test("sidra: članak i stavak u svim zapisima", () => {
  assert.ok(sidra("prema čl. 3. st. 1. zakona").jaka.has("cl3st1"));
  assert.ok(sidra("prema članku 3. stavku 1. zakona").jaka.has("cl3st1"));
  assert.ok(sidra("iz članka 12 stavka 2").jaka.has("cl12st2"));
});

test("sidra: postotak znakom i riječju", () => {
  assert.ok(sidra("kamata od 5% godišnje").jaka.has("5 posto"));
  assert.ok(sidra("kamata od pet posto godišnje").jaka.has("5 posto"));
});

test("pravna parafraza s brojem hvata se bolje nego prije", () => {
  const o = pravnaSlicnost(
    "Ako trgovac ne obavijesti potrošača o roku za raskid, rok se produljuje za dvanaest mjeseci.",
    "Ako prodavač ne obavijesti potrošača o tom roku, rok se produžava za 12 mjeseci.",
  );
  assert.ok(o.postotak >= 80, String(o.postotak));
  assert.deepEqual(o.zajednickaSidra, ["12 mjesec"]);
});

test("sinonimi: prekid i prodavatelj ne ruše ocjenu", () => {
  const o = pravnaSlicnost(
    "Potrošač koji raskine ugovor vraća robu o svom trošku.",
    "Kupac koji prekida ugovor vraća robu na vlastitu cijenu.",
  );
  assert.ok(o.postotak >= 50, String(o.postotak));
});

test("različit rok ne daje lažnu sigurnost", () => {
  const o = pravnaSlicnost(
    "Rok za raskid ugovora iznosi četrnaest dana od primitka robe.",
    "Rok za prigovor na račun iznosi trideset dana od izdavanja računa.",
  );
  assert.ok(o.postotak < 40, String(o.postotak));
  assert.deepEqual(o.zajednickaSidra, []);
});

test("nepovezan tekst ostaje nizak", () => {
  const o = pravnaSlicnost(
    "Ugovor sklopljen na daljinu daje pravo na raskid u roku od 14 dana.",
    "Ljetne vrućine produžile su se, a tropske noći sve su češće.",
  );
  assert.ok(o.postotak < 20, String(o.postotak));
});

test("degenerirano ponavljanje prepoznaje se", () => {
  const t = "U skladu s člankom 3. stavkom 1. stavkom 1. stavkom 2. stavkom 2. stavkom 2. stavkom 2.";
  assert.ok(udioPonavljanja(t) > 0.3);
  assert.equal(udioPonavljanja("Potrošač ima pravo na raskid ugovora."), 0);
});
