import { test } from "node:test";
import assert from "node:assert/strict";
import { prikazPregleda } from "../src/razlike-tvrdnji.ts";

test("čuva cijele rečenice i precizne UTF-16 raspone na obje strane", () => {
  for (const [razlog,x,y] of [
    ["brojeva","4,7","5,2"], ["brojeva","sedam","devet"], ["vremena","prije","tek nakon"],
    ["smjera","češće","rjeđe"], ["negacije","su","nisu"],
  ]) {
    const tekst = (s:string) => "📌 U obalnom gradu stanovnici su prijavili "+s+" promjena tijekom prošlog ljeta.";
    for (const [a,b] of [[x,y],[y,x]]) {
      const r = prikazPregleda(tekst(a),tekst(b),"pregled-"+razlog);
      assert.equal(r.nacin,"istaknuta-razlika");
      for (const [z,t] of [[r.upit,a],[r.izvor,b]] as const) {
        assert.equal(z.tekst,tekst(t));
        assert.equal(z.tekst.slice(z.pocetak,z.kraj),t);
      }
    }
  }
});

test("više promjena, različite jedinice, izostavljanje, kratak tekst ili nepoznat razlog zadržavaju usporedbu", () => {
  const x = "Dostava je trajala 12 dana tijekom hladne zime.";
  for (const [a,b,razlog] of [
    [x,x.replace("12 dana","15 sati"),"brojeva"],[x,x.replace("12",""),"brojeva"],
    [x,x.replace("12","13").replace("hladne","tople"),"brojeva"],
    ["12 dana","14 dana","brojeva"],[x,x,"brojeva"],[x,x.replace("12","15"),"uzroka"],
    [x,x.replace("12","15"),"drugo"],["","","brojeva"],
  ]) {
    const r = prikazPregleda(a,b,"pregled-"+razlog);
    assert.equal(r.nacin,"usporedba");
    assert.equal(r.upit.tekst.slice(r.upit.pocetak,r.upit.kraj),a);
    assert.equal(r.izvor.tekst.slice(r.izvor.pocetak,r.izvor.kraj),b);
  }
});
