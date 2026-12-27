import assert from "node:assert/strict";
import { test } from "node:test";
import { RedKataloga, skupiKatalog } from "../src/agent/katalozi.ts";
import { izvjestajHtml, podaciIzvjestaja } from "../src/agent/izvjestaj.ts";
import { stavkeLiterature, LektinPopis, LokalniPopis, mogucNaslov, pronadji, provjeriLiteraturu, type RadPopisa } from "../src/popis-radova.ts";

const RADOVI: RadPopisa[] = [
  { naslov: "Određivanje visine vodostaja na izmišljenoj rijeci", autori: "Horvat, Iva; Đurić-Kos, Ana", godina: 2011, url: "https://hrcak.srce.hr/1" },
  { naslov: "MLINOVI I NJIHOVI VLASNICI U IZMIŠLJENOM KRAJU", autori: "Babić, Luka", godina: 2019, url: "https://urn.nsk.hr/urn:nbn:hr:1:2" },
  { naslov: "Uvod", autori: "Horvat, Iva", godina: 2011, url: "https://hrcak.srce.hr/3" },
];
const popis = () => { const p = new LokalniPopis(); p.dodaj(RADOVI); return p; };
const RAD = `Tekst rada o vodostajima i mlinovima koji je izmišljen za ovu provjeru.

Literatura

Horvat, I. i Đurić-Kos, A. (2011). Određivanje visine vodostaja na izmišlje-
noj rijeci. Časopis za vode, 12(3), 45-60.

Babić, Luka: „Mlinovi i njihovi vlasnici u izmišljenom kraju”, diplomski rad, Zagreb, 2014.

Perić, M. (2015). Knjiga koje nema ni u jednom popisu radova. Zagreb: Izmišljena naklada.
`;

test("pronalazi navedene radove, a za ostale nista ne tvrdi", async () => {
  const r = await provjeriLiteraturu(RAD, popis());
  assert.equal(r.stavki, 3);
  assert.deepEqual(r.nadeno.map((n) => [n.url, n.drugaGodina ?? false]), [["https://hrcak.srce.hr/1", false], ["https://urn.nsk.hr/urn:nbn:hr:1:2", true]]);
  assert.match(RAD.slice(r.nadeno[0].pocetak, r.nadeno[0].kraj), /^Horvat/);
  assert.deepEqual(await provjeriLiteraturu("Rad bez popisa.", { trazi: () => assert.fail("nema upita") }), { stavki: 0, nadeno: [] });
});

test("isti naslov drugog autora i prekratak naslov nisu potvrda", () => {
  assert.equal(pronadji("Novak, P. (2011). Određivanje visine vodostaja na izmišljenoj rijeci.", RADOVI), undefined);
  assert.equal(pronadji("Horvat, I. (2011). Uvod u nešto sasvim drugo.", RADOVI), undefined);
  assert.equal(pronadji("Horvat, I. (2011). Odredivanje visine vodostaja na izmisljenoj rjeci.", RADOVI)?.url, RADOVI[0].url);
});

test("kod vise zapisa istog naslova prednost ima ista godina", () => {
  const drugi = { ...RADOVI[0], godina: 2020, url: "https://hrcak.srce.hr/9" };
  for (const niz of [[RADOVI[0], drugi], [drugi, RADOVI[0]]]) assert.equal(pronadji("Horvat, I. (2020). Određivanje visine vodostaja na izmišljenoj rijeci.", niz)?.url, drugi.url);
});

test("naslov se cita iz uobicajenih stilova", () => {
  for (const s of ["Horvat, I. (2011). Naslov izmišljenog rada. Časopis, 2.", "Horvat, Iva: Naslov izmišljenog rada, Zagreb, 2011.", "I. Horvat, „Naslov izmišljenog rada”, Časopis, 2011.", "Horvat I. Naslov izmišljenog rada. Časopis. 2011;2:3-4."])
    assert.ok(mogucNaslov(s).some((n) => n.startsWith("Naslov izmišljenog rada")), s);
});

test("promijenjen zapis zamjenjuje stari", async () => {
  const p = popis();
  p.dodaj([{ ...RADOVI[0], naslov: "Potpuno novi naslov o oblacima" }]);
  assert.equal(p.broj(), 3);
  assert.equal((await p.trazi(["Horvat, I. (2011). Potpuno novi naslov o oblacima."]))[0].length, 1);
  assert.equal((await p.trazi(["Horvat, I. (2011). Određivanje visine vodostaja."]))[0].length, 0);
});

test("Lektin popis: salju se samo naslovi, autori se dohvacaju posebno, a greska se javlja", async () => {
  const zahtjevi: [string, string][] = [];
  const p = new LektinPopis("https://lekta.primjer/", "tajna", async (u, o) => {
    zahtjevi.push([u, String(o.body ?? "")]);
    return Response.json(u.includes("rpc") ? [{ q_index: 1, title: RADOVI[0].naslov, year: 2011, url: RADOVI[0].url }] : [{ url: RADOVI[0].url, authors: RADOVI[0].autori }]);
  });
  assert.deepEqual((await provjeriLiteraturu(RAD, p)).nadeno.map((n) => n.url), [RADOVI[0].url]);
  assert.equal(zahtjevi[0][0], "https://lekta.primjer/rest/v1/rpc/corpus_search_many");
  assert.ok(!zahtjevi.some(([u, t]) => (u + t).includes("ovuprovjeru") || (u + t).includes("tajna")));
  await assert.rejects(new LektinPopis("https://x.primjer", "k", async () => new Response("", { status: 401 })).trazi([RAD.slice(-90)]), /401/);
});

test("katalog puni popis i za zapise ciji su sazetci vec spremljeni", async () => {
  const xml = `<OAI-PMH><ListRecords><record><header><identifier>oai:hrcak.srce.hr:1</identifier><datestamp>2020-01-01</datestamp></header><metadata><dc:title>${RADOVI[0].naslov}</dc:title><dc:creator>Horvat, Iva</dc:creator><dc:date>2011-05-01</dc:date><dc:description>${"riječ ".repeat(40)}</dc:description><dc:identifier>https://hrcak.srce.hr/1</dc:identifier></metadata></record></ListRecords></OAI-PMH>`;
  const spremljeno: string[] = [], red = new RedKataloga(), p = new LokalniPopis();
  const o = { red, spremnik: { zapamti: (u: string) => { spremljeno.push(u); } }, mreza: () => ({ dohvati: async () => Buffer.from(xml) }), stani: () => false };
  await skupiKatalog("dabar", o);
  red.ispocetka();
  await skupiKatalog("dabar", { ...o, popis: p });
  assert.deepEqual([spremljeno.length, p.broj()], [1, 1]);
  assert.equal((await provjeriLiteraturu(RAD, p)).nadeno[0].godina, 2011);
});

test("izvjestaj nosi literaturu", async () => {
  const l = await provjeriLiteraturu(RAD, popis()), html = izvjestajHtml(podaciIzvjestaja(RAD, [], "27. 12. 2026.", undefined, l));
  assert.match(html, /"literatura":\{"stavki":3/);
});

test("u stilu IEEE inicijal ispred prezimena pocinje novu stavku", () => {
  const stavke = ["H. Ivanković, „Izmišljeni naslov o prometu”, Časopis, vol. 4, str. 10-20, 2014.", "A.-M. Horvat Kos, I. Barišić, „Drugi izmišljeni naslov”, Časopis, 2015.", "R. Marić and C. Barić, “Izmišljeni četvrti naslov,” Časopis, vol. 8, 2010.", "T. Lukić, „Treći izmišljeni naslov”, Zagreb, 2016."];
  const tekst = `Zaključak rada.\n\nLiteratura\n\n${stavke.join("\n\n")}`;
  assert.deepEqual(stavkeLiterature(tekst).map(([a, b]) => tekst.slice(a, b)), stavke);
});

test("iza praznog retka pocinje nova stavka i bez prepoznatog autora, a prelomljena stavka ostaje cijela", () => {
  const popis = ["Barić, Ana, Šume i ljudi uz rijeku. Zagreb: Izmišljena naklada, 2009., str. 36", "DOLAC, Hans Urs von, *Tišina planine*, Izmišljena naklada, Zagreb, 1990", "Trpin, Goran (2002) Uprava malih gradova u ravnici. Izmišljeni časopis 4(2): 293", "Zorić, Petra, Mlinovi na potoku i njihovi\n\nMajstori u devetnaestom stoljeću. Zagreb: Izmišljena naklada, 2011."];
  const t = `Rad o šumama i rijekama.\n\nLiteratura\n\n${popis.join("\n\n")}\n`;
  assert.deepEqual(stavkeLiterature(t).map(([a, b]) => t.slice(a, b)), popis);
});

test("isti glavni naslov s drugim podnaslovom nije isti rad, a izostavljen podnaslov ne smeta", () => {
  const r = { naslov: "Reforma otocnih knjiznica u primorju: ni brzi rezovi ni postupne promjene", autori: "Maric, Ivo", godina: 2004, url: "https://a.example/1" };
  assert.equal(pronadji("Maric, Ivo (2004) Reforma otocnih knjiznica u primorju: okviri, iskustva i perspektive. Zbornik radova.", [r]), undefined);
  assert.ok(pronadji("Maric, Ivo (2004) Reforma otocnih knjiznica u primorju. Zbornik radova.", [r]));
  assert.ok(pronadji("Maric, Ivo (2004) Reforma otocnih knjiznica u primorju: brzi rezovi i postupne promjene. Zbornik.", [r]));
});
