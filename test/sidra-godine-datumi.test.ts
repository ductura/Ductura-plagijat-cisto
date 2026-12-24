import { test } from "node:test";
import assert from "node:assert/strict";
import { domenskaSidra, domenskaSlicnost } from "../src/sidra-domene.ts";

const jaka = (t: string) => domenskaSidra(t).jaka;

test("datum riječju i znamenkama isti je podatak", () => {
  assert.ok(jaka("proglašeno 1. prosinca 1918. u Beogradu").has("datum 1.12.1918"));
  assert.ok(jaka("proglašeno 1.12.1918. u Beogradu").has("datum 1.12.1918"));
  assert.ok(jaka("rok je petak, 14. ožujka").has("datum 14.3"));
  assert.ok(jaka("predaje se do petka 14.3.").has("datum 14.3"));
});

test("decimala nije datum", () => {
  assert.ok(!jaka("manjak od 3.1% BDP-a").has("datum 3.1"));
  assert.ok(!jaka("rast od 2.4 mlrd. eura").has("datum 2.4"));
});

test("godina s oznakom, goli broj nije godina", () => {
  assert.ok(jaka("osnovano je 1669. godine").has("godina 1669"));
  assert.ok(jaka("utemeljeno je godine 1669.").has("godina 1669"));
  assert.ok(jaka("rat od 1939. do 1945. godine").has("godina 1939"));
  assert.ok(jaka("rat od 1939. do 1945. godine").has("godina 1945"));
  assert.ok(!jaka("plaća od 1340 eura").has("godina 1340"));
  assert.ok(!jaka("most dug 2400 metara").has("godina 2400"));
  assert.ok(!jaka("raspon od 82 do 134.").has("godina 134"));
});

test("godina prije Krista", () => {
  assert.ok(jaka("Cezar je ubijen 44. godine prije Krista").has("godina 44 prkr"));
  assert.ok(jaka("Cezar je ubijen 44. pr. Kr.").has("godina 44 prkr"));
});

test("stoljeće znamenkom, riječju i rimskim brojem", () => {
  assert.ok(jaka("u 19. stoljeću").has("stoljece 19"));
  assert.ok(jaka("tijekom devetnaestog stoljeća").has("stoljece 19"));
  assert.ok(jaka("u XIX. stoljeću").has("stoljece 19"));
});

test("desetljeće riječju i znamenkama", () => {
  assert.ok(jaka("šezdesetih godina gradnja je rasla").has("desetljece 60"));
  assert.ok(jaka("u 1960-ima gradnja je rasla").has("desetljece 60"));
  assert.ok(jaka("u 60-ih godina").has("desetljece 60"));
});

test("razred i semestar rednim brojem", () => {
  assert.ok(jaka("učenici 5. razreda").has("5 razred"));
  assert.ok(jaka("u petom razredu").has("5 razred"));
  assert.ok(jaka("student trećeg semestra").has("3 semestar"));
  assert.ok(jaka("u 3. semestru").has("3 semestar"));
});

test("školska godina u oba zapisa", () => {
  assert.ok(jaka("školska godina 2024./2025.").has("skolska godina 2024/25"));
  assert.ok(jaka("školska godina 2024/25").has("skolska godina 2024/25"));
});

test("dob riječju i godinama", () => {
  assert.ok(jaka("sedmogodišnjaci pamte pet riječi").has("7 godina"));
  assert.ok(jaka("djeca od sedam godina pamte").has("7 godina"));
  assert.ok(jaka("nakon tridesete godine").has("30 godina"));
});

test("kvocijent inteligencije i skala", () => {
  assert.ok(jaka("prosječan kvocijent inteligencije iznosio je 108").has("iq 108"));
  assert.ok(jaka("IQ je prosječno bio 108").has("iq 108"));
  assert.ok(jaka("na skali od 1 do 5").has("skala 1-5"));
  assert.ok(jaka("na skali 1-5").has("skala 1-5"));
});

test("razlomci riječju", () => {
  assert.ok(jaka("tri četvrtine učenika").has("75 posto"));
  assert.ok(jaka("polovina razreda").has("50 posto"));
});

test("parafraza povijesti, psihologije i pedagogije iznad praga, drugi rad ispod", () => {
  const p = domenskaSlicnost(
    "Kraljevina SHS proglašena je 1. prosinca 1918. u Beogradu.",
    "U Beogradu je 1.12.1918. proglašena Kraljevina Srba, Hrvata i Slovenaca.");
  assert.ok(p.postotak >= 40, String(p.postotak));
  const ps = domenskaSlicnost(
    "Anksioznost je prijavilo 34 posto studenata, a depresivne simptome 18 posto.",
    "Tjeskobu je navelo 34% studenata, dok je simptome depresije imalo 18%.");
  assert.ok(ps.postotak >= 40, String(ps.postotak));
  const pe = domenskaSlicnost(
    "U razredu je bilo 28 učenika, od toga 15 djevojčica i 13 dječaka.",
    "Odjeljenje je brojalo dvadeset osam učenika, petnaest djevojčica i trinaest dječaka.");
  assert.ok(pe.postotak >= 40, String(pe.postotak));
  const drugi = domenskaSlicnost(
    "Kraljevina SHS proglašena je 1. prosinca 1918. u Beogradu.",
    "Muzeji vikendom otvaraju vrata bez naplate ulaznica.");
  assert.ok(drugi.postotak < 40, String(drugi.postotak));
});
