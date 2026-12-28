import test from "node:test";
import assert from "node:assert/strict";
import { nacrt, provjeriIshod, statistika, izmjeriHttp } from "../bench/http-postgres.ts";

test("HTTP: percentili uzimaju najbliži gornji rang, propusnost cijeli val", () => {
  const ms = Array.from({length:100}, (_,i)=>100-i);
  assert.deepEqual(statistika(ms,2000), {uzoraka:100,p50Ms:50,p95Ms:95,p99Ms:99,uSekundi:50});
  assert.equal(ms[0],100);
  assert.throws(()=>statistika([],20));
  assert.throws(()=>statistika([NaN],20));
});

test("HTTP: neispravan broj korisnika i krugova zaustavlja se prije pokretanja baze", async () => {
  for (const [n,k] of [[1,1],[51,1],[2,11],[2,0],[2.5,1]]) await assert.rejects(izmjeriHttp(n,k),/Raspon/);
});

test("HTTP: ispravna nula ne može zamijeniti pogrešan dokument, nalaz ili nepotpunu obradu", () => {
  const rad=nacrt(1);
  const x={id:"p",stanje:"gotovo",tekst:rad.tekst,prijePredaje:true,izvori:[],
    izvjestaj:{stanje:"provjeren",postotak:0,brojeneRijeci:600,podudarneRijeci:0,podudaranja:[]}};
  provjeriIshod(x,"p",rad);
  assert.throws(()=>provjeriIshod({...x,tekst:nacrt(3).tekst},"p",rad));
  assert.throws(()=>provjeriIshod({...x,izvjestaj:{...x.izvjestaj,stanje:"nije-provjeren"}},"p",rad));
  assert.throws(()=>provjeriIshod(x,"drugi",rad));
  assert.throws(()=>provjeriIshod(x,"p",{...rad,pozitivan:true}));
  assert.equal(new Set(Array.from({length:150},(_,i)=>nacrt(i).tekst)).size,150);
});
