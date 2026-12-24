import test from "node:test";
import assert from "node:assert/strict";
import { navodUzRecenicu, recenice, receniceZaUsporedbu } from "../src/znacenje.ts";

const dijelovi = (t: string) => recenice(t).map(([a, b]) => t.slice(a, b));

test("recenice imaju mjesto u tekstu i ne lome se na kraticama", () => {
  assert.deepEqual(dijelovi("Prof. dr. sc. I. Horvat predaje u Zagrebu. Rad je objavljen 12. 5. 2020. godine, npr. u časopisu.\n\nNovi odlomak bez točke"),
    ["Prof. dr. sc. I. Horvat predaje u Zagrebu.", "Rad je objavljen 12. 5. 2020. godine, npr. u časopisu.", "Novi odlomak bez točke"]);
  assert.deepEqual(dijelovi("Rekao je: „To je tako.” Onda je otišao kući. Točno tako."), ["Rekao je: „To je tako.”", "Onda je otišao kući. Točno tako."]);
  assert.deepEqual(dijelovi(" \n\n "), []);
});

const uzete = (t: string, o?: Parameters<typeof receniceZaUsporedbu>[1]) => receniceZaUsporedbu(t, o).map((x) => x.tekst);
const DUGA = "Putnici lakše podnose sporu vožnju nego vožnju koju ne mogu predvidjeti.";

test("naslovi, popis literature i izuzeti dijelovi ne usporedjuju se po znacenju", () => {
  const t = `4. Anketa\n\n${DUGA}\n\nLiteratura\n\nHorvat, I. (2020). Putnici u gradu i njihove navike u prometu.\n\nPerić, A. (2021). Red vožnje i zadovoljstvo putnika u gradovima.`;
  assert.deepEqual(uzete(t), [DUGA]);
  for (const naslov of ["Angažirana filozofija – slučaj estetike i filozofije umjetnosti", "I. Vidmar, Slučaj estetike i filozofije umjetnosti u nastavi filozofije danas.",
    "168 God. 42 (2022) Sv. 4 (687–705)", "Izvorni članak UDK: 111.852(045)"]) assert.deepEqual(uzete(naslov), [], naslov);
  assert.deepEqual(uzete("Horvat, I. (2020). Kako putnici u gradu biraju prijevoz do posla. Perić, A. (2021). Red vožnje."), []);
  assert.deepEqual(uzete(`Tako misli i struka (Horvat, 2020). ${DUGA}`), [DUGA]);
  const a = t.indexOf(DUGA);
  assert.deepEqual(uzete(t, { izuzmi: [[a, a + DUGA.length]] }), []);
});

test("recenica s podudaranjem rijeci ne javlja se drugi put, a preklapanja se ne zbrajaju", () => {
  assert.deepEqual(uzete(DUGA, { pokriveno: [[0, 40]] }), []);
  assert.deepEqual(uzete(DUGA, { pokriveno: [[0, 20], [0, 20], [5, 20]] }), [DUGA]);
});

test("model dobiva ocisceni tekst, a mjesto ostaje u izvorniku", () => {
  const t = DUGA.replace("sporu", "sp\u200boru").replace("vožnju koju", "vož-\nnju koju").replace("Putnici", "Putn\u0456ci");
  const [x] = receniceZaUsporedbu(t);
  assert.equal(x.tekst, DUGA);
  assert.deepEqual(x.raspon, [0, t.length]);
});

test("navod uz recenicu prepoznaje se u njoj i odmah iza nje", () => {
  const t = "Putnici lakše podnose sporu vožnju od nepredvidive (Horvat, 2020). Raspored je zato važniji od brzine, kako pokazuje anketa. Cijena je manje važna od točnosti. [3]";
  assert.deepEqual(receniceZaUsporedbu(t).map((x) => navodUzRecenicu(t, x.raspon)), [true, false, true]);
});
