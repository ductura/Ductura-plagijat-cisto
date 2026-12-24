import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getResolvedPDFJS } from "unpdf";
import { izvornikPdf, mjestaRaspona, oznaciUProcesu, procitajRad } from "../src/citanje/index.ts";

const pdf = readFileSync(new URL("../demo/izvori/promet-1.pdf", import.meta.url));

test("u izvorniku je oznacen samo zadani odlomak, na svojoj stranici, a tekst ostaje isti", async () => {
  const c = await procitajRad(pdf);
  assert.ok(c.ok);
  const t = c.rad.tekst, od = t.indexOf("Građani srednje"), do_ = t.indexOf("vozni red.", od) + 9;
  assert.deepEqual(izvornikPdf(c.rad, pdf)!.stranice, [0, t.indexOf("Rezultati")]);
  const mjesta = mjestaRaspona(c.rad, [od, do_]), novi = await oznaciUProcesu(pdf, mjesta);
  assert.ok(novi);
  assert.ok(pdf.equals(Buffer.from(novi).subarray(0, pdf.length)), "izvorni sadrzaj nije mijenjan");
  const { getDocument } = await getResolvedPDFJS();
  const zadatak = getDocument({ data: Uint8Array.from(novi), verbosity: 0 }), dok = await zadatak.promise;
  const oznake = await Promise.all([1, 2].map(async (n) => (await (await dok.getPage(n)).getAnnotations()).filter((a) => a.subtype === "Highlight")));
  assert.deepEqual(oznake.map((o) => o.length), [0, mjesta.length]);
  assert.ok(mjesta.length >= 2);
  mjesta.forEach(({ mjesto: m }, i) => { assert.ok(m.vrsta === "stranica"); assert.ok(Math.abs(oznake[1][i].rect[0] - m.x) < 1 && oznake[1][i].rect[1] < m.y && oznake[1][i].rect[3] > m.y); });
  await zadatak.destroy();
  const opet = await procitajRad(new Uint8Array(novi));
  assert.ok(opet.ok && opet.rad.tekst === t);
});

test("PDF sa skriptom cita se, ali se ne izdaje kao izvornik", async () => {
  const b = readFileSync(new URL("./primjeri/skripta.pdf", import.meta.url)), c = await procitajRad(b);
  assert.ok(c.ok && c.rad.tekst.includes("Građani srednje"));
  assert.equal(izvornikPdf(c.rad, b), undefined);
});

test("oznacavanje koje prijedje vrijeme ili memoriju prekida se", async () => {
  const g = { vrijemeMs: 20_000, hrpaMb: 1024, memorijaMb: 1536 };
  assert.equal(await oznaciUProcesu(pdf, [], { ...g, vrijemeMs: 20 }), null);
  assert.equal(await oznaciUProcesu(pdf, [], { ...g, memorijaMb: 20 }), null);
});

test("datoteka koja nije ispravan PDF ne daje oznaceni izvornik", async () => {
  assert.equal(await oznaciUProcesu(Buffer.from("%PDF-1.7 pokvareno"), []), null);
});
