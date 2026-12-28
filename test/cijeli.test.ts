import { test } from "node:test";
import assert from "node:assert/strict";
import { izmjeriCijele } from "../bench/cijeli.ts";
test("odvojeni radovi i točni blokovi, bez tihog smanjivanja uzorka",()=>{
  const rad = (x:string)=>Array.from({length:1100},(_,i)=>x+String.fromCharCode(97+Math.floor(i/96))).join(" ");
  const a=rad("jedan"), b=rad("dva");
  assert.throws(()=>izmjeriCijele([a,b]));
  assert.throws(()=>izmjeriCijele([a,a.toUpperCase()],2));
  assert.throws(()=>izmjeriCijele([a,"sažetak"],2));
  const m=izmjeriCijele([a,b],2);
  assert.deepEqual([m.upita,m.tocanRad,m.tocanBlok,m.svaTri],[6,6,6,2]);
});
