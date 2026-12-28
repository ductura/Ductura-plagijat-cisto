import test from "node:test";
import assert from "node:assert/strict";
import { blokovi, kandidatiOjs, jedinstveniOjs, ojs } from "../bench/hr-ojs.ts";

const clanak = `<record><metadata><dc:title>Obrada rječnika</dc:title>
<dc:identifier>https://studialexicographica.lzmk.hr/sl/article/view/12</dc:identifier>
<dc:language>hrv</dc:language><dc:type>info:eu-repo/semantics/article</dc:type>
<dc:relation>https://studialexicographica.lzmk.hr/sl/article/view/12/14</dc:relation>
<dc:description>${"Opis članka. ".repeat(18)}</dc:description>
<dc:rights>https://creativecommons.org/licenses/by/4.0/</dc:rights></metadata></record>`;

test("OJS traži hrvatski članak sa sažetkom i jasnim pravima", () => {
  const [a] = kandidatiOjs(clanak);
  assert.equal(a.licenca, "by/4.0");
  assert.equal(kandidatiOjs(clanak.replace("by/4.0", "by-sa/3.0"))[0].licenca, "by-sa/3.0");
  for (const [iz, u] of [["hrv","eng"],["by/4.0","by-nc/4.0"],["12/14","13/14"],["Obrada", "Uvodnik"],
    ["Obrada","Bibliografija"],["dc:description","x"],["<metadata>",'<metadata status="deleted">']])
    assert.equal(kandidatiOjs(clanak.replace(iz, u)).length, 0);
});

test("više datoteka istog zapisa ne povećava broj radova", () => {
  const a = kandidatiOjs(clanak + clanak.replace("12/14", "12/15"));
  assert.equal(jedinstveniOjs(a).length, 1);
  assert.equal(jedinstveniOjs([...a, { ...a[0], licenca:"by-sa/3.0" }]).length, 0);
});

test("izvorni tekst završava prije literature, sažeti izvještaj nema tekst", async () => {
  const tijelo = "u životu i radu se piše za djecu ".repeat(108);
  assert.equal(blokovi(tijelo + "\nLiteratura\n" + tijelo).length, 6);
  await assert.rejects(ojs(101), /Dopušteno/);
});
