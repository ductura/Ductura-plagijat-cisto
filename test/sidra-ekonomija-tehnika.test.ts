import { test } from "node:test";
import assert from "node:assert/strict";
import { domenskaSidra, domenskaSlicnost } from "../src/sidra-domene.ts";
import { rijeciSBrojevima } from "../src/pravno.ts";
import { SLOJEVI_PAKETA, GRANICE_PAKETA, compare } from "../src/paket.ts";

const jaka = (t: string) => domenskaSidra(t).jaka;

test("ekonomija: milijarde riječju i kraticom", () => {
  assert.ok(jaka("manjak od 2,4 milijarde eura").has("2.4 mlrd eur"));
  assert.ok(jaka("deficit od 2.4 mlrd. eura").has("2.4 mlrd eur"));
  assert.ok(jaka("dug od 46 milijardi eura").has("46 mlrd eur"));
});

test("ekonomija: posto BDP-a u oba zapisa", () => {
  assert.ok(jaka("3,1 posto BDP-a").has("3.1 posto bdp"));
  assert.ok(jaka("3.1% bruto domaćeg proizvoda").has("3.1 posto bdp"));
});

test("ekonomija: decimalni postotak riječju i znakom", () => {
  assert.ok(jaka("inflacija od 4,2 posto").has("4.2 posto"));
  assert.ok(jaka("rast cijena od 4.2%").has("4.2 posto"));
});

test("ekonomija: petina je 20 posto", () => {
  assert.ok(jaka("oko petine BDP-a").has("20 posto"));
});

test("tehnika: snaga i energija, kratica i riječ", () => {
  assert.ok(jaka("elektrana od 50 MW").has("50 mw"));
  assert.ok(jaka("postrojenje od pedeset megavata").has("50 mw"));
  assert.ok(jaka("proizvede 70 GWh").has("70 gwh"));
  assert.ok(jaka("da 70 gigavatsati").has("70 gwh"));
});

test("tehnika: brzina u km/h i kilometrima na sat", () => {
  assert.ok(jaka("brzina od 160 km/h").has("160 km/h"));
  assert.ok(jaka("vozi 160 kilometara na sat").has("160 km/h"));
  assert.ok(jaka("vozi devedeset kilometara na sat").has("90 km/h"));
});

test("tehnika: napon, struja, frekvencija, temperatura", () => {
  assert.ok(jaka("napon 230 V i osigurač 16 A").has("230 v"));
  assert.ok(jaka("struja od 230 volta i šesnaest ampera").has("16 a"));
  assert.ok(jaka("frekvencija 3,2 GHz").has("3.2 ghz"));
  assert.ok(jaka("voda na 60 stupnjeva").has("60 c"));
  assert.ok(jaka("voda na 60 °C").has("60 c"));
});

test("tehnika: decimala se ne raspada u lažno sidro", () => {
  assert.ok(!jaka("procesor od 3,2 GHz").has("2 ghz"));
  assert.ok(!jaka("potrošnja 5,4 litre").has("4 l"));
});

test("složeni brojevi riječima", () => {
  assert.deepEqual(rijeciSBrojevima("rok od dvadeset pet godina"),
    ["rok", "od", "25", "godina"]);
  assert.deepEqual(rijeciSBrojevima("veća za stotinu dvadeset eura"),
    ["veca", "za", "120", "eura"]);
  assert.deepEqual(rijeciSBrojevima("srednja dob šezdeset dvije godine"),
    ["srednja", "dob", "62", "godine"]);
});

test("parafraza ekonomije i tehnike iznad praga, drugi rad ispod", () => {
  const e = domenskaSlicnost(
    "Proračunski manjak iznosi 2,4 milijarde eura, odnosno 3,1 posto BDP-a.",
    "Deficit proračuna je 2.4 mlrd. eura, što čini 3.1% bruto domaćeg proizvoda.");
  assert.ok(e.postotak >= 40, String(e.postotak));
  const t = domenskaSlicnost(
    "Solarna elektrana snage 50 MW godišnje proizvede oko 70 GWh električne energije.",
    "Fotonaponsko postrojenje od pedeset megavata u godini dana da približno 70 gigavatsati struje.");
  assert.ok(t.postotak >= 30, String(t.postotak));
  const drugi = domenskaSlicnost(
    "Inflacija je u studenome iznosila 4,2 posto na godišnjoj razini.",
    "Tržnice subotom ujutro i dalje okupljaju cijele kvartove.");
  assert.ok(drugi.postotak < 40, String(drugi.postotak));
});

test("paket: slojevi, granice i ulaz radi", () => {
  assert.equal(SLOJEVI_PAKETA.length, 11);
  assert.ok(GRANICE_PAKETA.some((g) => g.includes("AI postotak")));
  const r = compare("student piše seminarski rad o inflaciji i kamatama danas",
    "student piše seminarski rad o inflaciji i kamatama danas");
  assert.ok(r.similarityPercent > 0);
});
