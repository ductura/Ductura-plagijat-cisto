import assert from "node:assert/strict";
import { test } from "node:test";
import { adresaTeksta, izDabra, RedOtvorenih, sazetak, skupiOtvorene, type Djelo } from "../src/agent/otvoreni.ts";
import { HostOdbio, OdgovorGreska } from "../src/uvoz/mreza.ts";

const RIJECI = "ovo je izmisljeni sazetak o mlinu na rijeci koji je prestao raditi a potom ga nitko nije obnovio jer za to nije bilo novca ni volje pa danas ondje stoji samo kamen i drvo".split(" ");
const OBRNUTO = Object.fromEntries([...Map.groupBy(RIJECI.map((r, i) => [r, i] as const), ([r]) => r)].map(([r, m]) => [r, m.map(([, i]) => i)]));
const djelo = (n: number, mjesta: Djelo["locations"], jos: Partial<Djelo> = {}): Djelo => ({ id: `https://openalex.org/W${n}`, doi: `https://doi.org/10.1234/${n}`, title: `Mlin ${n}`, publication_year: 2020, authorships: [{ author: { display_name: "Iva Horvat" } }], abstract_inverted_index: OBRNUTO, locations: mjesta, ...jos });
const pdf = (pdf_url: string, license: string | null = null) => ({ is_oa: true, pdf_url, landing_page_url: null, license });
const XML = `<article><front><p>Zaglavlje</p></front><body><p>${"Puni tekst rada o mlinu. ".repeat(12)}</p><ref-list><ref>Popis literature</ref></ref-list></body></article>`;

function okolina(stranice: Djelo[][], odgovori: Record<string, string | Error> = {}) {
  const trazeno: string[] = [], spremljeno: Record<string, [string, string?]> = {}, uPopisu: string[] = [];
  return { trazeno, spremljeno, uPopisu, red: new RedOtvorenih(), stani: () => false, sada: () => 1e12, cekaj: () => new Promise<void>((r) => setImmediate(r)),
    popis: { dodaj: (r: Iterable<{ url: string }>) => { for (const x of r) uPopisu.push(x.url); } },
    spremnik: { zapamti: (u: string, t: string, _n?: string, l?: string) => { spremljeno[u] = [t, l]; } },
    mreza: () => ({ dohvati: async (u: string) => {
      trazeno.push(u);
      if (u.startsWith("https://api.openalex.org/")) {
        const q = new URL(u).searchParams, c = q.get("cursor"), i = c === "*" ? 0 : Number(c ?? Number(q.get("page")) - 1);
        const s = q.get("filter")!.startsWith("language") ? stranice : [];
        return Buffer.from(JSON.stringify({ results: s[i] ?? [], meta: { next_cursor: s[i + 1] ? String(i + 1) : null } }));
      }
      if (u.includes("/rest/search?")) { const o = odgovori[`epmc ${new URL(u).searchParams.get("cursorMark")}`] ?? '{"resultList":{"result":[]}}'; if (o instanceof Error) throw o; return Buffer.from(o); }
      const o = odgovori[u];
      if (o === undefined) throw new Error(`neocekivano ${u}`);
      if (o instanceof Error) throw o;
      return Buffer.from(o);
    } }) };
}
const EPMC = (n: number) => `https://www.ebi.ac.uk/europepmc/webservices/rest/PMC${n}/fullTextXML`;

test("adrese: Dabar nikad, Europe PMC prije izdavaca, doi.org zadnji", () => {
  for (const u of ["https://repozitorij.ffzg.unizg.hr/islandora/object/a:1/datastream/PDF", "https://urn.nsk.hr/urn:nbn:hr:1:2", "https://zir.nsk.hr/islandora/object/a:1", "https://repository.ffri.uniri.hr/object/a:1/FILE0"]) assert.ok(izDabra(u), u);
  assert.ok(!izDabra("https://fulir.irb.hr/1/1/a.pdf"));
  assert.equal(adresaTeksta(djelo(1, [pdf("https://repozitorij.ffzg.unizg.hr/islandora/object/a:1/datastream/PDF")])), undefined);
  assert.deepEqual(adresaTeksta(djelo(1, [pdf("https://doi.org/10.1/a"), pdf("http://izdavac.example/a.pdf", "cc-by")])), { url: "https://izdavac.example/a.pdf", licenca: "CC BY" });
  assert.equal(adresaTeksta(djelo(1, [pdf("https://izdavac.example/a.pdf"), { is_oa: true, landing_page_url: "https://www.ncbi.nlm.nih.gov/pmc/articles/77" }]))?.url, EPMC(77));
  assert.equal(adresaTeksta(djelo(1, [{ is_oa: false, pdf_url: "https://izdavac.example/zatvoreno.pdf" }])), undefined);
  assert.equal(sazetak(OBRNUTO), RIJECI.join(" "));
});

test("rad s Hrcka se preskace, iz Dabra se uzima samo tekst otvoren drugdje, a ostali cijeli", async () => {
  const o = okolina([[djelo(1, [pdf("https://hrcak.srce.hr/file/1")]), djelo(2, [pdf("https://repozitorij.x.hr/islandora/object/a:1/datastream/PDF"), pdf("https://pmc.ncbi.nlm.nih.gov/articles/PMC2/pdf", "cc-by")])],
    [djelo(3, [pdf("https://pmc.ncbi.nlm.nih.gov/articles/PMC3/pdf")]), djelo(3, [])]], { [EPMC(2)]: XML, [EPMC(3)]: XML });
  await skupiOtvorene(o);
  assert.deepEqual(Object.keys(o.spremljeno).sort(), ["https://doi.org/10.1234/3", EPMC(2), EPMC(3)].sort());
  assert.match(o.spremljeno[EPMC(2)][0], /Puni tekst/);
  assert.doesNotMatch(o.spremljeno[EPMC(2)][0], /Zaglavlje|Popis literature/);
  assert.equal(o.spremljeno[EPMC(2)][1], "CC BY");
  assert.deepEqual(o.uPopisu, ["https://doi.org/10.1234/3"]);
  assert.deepEqual(o.red.brojke(), { radova: 3, tekstova: 2, ceka: 0, odbijeno: 0 });
  assert.ok(!o.trazeno.some((u) => /hrcak|repozitorij/.test(u)));
  const prije = o.trazeno.length;
  await skupiOtvorene(o);
  assert.equal(o.trazeno.length, prije, "gotov popis ne cita se ponovno isti mjesec");
});

test("izdavac koji odbije pita se jednom, a nestao rad ili stranica umjesto PDF-a ne zaustavlja ostale", async () => {
  const a = "https://odbija.example", b = "https://radi.example";
  const o = okolina([[djelo(1, [pdf(`${a}/1.pdf`)]), djelo(2, [pdf(`${a}/2.pdf`)]), djelo(3, [pdf(`${b}/1.pdf`)]), djelo(4, [pdf(`${b}/2.pdf`)])]],
    { [`${a}/1.pdf`]: new HostOdbio("odbija.example: 403", 403), [`${b}/1.pdf`]: new OdgovorGreska(404), [`${b}/2.pdf`]: "<html><p>Prihvatite kolacice</p></html>" });
  await skupiOtvorene(o); await skupiOtvorene(o);
  assert.deepEqual(o.trazeno.filter((u) => !/openalex|search/.test(u)).sort(), [`${a}/1.pdf`, `${b}/1.pdf`, `${b}/2.pdf`]);
  assert.deepEqual([o.red.brojke(), o.red.razlozi().map((x) => ({ ...x }))], [{ radova: 4, tekstova: 0, ceka: 0, odbijeno: 2 }, [{ host: "odbija.example", razlog: "odbija.example: 403" }]]);
});

test("prekinut popis nastavlja od iste stranice, a posluzitelj u kvaru proba se iduci put", async () => {
  const u = "https://kvar.example/1.pdf", o = okolina([[djelo(1, [])], [djelo(2, [pdf(u)])]], { [u]: new OdgovorGreska(502) });
  let n = 0;
  await skupiOtvorene({ ...o, stani: () => n > 0, popis: { dodaj: (r) => { n += [...r].length; } } });
  assert.equal(o.red.stanje("jezik").nastavak, "2");
  await skupiOtvorene(o);
  assert.equal(o.trazeno.filter((x) => /page=1$/.test(x) && x.includes("language")).length, 1);
  assert.deepEqual([o.trazeno.filter((x) => x === u).length, o.red.brojke().ceka], [3, 1]);
});

test("kad OpenAlex odbije, isti se popis nastavlja nakon pauze", async () => {
  const o = okolina([[djelo(1, [])]]), obicna = o.mreza();
  let n = 0;
  await skupiOtvorene({ ...o, mreza: () => ({ dohvati: async (u: string) => { if (n++ === 0) throw new HostOdbio("api.openalex.org: 429", 429); return obicna.dohvati(u); } }) });
  assert.equal(o.red.brojke().radova, 1);
});

test("izdavac cije datoteke stoje na hostu koji odbija napusta se nakon tri rada, a doi.org ne", async () => {
  const odb = new HostOdbio("datoteke.example"), radovi = [1, 2, 3, 4].flatMap((n) => [`https://izdavac.example/${n}.pdf`, `https://doi.org/10.1/${n}`]);
  const o = okolina([radovi.map((u, i) => djelo(i, [pdf(u)]))], Object.fromEntries(radovi.map((u) => [u, odb])));
  await skupiOtvorene(o);
  assert.deepEqual([o.trazeno.filter((u) => u.includes("izdavac")).length, o.trazeno.filter((u) => u.includes("doi.org/")).length], [3, 4]);
});

test("Europe PMC: sazetak svakog rada, tekst samo otvorenog, a isti rad iz OpenAlexa ne ulazi dvaput", async () => {
  const rad = (n: number, jos: object) => ({ id: String(n), source: "MED", doi: `10.1234/${n}`, title: `Mlin <i>${n}</i>.`, pubYear: "2021", abstractText: `<h4>Uvod</h4>${RIJECI.join(" ")}`, authorList: { author: [{ fullName: "Horvat I" }] }, ...jos });
  const o = okolina([[djelo(1, [pdf("https://izdavac.example/1.pdf")])]], {
    "epmc *": JSON.stringify({ nextCursorMark: "b", resultList: { result: [rad(1, { pmcid: "PMC1", isOpenAccess: "Y", inEPMC: "Y", license: "cc by" })] } }),
    "epmc b": JSON.stringify({ nextCursorMark: "b", resultList: { result: [rad(2, { pmcid: "PMC2", isOpenAccess: "N", inEPMC: "Y" })] } }), [EPMC(1)]: XML });
  await skupiOtvorene(o);
  assert.deepEqual(Object.keys(o.spremljeno).sort(), ["https://doi.org/10.1234/1", "https://doi.org/10.1234/2", EPMC(1)].sort());
  assert.match(o.spremljeno["https://doi.org/10.1234/2"][0], /^Mlin 2\nUvod ovo je/);
  assert.equal(o.spremljeno[EPMC(1)][1], "CC BY");
  assert.ok(!o.trazeno.some((u) => u.includes("izdavac")));
});

test("bez kljuca OpenAlex daje najvise 50 stranica, a s kljucem se cita cijeli popis", async () => {
  const stranice = Array.from({ length: 60 }, (_, i) => [djelo(i, [])]), bez = okolina(stranice), s = okolina(stranice);
  await skupiOtvorene(bez); await skupiOtvorene({ ...s, kljuc: "zamjenski" });
  assert.deepEqual([bez.red.brojke().radova, s.red.brojke().radova], [50, 60]);
  assert.ok(!bez.trazeno.some((u) => /api_key|cursor=/.test(u)));
});
