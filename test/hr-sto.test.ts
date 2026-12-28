import test from "node:test";
import assert from "node:assert/strict";
import { HrLeme } from "../src/hr-leme.ts";
import { podijeliSabor, obradiSabor } from "../bench/hr-sabor.ts";
import { pretrazi, provjeriSkup, spoji } from "../bench/hr-sto.ts";

const radovi = Array.from({length:5},(_,i)=>({izvor:String(i),
  blokovi:Array.from({length:6},(_,j)=>("riječ"+String.fromCharCode(97+i,97+j)+" ").repeat(96))}));
const model = new HrLeme([{oblik:"radovi",lema:"rad"}]);
test("samo zasebni radovi s dovoljno teksta ulaze u mjerenje",()=>{
  assert.throws(()=>provjeriSkup(radovi),/Premalo/);
  assert.throws(()=>provjeriSkup([...radovi,{...radovi[0],izvor:"drugi"}],5),/Ponovljen/);
  assert.throws(()=>provjeriSkup([{izvor:"jedan",blokovi:["sažetak"]}],1),/blokova/);
  assert.throws(()=>podijeliSabor("kratko"),/Nepotpun/);
  assert.throws(()=>obradiSabor(new Uint8Array()),/verzija/);
});
test("kontrola uklanja sva tri upita i cijeli rad iz indeksa",()=>{
  const r = pretrazi(radovi,model,5);
  assert.equal(r.leme.tocanBlok,15);
  assert.equal(r.leme.svaTriTocna,5);
  assert.equal(r.leme.kontrole,15);
  assert.equal(r.leme.kontroleSPogotkom,0);
  assert.deepEqual(r.oblici,r.leme);
  const isti = radovi.map(r=>({...r,blokovi:r.blokovi.map((x,i)=>i===3 ? "zajedno ".repeat(96) : x)}));
  const x = pretrazi(isti,model,5);
  assert.equal(x.oblici.viseRadova,5);
  assert.equal(x.oblici.kontroleSPogotkom,5);
});
test("promjena licence, datoteke ili popisa zaustavlja usporedbu s referentnim skupom",()=>{
  assert.throws(()=>spoji([], {odlomci:[], metapodaci:[], odbijeni:0}), /Promjena/);
  assert.throws(()=>spoji([], {odlomci:[[]], metapodaci:[], odbijeni:0}), /Nesklad/);
});
