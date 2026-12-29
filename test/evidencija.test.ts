import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { evidencija } from "../src/evidencija.ts";

const a={izvor:"https://primjer.test/1",verzija:"a".repeat(64),otisak:"b".repeat(64),
  prava:["https://creativecommons.org/licenses/by/4.0/"],jezik:"hr",stranica:12,
  cjelovit:true,provjerenIzvor:true,provjerenJezik:true};
const b={...a,izvor:"https://primjer.test/2"};

test("isti sadržaj broji se jednom, opoziv ostaje i nakon novog pokretanja",()=>{
  const db=new DatabaseSync(":memory:");
  const e=evidencija(db);
  e.upisi([a,a,b]);
  assert.deepEqual({...e.stanje()},{zapisa:0,izdanja:2,jedinstvenih:1,hrvatskih:1,preostaloHr:99999,preostaloUkupno:999999});
  assert.throws(()=>e.upisi([{...a,verzija:"c".repeat(64)}]));
  e.opozovi(a.izvor);
  assert.throws(()=>evidencija(db).upisi([a]));
  assert.equal(e.stanje().hrvatskih,1);
  e.opozovi(b.izvor);
  assert.equal(e.stanje().hrvatskih,0);
  db.close();
});
test("nepotvrđena prava, jezik ili cjelovitost zaustavljaju cijeli paket",()=>{
  const db=new DatabaseSync(":memory:"),e=evidencija(db);
  for(const izmjena of [{cjelovit:false},{provjerenIzvor:false},{provjerenJezik:false},{stranica:0},
    {prava:[]},{prava:["https://creativecommons.org/licenses/by-nc/4.0/"]},
    {prava:[...a.prava,"restrictedAccess"]},{prava:["https://xcreativecommons.org/licenses/by/4.0/"]}]) {
    assert.throws(()=>e.upisi([a,{...b,...izmjena}]));
    assert.equal(e.stanje().izdanja,0);
  }
  assert.throws(()=>e.veritas(new Uint8Array(),{}));
  db.close();
});
test("neslaganje jezika istog otiska čeka pregled",()=>{
  const db=new DatabaseSync(":memory:"),e=evidencija(db);
  e.upisi([a,{...b,jezik:"en"}]);
  assert.equal(e.stanje().jedinstvenih,0);
  db.close();
});
test("nema prijave ni parametara u adresi, opoziv prepoznaje isti kanonski URL",()=>{
  const db=new DatabaseSync(":memory:"),e=evidencija(db);
  for (const izvor of ["https://ime@primjer.test/1","https://primjer.test/1?token=x","https://primjer.test/1#tajna"])
    assert.throws(()=>e.upisi([{...a,izvor}]));
  e.upisi([a]);
  e.opozovi("https://PRIMJER.test:443/1");
  assert.equal(e.stanje().izdanja,0);
  assert.throws(()=>e.upisi([a]));
  db.close();
});
