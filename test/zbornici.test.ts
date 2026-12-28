import { test } from "node:test";
import assert from "node:assert/strict";
import { provjeriSadrzaj, zbornik } from "../bench/zbornici.ts";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";

const katalog = "https://omp.srce.hr/index.php/peradarski-dani/catalog/";
const html = '<meta name="DC.Rights" content="Copyright (c) 2026"/>' + '<meta name="DC.Rights" content="https://creativecommons.org/licenses/by/4.0"/>' +
  'Svi radovi objavljuju se pod licencom Creative Commons Attribution 4.0 International' +
  [
    [9662, "PREGLED UZGOJA HRVATSKIH IZVORNIH PASMINA", "Zlatko Janječić"],
    [9672, "PREDNOSTI I PROBLEMI DRŽANJA KOKOŠI NESILICA", "Mario Ostović"],
    [9675, "MIKROPLASTIKA KAO NOVI IZAZOV", "Zlata Kralik"],
  ].map(([id,naslov,autor]) =>
    `<li><div class="title">\n  ${naslov}</div><div class="authors">  ${autor}</div>
    <a href="${katalog}view/740/93/${id}">PDF</a></li>`).join("");

test("Sadržaj mora potvrditi licencu za sve radove, autora, naslov i datoteku u istoj stavci", () => {
  assert.deepEqual(provjeriSadrzaj(html).map(r => r.url),
    [9662,9672,9675].map(id => katalog + "download/740/93/" + id + "?inline=1"));
  for (const promjena of [html.replace("by/", "by-nc/"), html.replace("Svi", "Neki"),
    html + " https://creativecommons.org/licenses/by-nd/4.0/"])
    assert.throws(() => provjeriSadrzaj(promjena), /Licenca/);
  for (const promjena of [html.replace("9662", "9672"), html.replace("Mario", "Marijo"),
    html.replace("MIKROPLASTIKA", "Promjena"), html.replace("view/", "drugo/")])
    assert.throws(() => provjeriSadrzaj(promjena), /sadržaja/);
});

test("Promjena PDF-a zaustavlja dohvat prije čitanja i sljedećeg rada", async () => {
  const posjeti: string[] = [];
  const mreza = new PristojnaMreza({
    fetch: async url => {
      posjeti.push(url);
      return new Response(url.endsWith("robots.txt") ? "" : url.endsWith("book/740") ? html : "%PDF-izmjena");
    },
    sada: Date.now, cekaj: async () => {},
  });
  await assert.rejects(zbornik(mreza), /Promijenjena datoteka/);
  assert.deepEqual(posjeti, ["https://omp.srce.hr/robots.txt", katalog+"book/740", katalog+"download/740/93/9662?inline=1"]);
});
