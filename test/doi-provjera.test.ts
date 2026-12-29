import test from "node:test";
import assert from "node:assert/strict";
import { provjeriDoi } from "../src/doi-provjera.ts";

const id = "10.1234/HR.2";
const a = { doi:"https://doi.org/10.1234/hr.2", title:"Šume u proljeće", publication_year:2024, type:"article",
  is_retracted:false, primary_location:{ version:"publishedVersion" } };
const c = { DOI:id, title:["Early spring", "ŠUME u\nproljeće"], published:{"date-parts":[[2024,3]]},
  type:"journal-article", relation:{} };

test("višejezični naslov i oblik DOI-ja ne daju prava na tekst", () => {
  const x = provjeriDoi(id, a, {message:{...c,license:[{URL:"https://creativecommons.org/licenses/by/4.0/"}]}});
  assert.deepEqual(x, {stanje:"podudarni-metapodaci", razlozi:[], dopustenoIndeksiratiTekst:false, potvrdenCijeliRad:false});
  assert.deepEqual(x, provjeriDoi(a.doi,a,c));
});

test("oba registra moraju potvrditi DOI, naslov, godinu i objavljenu verziju", () => {
  for (const [oa, cr, razlog] of [
    [{doi:"10.1234/hr.3"}, {}, "doi"], [{}, {DOI:id+"x"}, "doi"],
    [{title:"Sume u proljeće"}, {}, "naslov"], [{}, {title:[]}, "naslov"],
    [{publication_year:2023}, {}, "godina"], [{}, {published:{}}, "godina"],
    [{primary_location:{version:"acceptedVersion"}}, {}, "verzija"],
    [{}, {type:"posted-content"}, "verzija"], [{}, {relation:{"is-version-of":[{}]}}, "verzija"],
    [{is_retracted:true}, {}, "povlacenje-ili-izmjena"], [{is_retracted:null}, {}, "povlacenje-ili-izmjena"],
    [{}, {"update-to":[{type:"retraction"}]}, "povlacenje-ili-izmjena"],
    [{}, {"updated-by":[{type:"correction"}]}, "povlacenje-ili-izmjena"],
  ] as const) {
    const x = provjeriDoi(id,{...a,...oa},{...c,...cr});
    assert.equal(x.stanje, "za-pregled");
    assert.ok(x.razlozi.includes(razlog));
  }
});

test("nepoznati i oštećeni odgovori ostaju za pregled, bez povrata privatnih polja", () => {
  for (const [oa,cr] of [[null,null],[a,{message:"greška"}],[[],c],[a,{...c,published:{"date-parts":[["2024"]]}}]]) {
    const x = provjeriDoi(id,oa,cr);
    assert.equal(x.stanje,"za-pregled");
    assert.equal(x.dopustenoIndeksiratiTekst,false);
  }
  assert.equal(provjeriDoi("",a,c).stanje,"za-pregled");
});

test("proturječna neobvezna polja i neuspjeli Crossrefov odgovor zahtijevaju pregled", () => {
  const oa = { ...a, ids: { doi:id }, primary_location: { ...a.primary_location, is_published:true } };
  const cr = { status:"ok", message:{ ...c, is_retracted:false } };
  assert.equal(provjeriDoi(id, oa, cr).stanje, "podudarni-metapodaci");
  for (const [o, r, razlog] of [
    [{ ...oa, ids:{doi:"10.1234/drugi"} }, cr, "doi"],
    [{ ...oa, primary_location:{ ...a.primary_location, is_published:false } }, cr, "verzija"],
    [oa, { ...cr, status:"failed" }, "status-crossref"],
    [oa, { ...cr, message:{ ...c, is_retracted:"true" } }, "povlacenje-ili-izmjena"],
  ] as const) {
    const nalaz = provjeriDoi(id, o, r);
    assert.equal(nalaz.stanje, "za-pregled");
    assert.deepEqual(nalaz.razlozi, [razlog]);
  }
});
