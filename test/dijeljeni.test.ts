import test from "node:test";
import assert from "node:assert/strict";
import { IndeksLema, type OdlomakLema } from "../src/indeks-lema.ts";
import { izgradiDijeljeni, DijeljeniIndeks } from "../src/dijeljeni-indeks.ts";
import { izmjeriDijeljeni } from "../bench/dijeljeni.ts";
import { izmjeriIstodobno } from "../bench/istodobno.ts";

function zapis(i:number): OdlomakLema {
  const rijeci = ["ČESTO", i%3 ? "kuća" : "kućaZ", i%2 ? "u" : "uho", i%4 ? "U" : "šuma"];
  if (i%5) rijeci.push("more");
  return { ustanova:"A", dokument:"🔍"+(i%29), odlomak:i,
    tokeni:rijeci.map((lema,j) => ({lema,pocetak:j*10,kraj:j*10+lema.length})) };
}

test("Snimka dijeli rječnik, dokumente i položaje. BM25 zadržava redoslijed, ID i raspone.", () => {
  const podaci = Array.from({length:301},(_,i) => zapis(i));
  for (const siroko of [false,true]) {
    if (siroko) {
      podaci[0].odlomak = 2**40;
      podaci[0].tokeni[3].kraj = 2**40;
    }
    const s = izgradiDijeljeni("A",()=>podaci);
    const kopija = structuredClone(s);
    for (const polje of [s.leme.znakovi,s.dokumenti.od,s.zapis,s.mjesta,s.df,s.odlomak])
      assert.ok(polje.buffer instanceof SharedArrayBuffer);
    // Prije objave provjera da klon dijeli stvarne bajtove.
    const prije = s.zapis[0];
    kopija.zapis[0]++;
    assert.equal(s.zapis[0],prije+1);
    kopija.zapis[0]--;
    const indeks = new DijeljeniIndeks(kopija), ref = new IndeksLema("A");
    for (const r of podaci) ref.dodaj(r);
    for (const q of [["često","u","uho","more"],["kućaZ"," ČESTO "],["u","U","s\u030cuma"],["more"],["x"],[]])
      for (const k of [1,3,20,500])
        assert.deepEqual(indeks.trazi("A",q,k),ref.trazi("A",q,k));
    assert.throws(()=>indeks.trazi("B",["more"]),/ustanova/);
    assert.throws(()=>indeks.trazi("A",["more"],0),/limit/);
  }
});

test("Graditelj odbija duplikate, drugu ustanovu, promjenu broja zapisa i nevaljane položaje", () => {
  assert.throws(()=>izgradiDijeljeni("A",()=>[zapis(1),zapis(1)]),/postoji/);
  assert.throws(()=>izgradiDijeljeni("B",()=>[zapis(1)]),/ustanova/);
  const x = zapis(1);
  x.tokeni[0].kraj = 100;
  assert.throws(()=>izgradiDijeljeni("A",()=>[x]),/položaj/);
  let prvi = true;
  assert.throws(()=>izgradiDijeljeni("A",()=> (prvi = !prvi) ? [] : [zapis(1)]),/promijenio/);
  assert.deepEqual(new DijeljeniIndeks(izgradiDijeljeni("A",()=>[])).trazi("A",["x"]),[]);
});

test("1/2/4 radnika nad jednom snimkom vraćaju identičan rezultat kao IndeksLema", async () => {
  const p = {radnika:1,dokumenata:200,upita:40,zagrijavanje:5};
  const ref = await izmjeriIstodobno(p);
  for (const radnika of [1,2,4]) {
    const r = await izmjeriDijeljeni({...p,radnika});
    assert.equal(r.referenca,ref.referenca);
    assert.equal(r.ukupno,radnika*p.upita);
  }
});

test("Maska ne mijenja bodove ni položaje, ni ako ima premalo rijetkih pogodaka", () => {
  const radovi = Array.from({length:200},(_,i) => ({
    ...zapis(i),
    tokeni:[i%5 ? "često":"drugo", i%4 ? "prvo":"drugo", "uvijek"]
      .map((lema,j)=>({lema,pocetak:j*10,kraj:j*10+lema.length})),
  }));
  const ref = new IndeksLema("A");
  for (const r of radovi) ref.dodaj(r);
  const s = izgradiDijeljeni("A",()=>radovi);
  assert.ok(s.maske.size > 0);
  const indeks = new DijeljeniIndeks(s);
  for (const q of [["često","drugo"],["uvijek","drugo","prvo"],["često"]])
    for (const k of [1,20,190])
      assert.deepEqual(indeks.trazi("A",q,k),ref.trazi("A",q,k));
});

test("Jednake ukupne frekvencije ne prikrivaju zamijenjene leme ni promjenu raspona", () => {
  const redak = (i:number, lema:string, pocetak=1, kraj=3) => ({
    ...zapis(i), tokeni:[{lema,pocetak,kraj}],
  });
  const a = redak(0,"a"), b = redak(1,"b");
  for (const sljedeci of [
    [redak(0,"b"),redak(1,"a")],
    [redak(0,"a",2),b],
    [a,redak(1,"b",1,4)],
    [a,redak(1,"b",1,2**40+3)],
  ]) {
    let prolaz = 0;
    assert.throws(()=>izgradiDijeljeni("A",()=>++prolaz === 1 ? [a,b] : sljedeci),/promijenio/);
  }
  // Promjena nakon više punih blokova, bez promjene broja lema.
  const prvi = Array.from({length:512},(_,i)=>redak(i,"a",1,2**40));
  const drugi = prvi.slice();
  drugi[511] = redak(511,"a",1,2**40+1);
  let prolaz = 0;
  assert.throws(()=>izgradiDijeljeni("A",()=>++prolaz === 1 ? prvi : drugi),/promijenio/);
});
