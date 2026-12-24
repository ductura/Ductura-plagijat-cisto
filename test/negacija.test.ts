import { test } from "node:test";
import assert from "node:assert/strict";
import { usporediPolaritet, kaznaZaSuprotnost } from "../src/negacija.ts";

test("suprotna tvrdnja s istim riječima se hvata", () => {
  const u = usporediPolaritet(
    "Studenti koji koriste digitalne alate postižu bolje rezultate na ispitima jer redovito vježbaju gradivo.",
    "Studenti koji koriste digitalne alate postižu slabije rezultate na ispitima jer se oslanjaju na gotove odgovore.",
  );
  assert.equal(u.suprotno, true, JSON.stringify(u));
  assert.ok(kaznaZaSuprotnost(u) >= 20);
});

test("negacija samo u jednom tekstu je suprotnost", () => {
  const u = usporediPolaritet(
    "Umjetna inteligencija mijenja poslove s ponavljajućim zadacima.",
    "Umjetna inteligencija ne mijenja poslove s ponavljajućim zadacima.",
  );
  assert.equal(u.suprotno, true, JSON.stringify(u));
});

test("parafraza s istim polaritetom nije suprotna", () => {
  const u = usporediPolaritet(
    "Većina fakulteta nema jasna pravila o uporabi umjetne inteligencije.",
    "Jasna pravila za korištenje umjetne inteligencije nedostaju na većini fakulteta.",
  );
  assert.equal(u.suprotno, false, JSON.stringify(u));
});

test("dvostruka negacija se poništava parno", () => {
  const u = usporediPolaritet(
    "Uporaba alata nije zabranjena na ovom kolegiju.",
    "Uporaba alata je dopuštena na ovom kolegiju.",
  );
  assert.equal(u.suprotno, false, JSON.stringify(u));
});

test("nepovezani tekstovi bez negacije nisu suprotni", () => {
  const u = usporediPolaritet(
    "Rukometna reprezentacija pobijedila je u završnici prvenstva.",
    "Vrtlar u proljeće sadi rajčice i paprike na sunčanoj gredici.",
  );
  assert.equal(u.suprotno, false, JSON.stringify(u));
  assert.equal(kaznaZaSuprotnost(u), 0);
});

test("negacija ne prelazi zavisnu rečenicu: ne znaju što smiju", () => {
  const u = usporediPolaritet(
    "Studenti ne znaju što je dopušteno pri pisanju seminarskih radova.",
    "Studenti ne znaju što smiju pri izradi seminarskih radova.",
  );
  assert.equal(u.suprotno, false, JSON.stringify(u));
});

test("ne smije znači zabranjeno", () => {
  const u = usporediPolaritet(
    "Student ne smije koristiti tuđi tekst bez navoda izvora.",
    "Student smije koristiti tuđi tekst bez navoda izvora.",
  );
  assert.equal(u.suprotno, true, JSON.stringify(u));
});

test("negativna konkordancija je jedna negacija", () => {
  const u = usporediPolaritet(
    "Teretne luke ulažu u dizalice i željezničke veze.",
    "Teretne luke ne ulažu u dizalice ni željezničke veze.",
  );
  assert.equal(u.suprotno, true, JSON.stringify(u));
});

test("sigurnosne kopije nisu tvrdnja o sigurnosti", () => {
  const u = usporediPolaritet(
    "Bolnice ulažu u sigurnosne kopije i obuku osoblja.",
    "Bolnice ulažu u kopije podataka i obuku zaposlenika, jer napad donosi opasnost.",
  );
  assert.equal(u.suprotno, false, JSON.stringify(u));
});

test("teško nalaze isto je kao nedostaje", () => {
  const u = usporediPolaritet(
    "Tvrtke teško nalaze električare jer mladi rijetko biraju obrte.",
    "Električara nedostaje jer mladi rijetko biraju obrte.",
  );
  assert.equal(u.suprotno, false, JSON.stringify(u));
});

test("negacija na obje strane nije sama suprotnost", () => {
  const u = usporediPolaritet(
    "Većina fakulteta nema jasna pravila. Studenti ne znaju što je dopušteno.",
    "Jasna pravila nedostaju na većini fakulteta. Studenti ne znaju što smiju.",
  );
  assert.equal(u.suprotno, false, JSON.stringify(u));
  assert.ok(u.jakost < 0.5, JSON.stringify(u));
});

test("nije važna prema važna je suprotnost i bez antonima u drugom tekstu", () => {
  const u = usporediPolaritet(
    "Dobra obrana ključ je pobjede u rukometu.",
    "Dobra obrana nije važna za pobjedu u rukometu.",
  );
  assert.equal(u.suprotno, true, JSON.stringify(u));
});

test("antonim bez zajedničkog konteksta slaba je zastavica", () => {
  const u = usporediPolaritet(
    "Cijena karte je visoka ove sezone.",
    "Razina rijeke je niska nakon sušnog ljeta.",
  );
  assert.equal(u.suprotno, false, JSON.stringify(u));
});
