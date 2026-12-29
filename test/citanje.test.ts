import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateRawSync, deflateSync } from "node:zlib";
import { mjestaRaspona, procitajRad, provjeriRad, type ProcitanRad } from "../src/citanje/index.ts";
import { izStarogZapisa, jeStariZapis } from "../src/citanje/rad.ts";
import { uProcesu } from "../src/citanje/proces.ts";
import { ZbirkaUMemoriji } from "../src/provjera.ts";
import { opisZapazanja } from "../src/tekst.ts";

const I = "Građani srednje velikih gradova sve rjeđe koriste autobus za svakodnevne odlaske na posao";
const J = "Vlaga i hrđa na površini uzrokuju poroznost zavara te bitno smanjuju njegovu ukupnu čvrstoću";
const zbirka = new ZbirkaUMemoriji([{ id: "I", vrsta: "izvor", tekst: I }, { id: "J", vrsta: "izvor", tekst: J }]);
const primjer = (f: string) => procitajRad(readFileSync(new URL(`./primjeri/${f}`, import.meta.url)));
async function rad(b: Promise<Awaited<ReturnType<typeof procitajRad>>>): Promise<ProcitanRad> {
  const c = await b;
  assert.ok(c.ok, c.ok ? "" : c.razlog);
  return c.rad;
}

/** Najmanji ZIP s jednim ili vise dijelova. */
function zip(dijelovi: Record<string, string>): Uint8Array {
  const lok: Buffer[] = [], sred: Buffer[] = [];
  let od = 0;
  for (const [ime, t] of Object.entries(dijelovi)) {
    const n = Buffer.from(ime), d = deflateRawSync(Buffer.from(t));
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50); l.writeUInt16LE(8, 8); l.writeUInt32LE(d.length, 18); l.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(od, 42);
    lok.push(l, n, d); sred.push(c, n); od += 30 + n.length + d.length;
  }
  const s = Buffer.concat(sred), k = Buffer.alloc(22);
  k.writeUInt32LE(0x06054b50); k.writeUInt16LE(sred.length / 2, 10); k.writeUInt32LE(s.length, 12); k.writeUInt32LE(od, 16);
  return Buffer.concat([...lok, s, k]);
}
const docx = (tijelo: string, ostalo = {}) => procitajRad(zip({ "word/document.xml": `<?xml version="1.0"?><w:document xmlns:w="w"><w:body>${tijelo}</w:body></w:document>`, ...ostalo }));
const p = (t: string, pPr = "") => `<w:p>${pPr && `<w:pPr>${pPr}</w:pPr>`}<w:r><w:t>${t}</w:t></w:r></w:p>`;

test("isti rad kao DOCX i PDF daje isti rezultat", async () => {
  const [a, b] = [await rad(primjer("rad.docx")), await rad(primjer("rad.pdf"))];
  const [ra, rb] = [provjeriRad(a, zbirka), provjeriRad(b, zbirka)];
  assert.deepEqual(ra.podudaranja.map((x) => [x.izvorId, x.kategorija, x.rijeci]),
    [["I", "correctly-cited", 13], ["J", "correctly-cited", 14], ["I", "uncited", 13]]);
  assert.deepEqual(rb.podudaranja.map((x) => [x.izvorId, x.kategorija, x.rijeci]), ra.podudaranja.map((x) => [x.izvorId, x.kategorija, x.rijeci]));
  assert.equal(ra.postotak, rb.postotak);
  for (const x of [ra, rb]) assert.deepEqual([x.izuzeto.literatura, x.izuzeto.biljeske], [13, 9]);
  assert.deepEqual([ra.stanje, rb.stanje], ["provjeren", "provjeren"]);
});

test("polozaj vodi u odlomak DOCX-a i na redak stranice PDF-a", async () => {
  const d = await rad(primjer("rad.docx")), f = await rad(primjer("rad.pdf"));
  const zadnje = provjeriRad(d, zbirka).podudaranja[2];
  assert.deepEqual(mjestaRaspona(d, [zadnje.pocetak, zadnje.kraj]).map((x) => x.mjesto), [{ vrsta: "odlomak", odlomak: 56 }]);
  const prvo = provjeriRad(f, zbirka).podudaranja[0];
  const m = mjestaRaspona(f, [prvo.pocetak, prvo.kraj]);
  assert.equal(m.length, 2, "odlomak prelazi u drugi redak");
  assert.equal(m.map((x) => f.tekst.slice(x.pocetak, x.kraj)).join(" "), I);
  for (const { mjesto } of m) {
    assert.ok(mjesto.vrsta === "stranica" && mjesto.stranica === 1);
    assert.ok(mjesto.x >= 70 && mjesto.x + mjesto.sirina <= 526, "unutar ruba stranice");
  }
  assert.ok(m[0].mjesto.vrsta === "stranica" && m[0].mjesto.x > 150, "pocinje iza uvodnih rijeci");
});

test("zaglavlje i broj stranice nisu dio teksta", async () => {
  const f = await rad(primjer("rad.pdf"));
  assert.doesNotMatch(f.tekst, /Izmišljeni rad o prometu/);
  assert.doesNotMatch(f.tekst, /^\d+$/m);
});

test("sken bez teksta nije provjeren, nikad 0 %", async () => {
  assert.deepEqual(await primjer("sken.pdf"), { ok: false, razlog: "bez-teksta" });
  const r = provjeriRad(await rad(primjer("djelomicno.pdf")), zbirka);
  assert.equal(r.stanje, "djelomicno-provjeren");
  assert.deepEqual(r.neprocitaneStranice, [4], "prazna stranica 5 nije neprocitana");
});

test("lozinka, stari Word, ostecena i nepoznata datoteka imaju svoj razlog", async () => {
  assert.deepEqual(await primjer("lozinka.pdf"), { ok: false, razlog: "zasticena-datoteka" });
  const r = async (b: Uint8Array) => { const c = await procitajRad(b); return c.ok ? "ok" : c.razlog; };
  const cijeli = readFileSync(new URL("./primjeri/rad.docx", import.meta.url));
  assert.equal(await r(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1])), "zasticena-datoteka");
  assert.equal(await r(cijeli.subarray(0, 4000)), "ostecena-datoteka");
  assert.equal(await r(zip({ "xl/workbook.xml": "<x/>" })), "nepoznat-format");
  assert.equal(await r(Buffer.from("%PDF-1.7\nništa")), "ostecena-datoteka");
  assert.equal(await r(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0])), "nepoznat-format");
  assert.equal(await r(Buffer.from("<!DOCTYPE html><p>stranica</p>")), "nepoznat-format");
  assert.equal(await r(new Uint8Array()), "bez-teksta");
  assert.equal(await r(zip({ "word/document.xml": "<!DOCTYPE a [<!ENTITY b 'c'>]><w:document/>" })), "ostecena-datoteka");
});

test("DOCX koji se raspakira preko granice odbija se", async () => {
  const c = await procitajRad(zip({ "word/document.xml": " ".repeat(81_000_000) }));
  assert.deepEqual(c, { ok: false, razlog: "prevelika-datoteka" });
});

test("DOCX: izbrisano, kod polja i sadrzaj ne ulaze, umetnuto ulazi", async () => {
  const r = await rad(docx(
    `<w:p><w:r><w:t>Ostaje </w:t></w:r><w:del><w:r><w:delText>izbrisano</w:delText><w:t>izbrisano</w:t></w:r></w:del><w:ins><w:r><w:t>umetnuto &amp; &#269;</w:t></w:r></w:ins><w:r><w:instrText>PAGEREF</w:instrText></w:r></w:p>`
    + p("Uvod 1", `<w:pStyle w:val="S1"/>`),
    { "word/styles.xml": `<w:styles><w:style w:styleId="S1"><w:name w:val="toc 1"/></w:style></w:styles>` }));
  assert.equal(r.tekst.trim(), "Ostaje umetnuto & č");
});

test("DOCX: tekst koji se ne vidi izostavlja se i biljezi", async () => {
  const run = (t: string, z: string) => `<w:r><w:rPr>${z}</w:rPr><w:t>${t}</w:t></w:r>`;
  const r = await rad(docx(`<w:p>${run("vidi se ", "")}${run("abc", "<w:vanish/>")}${run("de", `<w:color w:val="FFFFFF"/>`)}${run("f", `<w:sz w:val="2"/>`)}${run("na podlozi", `<w:color w:val="FFFFFF"/><w:shd w:fill="000000"/>`)}</w:p>`));
  assert.equal(r.tekst.trim(), "vidi se na podlozi");
  assert.deepEqual(r.zapazanja, [{ vrsta: "tekst-bez-prikaza", broj: 6, mjesta: [] }]);
  assert.doesNotMatch(opisZapazanja(r.zapazanja[0]), /skriven|sakriven|prikriven|sumnj|namjer/i);
});

test("nevidljivi navodnici i navod ne pretvaraju odlomak u citat", async () => {
  const bijelo = (t: string) => `<w:r><w:rPr><w:color w:val="FFFFFF"/></w:rPr><w:t>${t}</w:t></w:r>`;
  const r = await rad(docx(`<w:p>${bijelo("„")}<w:r><w:t>${I}</w:t></w:r>${bijelo("” (Horvat, 2020)")}</w:p>`));
  assert.equal(provjeriRad(r, zbirka).podudaranja[0].kategorija, "uncited");
});

test("uvlaka iz stila je blok-citat, a stavka popisa nije", async () => {
  const s = { "word/styles.xml": `<w:styles><w:style w:styleId="C"><w:basedOn w:val="B"/></w:style><w:style w:styleId="B"><w:pPr><w:ind w:left="720"/></w:pPr></w:style></w:styles>` };
  assert.equal((await rad(docx(p(J) + p(I, `<w:pStyle w:val="C"/>`), s))).blokCitati.length, 1);
  assert.equal((await rad(docx(p(J) + p(I, `<w:pStyle w:val="C"/><w:numPr/>`), s))).blokCitati.length, 0);
});

test("rad cijeli uvucen nije citat, a dublja uvlaka jest", async () => {
  const uv = (n: number) => `<w:ind w:left="${n}"/>`;
  const r = await rad(docx(p(`${I} (Horvat, 2020).`, uv(567)) + p(`${J} (Kovač, 2020).`, uv(567))));
  assert.equal(r.blokCitati.length, 0);
  assert.equal(provjeriRad(r, zbirka).podudarneRijeci, 27);
  assert.equal((await rad(docx(p(J + J, uv(567)) + p(I, uv(1134))))).blokCitati.length, 1);
});

test("DOCX: prikazuje se zamjena za nepoznato prosirenje, inace samo izbor", async () => {
  const izbor = (x: string) => `<w:p><mc:AlternateContent><mc:Choice Requires="${x}"><w:r><w:t>izbor</w:t></w:r></mc:Choice><mc:Fallback><w:r><w:t>zamjena</w:t></w:r></mc:Fallback></mc:AlternateContent></w:p>`;
  assert.equal((await rad(docx(izbor("wps")))).tekst.trim(), "izbor");
  assert.equal((await rad(docx(izbor("nepoznato")))).tekst.trim(), "zamjena");
});

test("biljeska s vlastitim tekstom ostaje u usporedbi iako ima godinu", async () => {
  const b = (t: string) => ({ "word/footnotes.xml": `<w:footnotes><w:footnote w:id="1">${p(t)}</w:footnote></w:footnotes>` });
  const c = async (t: string) => provjeriRad(await rad(docx(p("Kratak uvod u temu ovoga rada bez ičega preuzetog."), b(t))), zbirka);
  assert.equal((await c(`Promet je 2019. bio rjeđi. ${I}. ${J}.`)).podudarneRijeci, 27);
  assert.equal((await c("Horvat, A. (2020). Prometne navike. Zagreb: Naklada, str. 12.")).izuzeto.biljeske, 9);
});

test("rad u kojem je sve izuzeto nije provjeren, nikad 0 %", async () => {
  const r = provjeriRad(await rad(procitajRad(Buffer.from("Literatura\n\nHorvat, A. (2020). Prometne navike u gradovima. Zagreb: Naklada."))), zbirka);
  assert.deepEqual([r.stanje, r.postotak, r.izuzeto.literatura], ["nije-provjeren", null, r.rijeciRada]);
});

test("mala datoteka ne zauzima proces: duga oznaka, dug razmak, raspakiran PDF", async () => {
  const od = performance.now();
  let otkucaja = 0;
  const sat = setInterval(() => otkucaja++, 20);
  await docx(`<w:p ${"a".repeat(1_000_000)}>${"<w:r><w:t>x</w:t></w:r>"}</w:p>`);
  await docx(p("x" + " ".repeat(1_000_000) + "x"));
  assert.ok(performance.now() - od < 5000, `${Math.round(performance.now() - od)} ms`);
  const s = deflateSync(Buffer.alloc(31_000_000, "0 0 m "));
  const pdf = Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj<</Length ${s.length}/Filter/FlateDecode>>stream\n`), s, Buffer.from("\nendstream endobj")]);
  assert.deepEqual(await procitajRad(pdf), { ok: false, razlog: "preslozena-datoteka" });
  clearInterval(sat);
  assert.ok(otkucaja > 10, "servis za to vrijeme radi");
});

test("citanje koje prijedje vrijeme ili memoriju prekida se", async () => {
  const b = readFileSync(new URL("./primjeri/rad.pdf", import.meta.url)), g = { vrijemeMs: 60_000, hrpaMb: 1024, memorijaMb: 1536 };
  const pao = { ok: false, razlog: "preslozena-datoteka" };
  assert.deepEqual(await uProcesu("pdf", b, { ...g, vrijemeMs: 20 }), pao);
  assert.deepEqual(await uProcesu("pdf", b, { ...g, memorijaMb: 20 }), pao);
  assert.deepEqual(await uProcesu("docx", zip({ "word/document.xml": `<w:p>${"<w:r><w:t>abc </w:t></w:r>".repeat(1_500_000)}</w:p>` }), { ...g, hrpaMb: 16 }), pao);
  assert.equal((await uProcesu("pdf", b, g)).ok, true);
});

test("obican tekst: UTF-8 i stariji hrvatski Windows", async () => {
  assert.equal((await rad(procitajRad(Buffer.from("Čvrstoća šuma")))).tekst, "Čvrstoća šuma");
  assert.equal((await rad(procitajRad(Uint8Array.from([0xc8, 0x76, 0x72, 0x73, 0x74, 0x6f, 0xe6, 0x61])))).tekst, "Čvrstoća");
});

test("stariji zapis hrvatskih slova cita se ispravno, a obicne zagrade ostaju", () => {
  const t = "Op}a i anorganska kemija, Kraj~inovi}, u~enje i ve`ba, me|u [kolama, {to je mogu}e [3].";
  assert.ok(jeStariZapis(t));
  assert.equal(izStarogZapisa(t), "Opća i anorganska kemija, Krajčinović, učenje i vežba, među Školama, što je moguće [3].");
  assert.equal(jeStariZapis("const a = {b}; [3] običan tekst x~y"), false);
});

/** Najmanji PDF: za svaku stranicu retci [y, tekst] redom kojim su zapisani. */
function pdf(stranice: [number, string][][]): Uint8Array {
  const o = ["<</Type/Catalog/Pages 2 0 R>>", `<</Type/Pages/Count ${stranice.length}/Kids[${stranice.map((_, i) => `${4 + 2 * i} 0 R`).join(" ")}]>>`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  stranice.forEach((s, i) => {
    const t = s.map(([y, x]) => `BT /F 11 Tf 70 ${y} Td (${x}) Tj ET`).join("\n");
    o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${5 + 2 * i} 0 R/Resources<</Font<</F 3 0 R>>>>>>`, `<</Length ${t.length}>>stream\n${t}\nendstream`);
  });
  let t = "%PDF-1.4\n";
  const mjesta = o.map((x, i) => { const m = t.length; t += `${i + 1} 0 obj${x}endobj\n`; return m; });
  const xref = t.length;
  t += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${mjesta.map((m) => `${String(m).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(t, "latin1");
}

test("zaglavlje se prepoznaje po polozaju, i kad je u datoteci zapisano usred teksta", async () => {
  const stranica = (n: number): [number, string][] => [
    [700, `Prvi redak stranice ${"abcdef"[n]} s obicnim tekstom rada`], [790, `Casopis za promet, svezak ${n + 4}`],
    [686, `drugi redak stranice ${"abcdef"[n]} nastavlja istu recenicu.`], [40, n % 2 ? "I. Horvat, Prijevoz" : "Prijevoz u gradovima"],
  ];
  const f = await rad(procitajRad(pdf([0, 1, 2, 3, 4, 5].map(stranica))));
  assert.doesNotMatch(f.tekst, /Casopis|Horvat|gradovima/);
  assert.equal(f.tekst.match(/tekstom rada\ndrugi redak/g)?.length, 6);
  // Redak koji se ne ponavlja ostaje, i kad stoji na mjestu zaglavlja.
  const g = await rad(procitajRad(pdf([...[0, 1, 2, 3].map(stranica), [[790, "Zakljucak na vrhu stranice"], [700, "Posljednji odlomak rada s dovoljno teksta."]]])));
  assert.match(g.tekst, /Zakljucak na vrhu/);
});

test("DOCX zip bomba kroz vise dijelova odbija se na ukupnoj granici", async () => {
  // Svaki dio je ispod granice od 80 MB, zajedno su preko ukupnih 120 MB.
  const c = await procitajRad(zip({
    "word/document.xml": " ".repeat(61_000_000),
    "word/styles.xml": " ".repeat(61_000_000),
  }));
  assert.deepEqual(c, { ok: false, razlog: "prevelika-datoteka" });
});

test("DOCX s previse dijelova u ZIP-u odbija se", async () => {
  const dijelovi: Record<string, string> = { "word/document.xml": "<w:document/>" };
  for (let i = 0; i < 4096; i++) dijelovi[`word/dio-${i}.xml`] = "<x/>";
  assert.deepEqual(await procitajRad(zip(dijelovi)), { ok: false, razlog: "preslozena-datoteka" });
});

test("PDF s previse tokova i PDF s previse stranica odbijaju se", async () => {
  const tokovi = Buffer.from("%PDF-1.4\n" + "stream\nx\nendstream\n".repeat(50_001));
  assert.deepEqual(await procitajRad(tokovi), { ok: false, razlog: "preslozena-datoteka" });
  const stranice = pdf(Array.from({ length: 1501 }, () => [[700, "Tekst stranice rada ovdje."]] as [number, string][]));
  assert.deepEqual(await procitajRad(stranice), { ok: false, razlog: "prevelika-datoteka" });
});

test("red cekanja za citanje nije beskonacan", async () => {
  const b = zip({ "word/document.xml": `<?xml version="1.0"?><w:document xmlns:w="w"><w:body>${p("Ovo je odlomak rada s dovoljno rijeci za citanje.")}</w:body></w:document>` });
  // Dva citaju, 32 cekaju, ostatak se odbija odmah.
  const ishodi = await Promise.all(Array.from({ length: 40 }, () => procitajRad(b)));
  const odbijeni = ishodi.filter((c) => !c.ok && c.razlog === "preslozena-datoteka").length;
  assert.ok(odbijeni >= 1, `odbijeno ${odbijeni}`);
  assert.ok(ishodi.some((c) => c.ok), "vecina i dalje prolazi");
});
