import { test } from "node:test";
import assert from "node:assert/strict";
import { HrLeme } from "../src/hr-leme.ts";
import { IndeksLema } from "../src/indeks-lema.ts";

const parovi = ["vrt", "brod", "grad", "vlak"].map(lema => ({ oblik: lema + "ovima", lema }));

test("nepoznatom obliku pomažu četiri različita primjera, ne ponavljanje jedne riječi", () => {
  const x = new HrLeme(parovi);
  assert.deepEqual(x.lematiziraj("STANOVIMA"), { lema: "stan", nacin: "nastavak" });
  assert.equal(new HrLeme(Array(50).fill(parovi[0])).lematiziraj("stanovima").nacin, "izvorno");
  assert.deepEqual(x.lematiziraj("Mi"), { lema: "mi", nacin: "izvorno" });
});

test("dvosmislen oblik bira najčešću lemu, izjednačeni rezultat ne ovisi o poretku", () => {
  const a = { oblik: "RADI", lema: "raditi" }, b = { oblik: "radi", lema: "radi" };
  assert.deepEqual(new HrLeme([a,b,a]).lematiziraj("radi"), { lema: "raditi", nacin: "rjecnik" });
  assert.deepEqual(new HrLeme([a,b]).lematiziraj("radi"), new HrLeme([b,a]).lematiziraj("radi"));
  assert.throws(() => new HrLeme([]));
  assert.throws(() => new HrLeme([{ oblik: "riječ", lema: "_" }]));
});

test("indeks prepoznaje padež u odlomku, bez pomicanja UTF-16 mjesta ili gubitka dijakritika", () => {
  const m = new HrLeme([...parovi, { oblik: "učenicima", lema: "učenik" }]);
  const tekst = "📚 UČENICIMA u stanovima.".normalize("NFD");
  const i = new IndeksLema("a");
  i.dodaj({ ustanova: "a", dokument: "d", odlomak: 1, tokeni: m.analiziraj(tekst) });
  const [nalaz] = i.trazi("a", ["učenik", "stan"]);
  assert.deepEqual(nalaz.mjesta.map(m => tekst.slice(m.pocetak, m.kraj).normalize("NFC")), ["UČENICIMA", "stanovima"]);
  assert.deepEqual(i.trazi("a", ["ucenik"]), []);
});
