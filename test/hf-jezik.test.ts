import test from "node:test";
import assert from "node:assert/strict";
import { analizirajHf, analizirajFinePdfs } from "../src/hf-jezik.ts";

const hr = "U ovom radu istražujemo kako se jezik i stil mijenjaju tijekom nastave te koji su razlozi za to. ".repeat(20);
const en = "The research shows that the differences in the language and style of these books have been significant. ".repeat(20);

test("Hrvatski sažetak ne prikriva englesko tijelo i obratno",()=>{
  for (const [sazetak,tijelo,naslov,jezik] of [[hr,en,"Introduction","drugi"],[en,hr,"Uvod","vjerojatno-hr"]]) {
    const tekst = sazetak+"\n## 1. "+naslov+"\n"+tijelo+"\nLiteratura\n"+sazetak;
    const r = analizirajHf({tekst,jezik:"hrv_Latn"});
    assert.equal(r.jezikTijela,jezik);
    assert.equal(r.stanje,jezik==="drugi" ? "pregled":"bez-upozorenja");
    assert.equal(r.dopustenoIndeksiratiTekst,false);
    assert(!JSON.stringify(r).includes("nastave"));
    assert.equal(r.stranica,null);
  }
  assert.equal(analizirajHf({tekst:hr+en}).stanje,"pregled");
  assert.equal(analizirajHf({tekst:"naslov ".repeat(300)}).jezikTijela,"nejasan");
});

test("Ručna provjera kratkog, odrezanog ili oštećenog teksta i nepoznatih granica",()=>{
  assert(analizirajHf({tekst:"Sažetak"}).razlozi.includes("premalo-teksta"));
  assert(analizirajHf({tekst:hr+"[truncated]"}).razlozi.includes("skracen"));
  assert(analizirajHf({tekst:hr,ocekivanoZnakova:hr.length+2}).razlozi.includes("skracen"));
  assert(analizirajHf({tekst:hr,ocekivanoStranica:4}).razlozi.includes("nepotvrdjene-stranice"));
  const r = analizirajHf({tekst:hr+"\f\f"+"�".repeat(100)+"\f"+hr+"\f",ocekivanoStranica:6});
  assert.equal(r.stranica,4);
  assert.deepEqual(r.manjkaveStranice,[2,3]);
  assert(r.razlozi.includes("broj-stranica") && r.razlozi.includes("ostecen-tekst"));
  assert.throws(()=>analizirajHf({tekst:hr,ocekivanoStranica:-1}));
});

const prva = "📝".repeat(200)+hr;
const n = [...prva].length;
const redak = {text:prva+hr, page_ends:[n,n+hr.length], full_doc_lid:"hrv_Latn",is_truncated:false};

test("FinePDFs-Edu broji kodne točke, čuva prazne stranice i sve riječi",()=>{
  assert.equal(analizirajFinePdfs(redak).stanje,"bez-upozorenja");
  const x = analizirajFinePdfs({...redak,page_ends:[n,n,n+hr.length,n+hr.length]});
  assert.equal(x.stranica,4);
  assert.deepEqual(x.manjkaveStranice,[2,4]);
  assert.equal(x.rijeci,analizirajHf({tekst:hr+hr}).rijeci);
  const a = analizirajFinePdfs({...redak,text:"📝".repeat(200)+hr,page_ends:[200,200+hr.length]});
  assert.deepEqual(a.manjkaveStranice,[1]);
});

test("FinePDFs-Edu ne prihvaća proturječne ili nedostajuće metapodatke",()=>{
  for (const [polja,razlog] of [
    [{page_ends:[900,50]},"nepotvrdjene-stranice"],
    [{page_ends:null},"nepotvrdjene-stranice"],
    [{page_ends:[5,500]},"pomak-stranica"],
    [{full_doc_lid:"eng_Latn"},"oznaka-jezika"],
    [{full_doc_lid_score:0.64},"nesigurna-oznaka"],
    [{per_page_languages:["hrv_Latn","eng_Latn"]},"jezici-stranica"],
    [{is_truncated:true},"skracen"],
    [{is_truncated:null},"nepoznato-skracenje"],
  ] as const) {
    const r = analizirajFinePdfs({...redak,...polja});
    assert.equal(r.stanje,"pregled");
    assert(r.razlozi.includes(razlog));
  }
});
