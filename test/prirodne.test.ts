import { test } from "node:test";
import assert from "node:assert/strict";
import { odrediPrag, odaberi, sazmi, provjeriDatoteku, jaccard } from "../bench/prirodne.ts";

function par(label:string, goeswith:number) {
  return {label,goeswith,txt1:"Ovo je prva rečenica izmišljena za automatski test " + goeswith,
    txt2:"Još jedan ogledni zapis služi isključivo za lokalni test " + goeswith};
}

test("Turku pilot bira različite grupe bez ponavljanja, dodatnih oznaka i kratkih parova", () => {
  const x = [par("2",1),par("4",1),par("4",2),par("4i",3),par("3",4),par("4>",5),
    {...par("4",6),txt1:"Kratko."}, {...par("4",7),txt1:par("2",1).txt2}, {...par("4",8),goeswith:null}];
  const r = odaberi(x,1);
  assert.deepEqual(r,[x[0],x[2]]);
  assert.deepEqual(odaberi(x,1),r);
  assert.throws(() => odaberi(x,2),/Premalo/);
  assert.throws(() => odaberi(x.filter(t => t.goeswith !== 2),1),/Premalo/);
});

test("izvještaj prikazuje samo zbrojeve, ručni pregled ne tretira kao negativan ishod", () => {
  const x = [par("2",1), par("4",2), par("2",3)];
  assert.deepEqual(sazmi(x,["pregled","da","ne"]),{
    parafraze:{da:1,ne:0,pregled:0},srodni:{da:0,ne:1,pregled:1},
  });
  assert.throws(() => sazmi(x,[]),/Nedostaju/);
  assert.throws(() => sazmi([par("3",1)],["ne"]),/Oznaka/);
  assert.throws(() => provjeriDatoteku(Buffer.from("krivi skup")),/izdanju/);
});

test("Jaccard računa presjek i uniju različitih riječi bez gubitka dijakritika", () => {
  assert.equal(jaccard("Käsi, käsi. Talo","KÄSI, sana".normalize("NFD")),1/3);
  assert.equal(jaccard("Käsi","kasi"),0);
});

test("druga serija isključuje grupe i rečenice s obje strane prvih parova", () => {
  const x = [par("2",1),par("4",2)];
  const y = [...x,par("2",3),par("4",4),{...par("2",5),txt1:"  "+x[1].txt2.toUpperCase()+"  "},
    {...par("4",6),txt2:x[0].txt1}];
  assert.deepEqual(odaberi(y,1,x,3),[y[2],y[3]]);
  assert.throws(() => odaberi(y.filter(p => p.goeswith !== 4),1,x,3),/Premalo/);
});

test("prag maksimizira broj pogodaka uz najviše dvije pogreške i ne razdvaja izjednačene rezultate", () => {
  const parovi = ["4","4","4","2","2","2","2"].map((x,i) => par(x,i));
  const ocjene = [.93,.88,.65,.89,.82,.70,.70];
  const t = odrediPrag(parovi,ocjene);
  assert.ok(t > .82 && t <= .88);
  assert.ok(odrediPrag(parovi,ocjene,0) > .89);
  assert.ok(odrediPrag(parovi,ocjene.map(() => .91)) > .91);
  assert.throws(() => odrediPrag(parovi,[]),/ocjene/);
  assert.throws(() => odrediPrag(parovi,ocjene.map(() => NaN)),/ocjene/);
});

import { auc, nauci, svojstva } from "../bench/rangiranje-prirodnih.ts";
test("rangiranje obrađuje izjednačenja bez prednosti redoslijeda", () => {
  const x = ["2","4","2","4"].map(par);
  assert.equal(auc(x,[0,1,0,1]),1);
  assert.equal(auc(x,[1,0,1,0]),0);
  assert.equal(auc(x,[1,1,1,1]),0.5);
  assert.equal(auc(x,[0,1,1,2]),0.875);
  assert.throws(() => auc(x,[0,1,2]));
  assert.throws(() => nauci(x,[0,NaN,1,1]));
  assert.throws(() => nauci([x[0]],[1]));
});

test("svojstva su simetrična i razlikuju brojke od negacije", () => {
  const a = {txt1:"Juna ei ollut 5,2 minuuttia myöhässä.",txt2:"Juna oli 5.2 minuuttia myöhässä."};
  const b = {txt1:a.txt2, txt2:a.txt1};
  assert.deepEqual(svojstva(a,.9),svojstva(b,.9));
  assert.deepEqual(svojstva(a,.9).slice(-2),[0,1]);
  assert.deepEqual(svojstva({...a,txt2:a.txt1.replace("5,2","7")},.9).slice(-2),[1,0]);
});

test("zamrznuti model ne koristi oznake druge serije ni kasnije promjene podataka za učenje", () => {
  const x = ["2","4","2","4"].map(par), s=[.4,.8,.5,.9];
  const ocijeni = nauci(x,s);
  const p = par("4",42);
  const prije = ocijeni(p,.85);
  assert.ok(prije > ocijeni(p,.45));
  assert.equal(nauci(x,s)(p,.85),prije);
  p.label = "2";
  x.reverse();
  s.fill(0);
  assert.equal(ocijeni(p,.85),prije);
});
