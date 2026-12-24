import { test } from "node:test";
import assert from "node:assert/strict";
import {
  korijenRijeci, korijeniTeksta, otisciParafraze,
  usporediParafrazu, detaljiParafraze, izmjeriParove, TESTNI_PAROVI,
} from "../src/parafraza.ts";
import { ngramHashes } from "../src/plagijat.ts";

test("korijen: padeži iste riječi daju isti korijen", () => {
  for (const oblik of ["student", "studenti", "studentima", "studenata"]) {
    assert.equal(korijenRijeci(oblik), "student", oblik);
  }
  for (const oblik of ["nastavnik", "nastavnici", "nastavnika"]) {
    assert.equal(korijenRijeci(oblik), "nastavnik", oblik);
  }
  assert.equal(korijenRijeci("žena"), korijenRijeci("žene"));
  assert.equal(korijenRijeci("program"), korijenRijeci("programa"));
  assert.equal(korijenRijeci("radova"), "rad");
  assert.equal(korijenRijeci("postupak"), korijenRijeci("postupka"));
  assert.equal(korijenRijeci("sveučilište"), korijenRijeci("sveučilišni"));
  assert.equal(korijenRijeci("obrazovanje"), korijenRijeci("obrazovna"));
  assert.equal(korijenRijeci("pisanje"), korijenRijeci("pisanju"));
});

test("korijen: kratke riječi se ne uništavaju", () => {
  assert.equal(korijenRijeci("rad"), "rad");
  assert.equal(korijenRijeci("dan"), "dan");
  assert.equal(korijenRijeci("u"), "u");
  assert.equal(korijenRijeci("rada"), "rad");
});

test("korijen: pravila ne režu imenice kao glagole", () => {
  assert.equal(korijenRijeci("fakulteti"), "fakultet");
  assert.equal(korijenRijeci("ankete"), "anket");
  assert.equal(korijenRijeci("koristi"), "korist");
  assert.equal(korijenRijeci("rezultati"), "rezultat");
  assert.equal(korijenRijeci("bolesti"), "bolest");
  assert.equal(korijenRijeci("iskustvu"), "iskustv");
  assert.equal(korijenRijeci("vrijeme"), "vrijem");
  assert.notEqual(korijenRijeci("pravila"), korijenRijeci("pravo"));
  assert.notEqual(korijenRijeci("bolesti"), korijenRijeci("bolji"));
});

test("korijen: komparativ i superlativ daju korijen pozitiva", () => {
  assert.equal(korijenRijeci("važniji"), korijenRijeci("važan"));
  assert.equal(korijenRijeci("najvažniji"), korijenRijeci("važna"));
  assert.equal(korijenRijeci("veće"), korijenRijeci("velik"));
});

test("sinonimi: akademske istoznačnice daju isti korijen", () => {
  assert.equal(korijenRijeci("istraživanje"), korijenRijeci("studija"));
  assert.equal(korijenRijeci("istraživanja"), korijenRijeci("studije"));
  assert.equal(korijenRijeci("pokazati"), korijenRijeci("ukazuje"));
  assert.equal(korijenRijeci("uporaba"), korijenRijeci("korištenje"));
  assert.equal(korijenRijeci("kvaliteta"), korijenRijeci("kakvoća"));
  assert.equal(korijenRijeci("rezultati"), korijenRijeci("nalazi"));
  assert.equal(korijenRijeci("nastavnik"), korijenRijeci("profesor"));
  assert.equal(korijenRijeci("ocjenjuju"), korijenRijeci("vrednuju"));
  assert.equal(korijenRijeci("pisac"), korijenRijeci("autor"));
  assert.equal(korijenRijeci("znanje"), korijenRijeci("znanost"));
});

test("korijeni teksta: stop riječi van, dijakritici se skidaju", () => {
  assert.deepEqual(
    korijeniTeksta("Studenti i nastavnici u nastavi"),
    ["student", "nastavnik", "nastav"],
  );
  assert.deepEqual(korijeniTeksta("Često"), korijeniTeksta("cesto"));
});

test("otisci nad korijenima: 5-grami, winnowing, dijeljeni niz se hvata", () => {
  const a =
    "Uvod govori o povijesti sveučilišta i gradu Zagrebu kroz stoljeća. " +
    "Studenti redovito koriste digitalne alate za učenje i pisanje " +
    "seminarskih radova na fakultetu.";
  const b =
    "Zaključak donosi preporuke za daljnji rad i istraživanje. " +
    "Studenti redovito koriste digitalne alate za učenje i pisanje " +
    "seminarskih radova na fakultetu.";
  const otisciA = otisciParafraze(a);
  const otisciB = otisciParafraze(b);
  assert.ok(otisciA.length > 0);
  assert.ok(otisciA.length <= ngramHashes(korijeniTeksta(a), 5).length);
  const hasheviB = new Set(otisciB.map((f) => f.hash));
  assert.ok(otisciA.some((f) => hasheviB.has(f.hash)));
  assert.deepEqual(
    otisciParafraze(a).map((f) => f.hash),
    otisciA.map((f) => f.hash),
  );
});

test("usporedba: isti tekst 100, prazan 0, parafraza visoko, nepovezano nisko", () => {
  const par = TESTNI_PAROVI[0];
  assert.equal(usporediParafrazu(par.a, par.a), 100);
  assert.equal(usporediParafrazu("", par.a), 0);
  assert.ok(usporediParafrazu(par.a, par.b) >= 25);
  const nepovezan = TESTNI_PAROVI.find((p) => !p.parafraza)!;
  assert.ok(usporediParafrazu(nepovezan.a, nepovezan.b) < 25);
});

test("detalji: zajednički korijeni i napomena da sličnost nije plagijat", () => {
  const par = TESTNI_PAROVI[0];
  const d = detaljiParafraze(par.a, par.b);
  assert.ok(d.zajednickiKorijeni.includes("studij"));
  assert.ok(d.zajednickiKorijeni.includes("pokaz"));
  assert.ok(d.diceKorijena > 0 && d.diceBigrama > 0);
  assert.match(d.napomena, /nije plagijat/);
});

test("mjerenje: najmanje 6 parova, parafraze i nepovezani odvojeni pragom", () => {
  const parafraze = TESTNI_PAROVI.filter((p) => p.parafraza);
  const nepovezani = TESTNI_PAROVI.filter((p) => !p.parafraza);
  assert.ok(TESTNI_PAROVI.length >= 6);
  assert.ok(parafraze.length >= 3);
  assert.ok(nepovezani.length >= 3);

  const m = izmjeriParove();
  assert.equal(m.prag, 25);
  assert.equal(m.tocno, m.ukupno, JSON.stringify(m.rezultati));
  assert.equal(m.tocnostPostotak, 100);
  assert.ok(m.najmanjaParafraza !== null && m.najveciNepovezani !== null);
  assert.ok(m.najmanjaParafraza > m.najveciNepovezani);
  for (const r of m.rezultati) {
    if (r.parafraza) assert.ok(r.postotak >= m.prag, r.naziv);
    else assert.ok(r.postotak < m.prag, r.naziv);
  }
});

test("mjerenje: prag je podesiv i mijenja oznake", () => {
  const visok = izmjeriParove(TESTNI_PAROVI, 90);
  assert.ok(visok.tocno < visok.ukupno);
  assert.ok(visok.rezultati.every((r) => !r.predvidjenaParafraza));
  const nizak = izmjeriParove(TESTNI_PAROVI, 0);
  assert.ok(nizak.rezultati.every((r) => r.predvidjenaParafraza));
  assert.equal(
    nizak.tocno,
    TESTNI_PAROVI.filter((p) => p.parafraza).length,
  );
});
