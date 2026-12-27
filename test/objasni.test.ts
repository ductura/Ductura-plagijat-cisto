import assert from "node:assert/strict";
import { test } from "node:test";
import { najvaznije, promjene, zapisIzvora, zasto } from "../prikaz/objasni.js";
import { podaciIzvjestaja } from "../src/agent/izvjestaj.ts";

const IZVOR = "Lokalna samouprava ima značajan utjecaj na svakodnevni život građana jer odlučuje o komunalnim uslugama, prostoru i školama u svojoj zajednici.";
const RAD = IZVOR.replace("značajan", "velik").replace("prostoru", "zemljištu");
const nalaz = (rad: string) => podaciIzvjestaja(`Uvodna rečenica stoji ovdje sama. ${rad} Zatim slijedi zaključak autora.`, [{ url: "https://primjer.hr/a", tekst: IZVOR }], "1. 1. 2026.");

test("objasnjenje navodi jednake i zamijenjene rijeci", () => {
  const x = nalaz(RAD), p = x.izvjestaj.podudaranja[0];
  assert.deepEqual(promjene(x.tekst, p), [{ rad: "velik", izvor: "značajan", rijeci: 1 }, { rad: "zemljištu", izvor: "prostoru", rijeci: 1 }]);
  assert.match(zasto(x.tekst, p), /^Od 19 riječi u odlomku, 17 ih je jednako kao u izvoru i istim redom\. Mjesta sa zamijenjenim riječima: 2\. Uz odlomak/);
  const y = nalaz(IZVOR);
  assert.deepEqual(promjene(y.tekst, y.izvjestaj.podudaranja[0]), []);
  assert.match(zasto(y.tekst, y.izvjestaj.podudaranja[0]), /^Sve riječi u odlomku \(20\) jednake su kao u izvoru i istim redom/);
});
test("kad se jednake rijeci ne mogu upariti, o promjenama se nista ne tvrdi", () => {
  const p = { pocetak: 0, kraj: 9, jednako: [[0, 3]], odlomakIzvora: "aaa bbb ccc", jednakoIzvora: [[0, 7]], kategorija: "uncited" };
  assert.equal(promjene("aaa xx yy", p), null);
  assert.doesNotMatch(zasto("aaa xx yy", p), /redom|zamijenjenim/);
});
test("prvo se pokazuju dulja mjesta bez navoda, svaki dio rada jednom", () => {
  const n = (pocetak: number, kraj: number, rijeci: number, kategorija = "uncited") => ({ pocetak, kraj, rijeci, kategorija });
  assert.deepEqual(najvaznije([n(0, 100, 10), n(200, 900, 90, "correctly-cited"), n(1000, 1500, 50, "cited-without-quotes"), n(2000, 2300, 30), n(2100, 2300, 20), n(3000, 3100, 12)], 3), [3, 2, 5]);
});
test("zapis izvora sadrzi samo poznate podatke", () => {
  assert.equal(zapisIzvora({ vrsta: "javni-izvor", naslov: "Primjer", autori: "primjer.hr", poveznica: "https://primjer.hr/a" }, "1. 1. 2026."), "Primjer. https://primjer.hr/a (pristupljeno 1. 1. 2026.)");
  assert.equal(zapisIzvora({ vrsta: "javni-izvor", naslov: "Primjer", autori: "Horvat, A.", godina: 2020, poveznica: null }, "1. 1. 2026."), "Horvat, A. (2020). Primjer");
  assert.equal(zapisIzvora({ vrsta: "predani-rad", naslov: "x" }, "1. 1. 2026."), null);
});
