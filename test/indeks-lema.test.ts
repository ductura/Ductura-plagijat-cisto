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

test("kompaktni indeks i izbor K najboljih daju isti BM25 kao izravni izračun nad svim odlomcima", () => {
  const i = new IndeksLema("A");
  const podaci = Array.from({ length: 720 }, (_, d) => zapis(String(Math.floor(d / 3)),
    ["svi", ...Array.from({ length: 1 + d % 11 }, (_, j) => "x" + ((d + j) % 7))], d % 3));
  const ids = new Map<string, number>();
  for (const x of podaci) {
    for (const t of x.tokeni) if (!ids.has(t.lema)) ids.set(t.lema, ids.size + 1);
    i.dodaj(x);
  }
  const n = podaci.length, prosjek = podaci.reduce((s, x) => s + x.tokeni.length, 0) / n;
  for (const upit of [["svi"], ["x2", "x2"], ["svi", "x1", "x4", "x6", "nema"]]) {
    const pojmovi = [...new Set(upit)];
    const df = pojmovi.map(l => podaci.filter(x => x.tokeni.some(t => t.lema === l)).length);
    const svi = podaci.map(({ dokument, odlomak, tokeni }) => {
      const mjesta = tokeni.filter(t => pojmovi.includes(t.lema))
        .map(({ lema, pocetak, kraj }) => ({ id: ids.get(lema)!, pocetak, kraj }));
      let bodovi = 0;
      pojmovi.forEach((l, j) => {
        const tf = tokeni.filter(t => t.lema === l).length;
        const idf = Math.log1p((n - df[j] + 0.5) / (df[j] + 0.5));
        bodovi += idf * tf * 2.2 / (tf + 1.2 * (0.25 + 0.75 * tokeni.length / prosjek));
      });
      return { dokument, odlomak, bodovi, mjesta };
    }).filter(x => x.bodovi > 0).sort((a, b) => b.bodovi - a.bodovi ||
      (a.dokument === b.dokument ? a.odlomak - b.odlomak : a.dokument < b.dokument ? -1 : 1));
    for (const k of [1, 2, 19, 20, 2000]) assert.deepEqual(i.trazi("A", upit, k), svi.slice(0, k));
  }
});

test("učestalost i položaji preko granica bloka i iznad 32 bita", () => {
  const i = new IndeksLema("A");
  const x = zapis("d", Array(1030).fill("a"));
  x.tokeni[1027].pocetak = 2 ** 32;
  x.tokeni[1027].kraj = 2 ** 32 + 3;
  x.tokeni.length = 1028;
  i.dodaj(x);
  const [nalaz] = i.trazi("A", ["a"]);
  assert.equal(nalaz.mjesta.length, 1028);
  assert.deepEqual(nalaz.mjesta.at(-1), { id: 1, pocetak: 2 ** 32, kraj: 2 ** 32 + 3 });
  assert.equal(nalaz.bodovi, Math.log1p(0.5 / 1.5) * 1028 * 2.2 / (1028 + 1.2));
});

test("dva opća pojma zadržavaju redoslijed zbrajanja i položaje neovisno o redu upita", () => {
  const i = new IndeksLema("A");
  for (let d = 0; d < 200; d++) i.dodaj(zapis(String(d), [
    "prvi", "drugi", d % 10 === 1 ? "x" : "a", d % 7 === 0 ? "y" : "b",
    ...Array(d % 5).fill("a"),
  ]));
  for (const q of [["prvi", "drugi", "x", "y"], ["x", "prvi", "y", "drugi"], ["y", "x", "drugi", "prvi"]]) {
    // Limit veći od broja odlomaka prisiljava puni obilazak svih popisa.
    const svi = i.trazi("A", q, 201);
    assert.equal(svi.length, 200);
    for (const k of [1, 10, 20, 29, 30, 60]) assert.deepEqual(i.trazi("A", q, k), svi.slice(0, k));
  }
});

test("kratak odlomak sa samo općim pojmom može nadmašiti dugi s dva pojma", () => {
  const i = new IndeksLema("A");
  i.dodaj(zapis("kratak", ["svi"]));
  for (let d = 0; d < 6; d++) i.dodaj(zapis(String(d), ["svi", "x"]));
  i.dodaj(zapis("dugi", ["svi", "x", ...Array(10000).fill("a")]));
  const x = i.trazi("A", ["svi", "x"], 7);
  assert.equal(x[6].dokument, "kratak");
  assert.deepEqual(x, i.trazi("A", ["svi", "x"], 8).slice(0, 7));
});

test("80 % pojavnosti, razne duljine i proširenje indeksa daju isto rangiranje, bodove i mjesta kao puni prolaz", () => {
  const i = new IndeksLema("A");
  // Na svakih 10 redaka x se nalazi u dva, od kojih samo jedan ima i često.
  for (let d = 0; d < 800; d++) i.dodaj(zapis(String(d), [
    d % 5 === 0 ? "drugo" : "često", "svi", d % 10 < 2 ? "x" : "a",
    d % 13 === 1 ? "y" : "b", ...Array(d % 5).fill("a"),
  ]));
  for (const q of [["često", "x"], ["x", "često", "y"], ["svi", "često", "x", "y"], ["y", "x", "često"]]) {
    const svi = i.trazi("A", q, 801);
    for (const k of [1, 20, 100, 160, 161]) assert.deepEqual(i.trazi("A", q, k), svi.slice(0, k));
  }
  const q = ["često", "x"];
  const x = i.trazi("A", q, 160);
  assert.equal(x.filter(k => k.mjesta.length === 2).length, 80);
  assert.equal(x.filter(k => k.mjesta.length === 1).length, 80);

  // Granica između riječi maske, nova pojava i dopuna bez nove pojave.
  for (const prvi of ["drugo", "često"]) {
    i.dodaj(zapis(prvi, [prvi, "x"]));
    const svi = i.trazi("A", q, 1000);
    assert.deepEqual(i.trazi("A", q, 160), svi.slice(0, 160));
  }
  // S tf > 1 gornja granica za jednu pojavu više se ne primjenjuje.
  i.dodaj(zapis("ponavljanje", ["često", "često", "x"]));
  assert.deepEqual(i.trazi("A", q, 160), i.trazi("A", q, 1000).slice(0, 160));
});

test("pakiranje čuva granice, ponavljanja i prijelaze uskih i širokih blokova", () => {
  const indeks = new IndeksLema("A");
  for (let i=0; i<1540; ++i) {
    const pocetak = i === 520 ? 0x1000000 : i === 1537 ? 2**40 : 0xffffff;
    const kraj = pocetak + (i === 1536 ? 256 : 255);
    indeks.dodaj({ustanova:"A", dokument:String(i), odlomak:0,
      tokeni:[{lema:"ista",pocetak,kraj}]});
  }
  const svi = indeks.trazi("A", ["ista"], 1540);
  assert.equal(svi.length,1540);
  for (const x of svi) {
    const i = Number(x.dokument);
    const pocetak = i === 520 ? 0x1000000 : i === 1537 ? 2**40 : 0xffffff;
    assert.deepEqual(x.mjesta,[{id:1,pocetak,kraj:pocetak+(i === 1536 ? 256 : 255)}]);
  }
});

test("već poznate leme i drugačije napisani oblici čuvaju ID i provjeru cijelog zapisa", () => {
  const i = new IndeksLema("A");
  i.dodaj(zapis("a:b", ["žito", "ŽITO"]));
  assert.throws(() => i.dodaj(zapis("b", ["žito", "_"])));
  assert.equal(i.trazi("A", ["žito"]).length, 1);
  i.dodaj(zapis("b", ["žito", " ŽITO ", "žito".normalize("NFD")]));
  const x = i.trazi("A", ["ŽITO"]);
  assert.deepEqual(x.map(k => k.mjesta.map(m => m.id)), [[1,1,1],[1,1]]);
  assert.throws(() => i.dodaj(zapis("a:b", ["drugo"])), /već postoji/);
});

test("jednaka duljina i tf=1, dva česta pojma uz masku i prijelaz na razne duljine", () => {
  const i = new IndeksLema("A");
  const n = 1200;
  for (let d = 0; d < n; d++) i.dodaj(zapis(String(d), [
    d % 5 ? "često" : "drugo", d % 11 ? "obično" : "rijetko", d % 7 ? "a" : "x", d % 13 ? "b" : "y",
  ]));
  const upiti = [["često","x","obično","y"], ["x","y","često","obično"], ["često","obično","x","y"]];
  for (const q of upiti) {
    const puni = i.trazi("A", q, n + 1);
    assert.deepEqual(i.trazi("A", q, 20), puni.slice(0,20));
    const df = new Map([["često",960],["obično",1090],["x",172],["y",93]]);
    const m = puni.find(x => x.dokument === "91")!;
    let ocekivano = 0;
    for (const t of q) {
      const broj = df.get(t)!;
      ocekivano += Math.log1p((n - broj + 0.5) / (broj + 0.5)) * 2.2 / 2.2;
    }
    assert.equal(m.bodovi, ocekivano);
    assert.equal(m.mjesta.length, 4);
  }
  i.dodaj(zapis("novi", ["x", "y", "x"]));
  for (const q of upiti) {
    const puni = i.trazi("A", q, n + 2);
    assert.deepEqual(i.trazi("A", q, 20), puni.slice(0,20));
    assert.equal(puni[0].dokument, "novi");
  }
});
