import assert from "node:assert/strict";
import { test } from "node:test";
import { podaciIzvjestaja } from "../src/agent/izvjestaj.ts";
import { istrazi } from "../src/agent/istraga.ts";
import { dohvatiLiteraturu, jeTajRad, navedeniIzvori, poveznica, type OpcijeLiterature } from "../src/agent/literatura.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { mogucNaslov, stavkeLiterature } from "../src/popis-radova.ts";

const TAJNO = "Ova rečenica rada ne smije nikamo.", ODLOMAK = "Stara luka je nakon gradnje novog nasipa izgubila promet, a ribari su mreže preselili na suprotnu obalu zaljeva gdje i danas stoje drvene kolibe.";
const dug = (naslov: string, dodatak = "") => `${naslov}\nIva Horvat\n${dodatak}\n${Array.from({ length: 1700 }, (_, i) => `riječ${i}`).join(" ")}`;
const S = {
  otvoren: "Horvat, I. (2015). Povijest izmišljene luke i njezinih ribara. Časopis, 3, 1-9.",
  zatvoren: "Marić, Ana, Nasipi i ljudi uz sporu rijeku, Izmišljena naklada, Zagreb, 2001.",
  nema: "Babić, M. (2012). Knjiga koje nema nijedan katalog svijeta. Zagreb: Naklada.",
  stranica: "Gradska kronika luke, https://kronika.example.hr/luka (10. 6. 2015.)",
};
const rad = (...s: string[]) => `${TAJNO}\n${ODLOMAK}\n\nLiteratura\n\n${s.join("\n\n")}`;
const djelo = (naslov: string, ime: string, x = {}) => ({ id: `https://openalex.org/${naslov.length}`, title: naslov, publication_year: 2015, authorships: [{ author: { display_name: ime } }], locations: [], ...x });
const KATALOG = [
  djelo("Povijest izmišljene luke i njezinih ribara", "Iva Horvat", { locations: [{ is_oa: true, pdf_url: "https://casopis.example.hr/1.pdf", license: "cc-by" }] }),
  { ...djelo("Nasipi i ljudi uz sporu rijeku", "Ana Marić"), publication_year: 2001 },
  djelo("Povijest izmišljene luke i njezinih ribara", "Petar Drugi", { id: "https://openalex.org/krivi" }),
];
function okolina(stranice: Record<string, string>, pamcenje = new Pamcenje()) {
  const van: string[] = [], pogledano: string[] = [];
  const o: OpcijeLiterature = {
    pamcenje, dohvati: async (u) => { van.push(decodeURIComponent(u).replaceAll("+", " ")); return new TextEncoder().encode(JSON.stringify({ results: KATALOG })); },
    otvori: async (u) => { van.push(u); if (!(u in stranice)) throw new Error("odgovor 404"); return stranice[u]; },
    pogledaj: async (u) => { pogledano.push(u); if (stranice[u]) pamcenje.zapamti(u, stranice[u]); },
  };
  return { o, van, pogledano, pamcenje };
}
const STRANICE = { "https://casopis.example.hr/1.pdf": dug("Povijest izmišljene luke i njezinih ribara", ODLOMAK), "https://kronika.example.hr/luka": `Gradska kronika luke. ${dug("")}` };

test("svaka stavka dobiva stanje, a van idu samo podaci iz literature", async () => {
  const t = rad(...Object.values(S)), { o, van, pogledano } = okolina(STRANICE), l = await dohvatiLiteraturu(t, o);
  assert.deepEqual(l.map((x) => [t.slice(x.pocetak, x.kraj), x.stanje]), [[S.otvoren, "tekst"], [S.zatvoren, "bez-teksta"], [S.nema, "nije-nadeno"], [S.stranica, "tekst"]]);
  assert.deepEqual(pogledano.sort(), Object.keys(STRANICE).sort());
  assert.equal(van.filter((u) => u.includes("openalex")).length, 1);
  assert.ok(van.every((u) => !/smije|nasipa izgubila|Horvat/.test(u)));
});
test("sljedeci rad s istom literaturom ne salje nijedan zahtjev, ni kad je drukcije napisana", async () => {
  const prvi = okolina(STRANICE);
  await dohvatiLiteraturu(rad(S.otvoren, S.zatvoren, S.nema, S.stranica), prvi.o);
  const drugi = okolina(STRANICE, prvi.pamcenje), l = await dohvatiLiteraturu(rad("Horvat, Iva: Povijest izmišljene luke i njezinih ribara, Časopis, Zagreb, 2015.", S.zatvoren, S.nema, S.stranica), drugi.o);
  assert.deepEqual(drugi.van, []);
  assert.deepEqual(l.map((x) => x.stanje), ["tekst", "bez-teksta", "nije-nadeno", "tekst"]);
  assert.equal(drugi.pogledano.length, 2);
});
test("zapamceni rad istog naslova drugog autora ne uzima se", async () => {
  const prvi = okolina(STRANICE);
  await dohvatiLiteraturu(rad(S.otvoren), prvi.o);
  const drugi = okolina({}, prvi.pamcenje), [x] = await dohvatiLiteraturu(rad("Zorić, P. (2015). Povijest izmišljene luke i njezinih ribara. Zagreb: Naklada."), drugi.o);
  assert.equal(x.stanje, "nije-nadeno");
});
test("neuspjeh se nakon 30 dana pokusa ponovno, a kvar kataloga se ne pamti kao nepostojeci izvor", async () => {
  let sada = 1e12;
  const p = new Pamcenje(":memory:", { sada: () => sada }), prvi = okolina({}, p), kvar = { ...prvi.o, dohvati: async () => { throw new Error("429"); } };
  assert.equal((await dohvatiLiteraturu(rad(S.nema), kvar))[0].stanje, "nije-stiglo");
  assert.equal((await dohvatiLiteraturu(rad(S.nema), prvi.o))[0].stanje, "nije-nadeno");
  assert.equal(prvi.van.length, 1);
  await dohvatiLiteraturu(rad(S.nema), prvi.o);
  assert.equal(prvi.van.length, 1);
  sada += 31 * 86_400_000;
  await dohvatiLiteraturu(rad(S.nema), prvi.o);
  assert.equal(prvi.van.length, 2);
});
test("krivi dokument i naslovnica nisu procitan izvor", async () => {
  const { o } = okolina({ "https://casopis.example.hr/1.pdf": dug("Sasvim drugi članak o vjetru"), "https://kronika.example.hr/luka": dug("Dobro došli na portal") });
  assert.deepEqual((await dohvatiLiteraturu(rad(S.otvoren, "Horvat, I. (2015). Gradska kronika stare luke. https://kronika.example.hr/luka"), o)).map((x) => x.stanje), ["bez-teksta", "bez-teksta"]);
  assert.ok(jeTajRad("Povijest izmišljene luke: ribari", "POVIJEST IZMIŠLJENE LUKE\nI. Horvat") && !jeTajRad("Povijest izmišljene luke: ribari", "Povijest"));
});
test("datoteke iz Dabra i knjiznice s neovlastenim kopijama se ne otvaraju", async () => {
  const { o, van } = okolina({}), [x] = await dohvatiLiteraturu(rad("Kos, L. (2014). Obale i mostovi maloga grada. https://repozitorij.example.hr/islandora/object/a:1/datastream/PDF/view"), o);
  assert.equal(x.stanje, "bez-teksta");
  assert.ok(van.every((u) => u.startsWith("https://api.openalex.org/")));
  assert.equal(poveznica("Knjiga, https://sci-hub.se/10.1/x"), undefined);
  assert.equal(poveznica("Knjiga, http://127.0.0.1/x"), undefined);
});
test("prilozena datoteka zamjenjuje nedostupan izvor, bez mreze", async () => {
  const url = "file:///izvori/maric.pdf", { o, van, pogledano } = okolina({}), l = await dohvatiLiteraturu(rad(S.zatvoren), { ...o, prilozeno: [{ url, tekst: dug("Nasipi i ljudi uz sporu rijeku") }] });
  assert.deepEqual([l[0].stanje, l[0].url, van, pogledano], ["tekst", url, [], [url]]);
});
test("prepisano iz preuzetog izvora ulazi u nalaze, a izvor je oznacen kao naveden", async () => {
  const t = rad(S.otvoren), { o, pamcenje } = okolina(STRANICE);
  let dohvat: Awaited<ReturnType<typeof dohvatiLiteraturu>> = [];
  const r = await istrazi(t, { pamcenje, otvori: o.otvori, najviseStranica: 0, literatura: async (pogledaj) => { dohvat = await dohvatiLiteraturu(t, { ...o, pogledaj }); } });
  assert.deepEqual(r.izvori.map((i) => i.url), ["https://casopis.example.hr/1.pdf"]);
  const x = podaciIzvjestaja(t, r.izvori, "1. 1. 2027.", undefined, { stavki: 1, nadeno: [], dohvat }, undefined, undefined, r.izdvojeno);
  assert.equal(x.izvori[0].uLiteraturi, S.otvoren);
  assert.equal(navedeniIzvori(t, [{ url: "https://x.hr/a", tekst: dug("Povijest izmišljene luke i njezinih ribara") }]).size, 1);
  assert.equal(navedeniIzvori(t, [{ url: "https://x.hr/a", tekst: dug("Povijest neke druge luke") }]).size, 0);
});
test("tekst izmedju dva popisa i formule nisu stavke, a naslov se cita i iz oblika Prezime, Ime, Naslov", () => {
  const t = `Uvod\nLiteratura\n\n${S.otvoren}\n\nPrilozi\n\nObična rečenica u prilogu koja govori o tome kako su luke nastale 1998. godine u gradu.\n\n\\(T = \\text{konst}\\) vrijedi za sustav iz 2003.\n\nInternetski izvori\n\n${S.stranica}`;
  assert.deepEqual(stavkeLiterature(t).map((r) => t.slice(...r)), [S.otvoren, S.stranica]);
  assert.equal(mogucNaslov(S.zatvoren)[0], "Nasipi i ljudi uz sporu rijeku");
});
