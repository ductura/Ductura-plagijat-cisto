import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { getResolvedPDFJS } from "unpdf";
import { Citac } from "../src/agent/citac.ts";
import { podaciIzvjestaja } from "../src/agent/izvjestaj.ts";
import { kopijaStranice, spremiKopije } from "../src/agent/kopije.ts";

const pdf = readFileSync(new URL("../demo/izvori/promet-1.pdf", import.meta.url));
const mapa = () => { const m = mkdtempSync(join(tmpdir(), "kopije-")); return { m, cisti: () => rmSync(m, { recursive: true, force: true }) }; };

test("PDF s weba: poveznica na stranicu i kopija u kojoj zamijenjena rijec nije oznacena", async () => {
  // Stranica casopisa ima sazetak, a puni tekst je u PDF-u: polozaji se racunaju od pocetka PDF-a.
  const c = new Citac(() => ({ dohvati: async (u) => u.endsWith("/pdf") ? pdf : Buffer.from('<title>Članak</title><meta name="citation_pdf_url" content="/clanak/pdf"><p>Sažetak stranice.</p>') }));
  const url = "https://a.example/clanak", tekst = await c.tekst(url), od = tekst.indexOf("Građani srednje"), odlomak = tekst.slice(od, tekst.indexOf("vozni red.", od) + 10);
  assert.match(odlomak, /autobus/);
  const izvori = [{ url, tekst, naslov: c.naslovi.get(url), pdf: c.pdf.get(url) }], x = podaciIzvjestaja(odlomak.replace("autobus", "tramvaj"), izvori, "26. 12. 2026.");
  const { m, cisti } = mapa();
  try {
    await spremiKopije(join(m, "izvjestaj.html"), izvori, x, "26. 12. 2026.");
    const [p] = x.izvjestaj.podudaranja;
    assert.equal(p.stranicaIzvora, 2);
    assert.match(p.adresaMjesta, /^https:\/\/a\.example\/clanak\/pdf#page=2&search=Gra/);
    assert.equal(p.kopija, "izvjestaj-izvori/0.pdf#page=2");
    const { getDocument } = await getResolvedPDFJS(), zadatak = getDocument({ data: Uint8Array.from(readFileSync(join(m, "izvjestaj-izvori/0.pdf"))), verbosity: 0 }), s = await (await zadatak.promise).getPage(2);
    const oznake = (await s.getAnnotations()).filter((a) => a.subtype === "Highlight").map((a) => a.rect as number[]), { items } = await s.getTextContent();
    // Sredina svake rijeci retka: "autobus" je izvan oznaka, "Građani" i "koriste" su u njima.
    const pokriveno = (w: string) => {
      const i = items.find((y) => "str" in y && y.str.includes(w)) as { str: string; width: number; transform: number[] }, sr = i.transform[4] + i.width * (i.str.indexOf(w) + w.length / 2) / i.str.length;
      return oznake.some(([x1, y1, x2, y2]) => x1 < sr && sr < x2 && y1 < i.transform[5] && i.transform[5] < y2);
    };
    assert.deepEqual(["Građani", "koriste", "autobus"].map(pokriveno), [true, true, false]);
    await zadatak.destroy();
    c.pusti(url);
    assert.equal(c.pdf.size, 0);
  } finally { cisti(); }
});

test("web-stranica: kopija cuva procitani tekst, a oznacene su samo jednake rijeci", async () => {
  const I = "Građani srednje velikih gradova sve rjeđe koriste autobus za svakodnevne odlaske na posao.", tekst = `Prije <script>x</script> & ${I} Poslije.`;
  const izvori = [{ url: 'https://a.example/x?a=1&b="', tekst }], x = podaciIzvjestaja(I.replace("autobus", "tramvaj"), izvori, "26. 12. 2026.");
  const { m, cisti } = mapa();
  try {
    await spremiKopije(join(m, "rad.html"), izvori, x, "26. 12. 2026.");
    assert.equal(x.izvjestaj.podudaranja[0].kopija, "rad-izvori/0.html#n0");
    const html = readFileSync(join(m, "rad-izvori/0.html"), "utf8");
    assert.deepEqual([...html.matchAll(/<mark>(.*?)<\/mark>/g)].map((y) => y[1]), ["Građani srednje velikih gradova sve rjeđe koriste", "svakodnevne odlaske na posao"]);
    // Iste rijeci kao u radu; veznik uz zamijenjenu rijec motor ne broji ni ondje.
    assert.deepEqual(x.izvjestaj.podudaranja[0].jednako.map(([a, b]) => x.tekst.slice(a, b)), [...html.matchAll(/<mark>(.*?)<\/mark>/g)].map((y) => y[1]));
    assert.match(html, /<a id="n0"><\/a><mark>Građani/);
    assert.doesNotMatch(html, /<script/);
    // Nova provjera bez nalaza ne ostavlja stare kopije.
    await spremiKopije(join(m, "rad.html"), izvori, podaciIzvjestaja("Nešto deseto.", izvori, ""), "");
    assert.deepEqual(readdirSync(m), []);
  } finally { cisti(); }
});

test("dva nalaza koji pocinju na istom mjestu imaju svoja sidra", () => {
  assert.match(kopijaStranice({ url: "https://a.example/", tekst: "ab cd" }, [{ n: 0, rasponi: [[0, 2]] }, { n: 3, rasponi: [[0, 5]] }], "x"), /<article><a id="n0"><\/a><a id="n3"><\/a><mark>ab<\/mark><mark> cd<\/mark><\/article>/);
});
