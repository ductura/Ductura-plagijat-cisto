import test from "node:test";
import assert from "node:assert/strict";
import { lemeIzConllu } from "../src/leme-conllu.ts";
import { IndeksLema } from "../src/indeks-lema.ts";

const red = (id: string, oblik: string, lema: string, vrsta: string) =>
  [id, oblik, lema, vrsta, "_", "_", "_", "_", "_", "_"].join("\t");
test("CoNLL-U u indeksu čuva položaje UTF-16 i izvorni oblik nepoznate riječi", () => {
  const tekst = "📚 Studenti pišu.\nStudentima Ductura";
  const tokeni = lemeIzConllu(tekst, ["# sent_id = 1", red("1","📚","_","SYM"),
    red("2","Studenti","student","NOUN"), red("3","pišu","pisati","VERB"),
    red("4",".",".","PUNCT"), "", red("1","Studentima","student","NOUN"),
    red("2","Ductura","_","PROPN")].join("\r\n"));
  assert.deepEqual(tokeni.map(t => t.lema), ["student","pisati","student","Ductura"]);
  assert.equal(tokeni[3].zamjenskaLema, true);
  const i = new IndeksLema("A");
  i.dodaj({ustanova:"A", dokument:"d", odlomak:0, tokeni});
  assert.deepEqual(i.trazi("A", ["student"])[0].mjesta.map(m => tekst.slice(m.pocetak,m.kraj)), ["Studenti","Studentima"]);
});
test("nepotpun ili nepodržan izvoz ne proizvodi pogrešne položaje", () => {
  const r = red("1","rad","rad","NOUN");
  for (const [t,x] of [["rad rad",r],["moj rad",r],["rad",r.replace("1","1-2")],["rad","1\trad"]])
    assert.throws(() => lemeIzConllu(t,x));
});
