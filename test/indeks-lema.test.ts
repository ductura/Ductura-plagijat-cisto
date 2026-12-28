import test from "node:test";
import assert from "node:assert/strict";
import { IndeksLema } from "../src/indeks-lema.ts";

function zapis(dokument: string, leme: string[], odlomak = 0, ustanova = "A") {
  return { ustanova, dokument, odlomak, tokeni: leme.map((lema, i) => ({ lema, pocetak: i*10, kraj: i*10+lema.length })) };
}

test("ručno pripremljen izlaz analizatora povezuje oblike i čuva izvorne raspone", () => {
  const i = new IndeksLema("A"), tekst = "Studenti pišu studentima.";
  i.dodaj({ ustanova: "A", dokument: "d", odlomak: 2, tokeni: [
    { lema: "student", pocetak: 0, kraj: 8 }, { lema: "pisati", pocetak: 9, kraj: 13 },
    { lema: "student", pocetak: 14, kraj: 24 },
  ] });
  i.dodaj(zapis("e", ["student"]));
  const [x,y] = i.trazi("A", ["STUDENT"]).sort((a,b) => b.mjesta.length - a.mjesta.length);
  assert.deepEqual(x.mjesta.map(m => tekst.slice(m.pocetak,m.kraj)), ["Studenti", "studentima"]);
  assert.ok(x.mjesta.every(m => m.id === y.mjesta[0].id));
  x.mjesta[0].id = -1;
  assert.ok(i.trazi("A", ["student"]).every(x => x.mjesta.every(m => m.id > 0)));
});

test("BM25 vrednuje rijetku lemu, učestalost i duljinu, upit bez duplikata", () => {
  const i = new IndeksLema("A");
  i.dodaj(zapis("d", ["rad", "rad"], 2));
  i.dodaj(zapis("d", ["rad", "kriza"], 1));
  const x = i.trazi("A", ["rad", "kriza"]);
  assert.deepEqual(x.map(k => k.odlomak), [1,2]);
  assert.ok(Math.abs(x[0].bodovi - (Math.log(1.2) + Math.log(2))) < 1e-10);
  assert.deepEqual(i.trazi("A", ["rad", "rad", "kriza"], 1), [x[0]]);
  assert.equal(i.trazi("A", ["rad"])[0].odlomak, 2);
  i.dodaj(zapis("e", ["kriza"]));
  assert.equal(i.trazi("A", ["kriza"])[0].dokument, "e");
});

test("odvojeni indeksi odbijaju čitanje i unos druge ustanove", () => {
  const i = new IndeksLema("A"), j = new IndeksLema("B");
  i.dodaj(zapis("d", ["rad"]));
  j.dodaj(zapis("d", ["kriza"], 0, "B"));
  assert.throws(() => i.trazi("B", ["rad"]), /ustanova/);
  assert.throws(() => i.dodaj(zapis("e", ["kriza"], 0, "B")), /ustanova/);
  assert.deepEqual(i.trazi("A", ["kriza"]), []);
  assert.deepEqual(j.trazi("B", ["rad"]), []);
  assert.throws(() => new IndeksLema(" "));
});

test("neispravni podaci i duplikati ne mijenjaju rječnik ni rezultate", () => {
  const i = new IndeksLema("A");
  const x = zapis("d", ["test", "rad"]);
  x.tokeni[1].pocetak = 2;
  assert.throws(() => i.dodaj(x), /položaj/);
  assert.throws(() => i.dodaj(zapis("d", ["test", "_"])), /lema/);
  const y = zapis("d", ["čaj"]);
  i.dodaj(y);
  assert.throws(() => i.dodaj(y), /postoji/);
  assert.equal(i.trazi("A", ["čaj".normalize("NFD")])[0].mjesta[0].id, 1);
  assert.deepEqual(i.trazi("A", ["test", "caj"]), []);
  assert.throws(() => i.trazi("A", ["čaj"], 0));
});

test("prazno mjesto u nizu ne ostavlja djelomičan upis", () => {
  const i = new IndeksLema("A"), x = zapis("d", ["student"]);
  x.tokeni.length = 2;
  assert.throws(() => i.dodaj(x));
  assert.deepEqual(i.trazi("A", ["student"]), []);
  i.dodaj(zapis("d", ["student"]));
  assert.equal(i.trazi("A", ["student"]).length, 1);
});
