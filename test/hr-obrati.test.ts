import { kandidatParafraze } from "../src/kandidati-parafraze.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { obrati } from "../src/hr-obrati.ts";

const parovi = [
  ["uloge","Mentor je pohvalio studenta.","Student je pohvalio mentora."],
  ["uloge","Studentica je prijavila nastavnika.","Nastavnik je prijavio studenticu."],
  ["uloge","Urednicu je odabrala autorica.","Urednica je odabrala autoricu."],
  ["uloge","Novinar je pozvan od strane trenera.","Novinar je pozvao trenera."],
  ["uloge","Istraživačica je podržana od strane liječnice.","Liječnica je podržana od strane istraživačice."],
  ["uvjet","Ako tlak raste, ventil radi.","Ako ventil radi, tlak raste."],
  ["uvjet","Ispit kasni ako zgrada nema struje.","Zgrada nema struje ako ispit kasni."],
  ["uvjet","Ako promet raste, onda nastaje gužva.","Ako nastaje gužva, promet raste."],
  ["uzrok","Cijene rastu jer ponuda pada.","Ponuda pada jer cijene rastu."],
  ["uzrok","Prodaja raste zato što troškovi padaju.","Troškovi padaju jer prodaja raste."],
  ["uzrok","Zbog toga što pada kiša, raste vodostaj.","Pada kiša zbog toga što raste vodostaj."],
] as const;

test("obrati uloga, uvjeta i uzroka idu na pregled u oba smjera uz obje izvorne rečenice", () => {
  for (const [tip,x,y] of parovi) for (const [a,b] of [[x,y],[y,x]]) {
    assert.deepEqual(obrati(a,b),{upit:a,izvor:b,pregled:tip,istiSmjer:false});
  }
});

test("pasiv, objekt na prvome mjestu i premetanje surečenica ne znače obrat", () => {
  for (const [x,y] of [
    ["Mentor je pohvalio studenta.","Student je pohvaljen od strane mentora."],
    ["Autorica je pozvala urednicu.","Urednica je pozvana od strane autorice."],
    ["Nastavnik je upozorio učenicu.","Učenica je upozorena od strane nastavnika."],
    ["Liječnica nije prijavila radnika.","Radnik nije prijavljen od strane liječnice."],
    ["Učenika je pohvalio trener.","Trener je pohvalio učenika."],
    ["Ako pada snijeg, utakmica kasni.","Utakmica kasni ako pada snijeg."],
    ["Zato što troškovi rastu, prihodi padaju.","Prihodi padaju jer troškovi rastu."],
  ]) {
    const r = obrati(x,y);
    assert.equal(r.pregled,null);
    assert.equal(r.istiSmjer,true);
  }
});

test("nepoznate, višestruke i izmijenjene veze ne proglašava istima ni obrnutima", () => {
  for (const [a,b] of [
    ["Mentor nije pohvalio studenta.","Student je pohvalio mentora."],
    ["Mentor je pozvao studenta.","Student je odbio mentora."],
    ["Dijete je pozvalo dijete.","Dijete je pozvalo dijete."],
    ["Ako tlak raste, ventil radi.","Tlak raste samo ako ventil radi."],
    ["Ako tlak raste, ventil radi.","Tlak raste jer ventil radi."],
    ["Ako tlak raste, ventil radi.","Tlak raste ako ventil radi jer senzor radi."],
    ["Ako tlak raste, ventil radi.","Ako ventil radi, tlak pada."],
  ]) assert.deepEqual(obrati(a,b),{upit:a,izvor:b,pregled:null,istiSmjer:false});
});

test("različita lica u aktivu, pasivu i obrnutom pasivu kroz tri glagola", () => {
  const osobe = [
    ["student","studenta","studenta","m"],
    ["recenzent","recenzenta","recenzenta","m"],
    ["mentorica","mentoricu","mentorice","ž"],
    ["novinarka","novinarku","novinarke","ž"],
  ];
  let broj = 0;
  for (const [a,,ag,ar] of osobe) for (const [b,bk,bg,br] of osobe) {
    if (a === b) continue;
    for (const [m,z,p] of [["pohvalio","pohvalila","pohvaljen"],["kritizirao","kritizirala","kritiziran"],["preporučio","preporučila","preporučen"]]) {
      const aktiv = a+" je "+(ar === "m" ? m : z)+" "+bk+".";
      const pasiv = b+" je "+p+(br === "m" ? "" : "a")+" od strane "+ag+".";
      const obrnuti = a+" je "+p+(ar === "m" ? "" : "a")+" od strane "+bg+".";
      assert.equal(obrati(aktiv,pasiv).istiSmjer,true);
      assert.equal(obrati(aktiv,pasiv).pregled,null);
      assert.equal(obrati(aktiv,obrnuti).pregled,"uloge");
      broj++;
    }
  }
  assert.equal(broj,36);
});

test("visoka semantička sličnost ne briše obrat odnosa, a nizak rezultat ne podiže se na pregled",()=>{
  for (const [tip,a,b] of parovi) {
    const razlog = {uloge:"pregled-uloga",uvjet:"pregled-uvjeta",uzrok:"pregled-uzroka"}[tip];
    assert.equal(kandidatParafraze(a,b,0.98,null,0.8), razlog);
    assert.equal(kandidatParafraze(a,b,0.1,null,0.8), "bez-kandidata");
  }
  assert.equal(kandidatParafraze("Mentor je pohvalio studenta.","Student je pohvaljen od strane mentora.",0.93,null,0.8),"kandidat");
});
