import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { Citac, javnaAdresa, tekstIzHtmla } from "../src/agent/citac.ts";
import { HaikuPretraga } from "../src/agent/haiku.ts";
import { istrazi, podijeli, pravniTekst } from "../src/agent/istraga.ts";
import { korijenRijeci } from "../src/parafraza.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { OdgovorGreska } from "../src/uvoz/mreza.ts";

const A = "Stari kameni most spajao je dvije obale rijeke puna tri stoljeća, sve dok ga proljetna bujica nije odnijela zajedno s mlinom i drvenom kapelicom. Mještani su potom godinama prelazili splavi koju je vukao par volova.";
const B = "Pčelari s otoka bilježe datume cvatnje kadulje u male bilježnice koje se nasljeđuju s koljena na koljeno. Usporedbom tih zapisa vidi se da cvatnja danas počinje gotovo dva tjedna ranije nego prije pola stoljeća.";
const SVOJE = "Ovaj odlomak napisao je autor sam za potrebe provjere i ne postoji nigdje drugdje na mreži. U njemu se slučajno spominju ljubičasti kišobrani, pokvareni metronom i susjed koji petkom vježba trubu na balkonu bez publike.";
const RAD = `${A}\n${SVOJE}\n${B}`;
const WEB: Record<string, string> = { "https://a.example/most": `Uvod. ${A} Kraj.`, "https://b.example/pcele": `Naslov. ${B}`, "https://c.example/sum": "Sasvim druga tema o uzgoju krumpira na pjeskovitom tlu uz redovito navodnjavanje i okopavanje." };
const mreza = () => { const otvoreno: string[] = []; return { otvoreno, otvori: async (u: string) => { otvoreno.push(u); if (!(u in WEB)) throw new Error("404"); return WEB[u]; } }; };
const opca = () => { const pitano: string[] = []; return { pitano, naziv: "lazna", trazi: async (t: string) => { pitano.push(t); return ["https://c.example/sum", ...(t.includes("kameni most") ? ["https://a.example/most"] : []), ...(t.includes("Pčelari") ? ["https://b.example/pcele"] : [])]; } }; };

test("drugi prolaz nalazi iste izvore iz pamcenja, bez ijednog upita", async () => {
  const pamcenje = new Pamcenje(), m1 = mreza(), o1 = opca();
  const prvi = await istrazi(RAD, { pamcenje, otvori: m1.otvori, opca: o1, agenata: 4 });
  assert.deepEqual([...new Set(prvi.nalazi.map((n) => n.url))], ["https://a.example/most", "https://b.example/pcele"]);
  assert.equal(new Set(m1.otvoreno).size, m1.otvoreno.length, "ista adresa otvara se jednom, bez obzira na broj agenata");
  assert.equal(o1.pitano.length, 3);
  const m2 = mreza(), o2 = opca();
  const drugi = await istrazi(RAD, { pamcenje, otvori: m2.otvori, opca: o2, agenata: 4 });
  assert.deepEqual(drugi.nalazi.map(({ url, pocetak, kraj }) => [url, pocetak, kraj]), prvi.nalazi.map(({ url, pocetak, kraj }) => [url, pocetak, kraj]));
  assert.ok(drugi.nalazi.every((n) => n.izPamcenja));
  assert.equal(o2.pitano.length, 0, "i neuspjeli upit se pamti");
  assert.equal(drugi.trosak.opcihIzPamcenja, 1);
});

test("poznata se stranica dokazuje bez mreze, a uz osvjezi otvara se samo ona s podudaranjem", async () => {
  const pamcenje = new Pamcenje(":memory:", { sada: () => 5 }), a = "https://a.example/most", m = mreza();
  await istrazi(RAD, { pamcenje, otvori: m.otvori, opca: opca(), naslov: (u) => `Naslov ${u}` });
  m.otvoreno.length = 0;
  const bez = await istrazi(A, { pamcenje, otvori: m.otvori });
  assert.deepEqual([m.otvoreno, bez.izvori], [[], [{ url: a, tekst: WEB[a], spremljeno: { procitano: 5, naslov: `Naslov ${a}` } }]]);
  const svjez = await istrazi(RAD, { pamcenje, otvori: m.otvori, opca: opca(), osvjezi: () => true });
  assert.deepEqual([m.otvoreno.sort(), svjez.izvori.some((i) => i.spremljeno)], [[a, "https://b.example/pcele"], false]);
});

test("spremljeni tekst ostaje dokaz kad posluzitelj odbije ili se stranica promijeni, a uklonjena se vise ne nudi", async () => {
  const a = "https://a.example/most", s = async (otvori: () => Promise<string>) => {
    const pamcenje = new Pamcenje(); pamcenje.zapamti(a, A);
    return (await istrazi(A, { pamcenje, otvori, osvjezi: () => true })).izvori.map((i) => [i.tekst, Boolean(i.spremljeno)]);
  };
  assert.deepEqual(await s(async () => { throw new Error("503"); }), [[A, true]]);
  assert.deepEqual(await s(async () => B), [[A, true]]);
  assert.deepEqual(await s(async () => { throw new OdgovorGreska(404); }), []);
});

test("izvor zapamcen uz jedan rad nadje se u drugom radu", async () => {
  const pamcenje = new Pamcenje();
  await istrazi(A, { pamcenje, otvori: mreza().otvori, opca: opca() });
  const r = await istrazi(`${SVOJE}\n${A}`, { pamcenje, otvori: mreza().otvori });
  assert.equal(r.nalazi[0].url, "https://a.example/most");
  assert.equal(r.trosak.upita + r.trosak.opcih, 0);
});

test("model samo predlaze: stranica bez podudarnosti nije nalaz", async () => {
  const r = await istrazi(SVOJE, { pamcenje: new Pamcenje(), otvori: mreza().otvori, opca: opca() });
  assert.deepEqual(r.nalazi, []);
  assert.equal(r.rijeseno, 0);
});

test("granica potrosnje vrijedi za sve agente zajedno i ostatak se prijavi", async () => {
  const o = opca();
  const r = await istrazi(`${SVOJE}\n${SVOJE.toUpperCase()}\n${SVOJE.replaceAll("a", "e")}`, { pamcenje: new Pamcenje(), otvori: mreza().otvori, opca: o, agenata: 8, najviseOpcih: 1 });
  assert.equal(o.pitano.length, 1);
  assert.equal(r.nepretrazeno, 2);
});

test("tekst trazilice odlucuje hoce li se stranica otvoriti, a greska ne rusi istragu", async () => {
  const m = mreza();
  const r = await istrazi(RAD, { pamcenje: new Pamcenje(), otvori: m.otvori, trazilice: [
    { naziv: "pokvarena", trazi: async () => { throw new Error("503"); } },
    { naziv: "s-tekstom", trazi: async () => [{ url: "https://c.example/sum", tekst: WEB["https://c.example/sum"] }, { url: "https://b.example/pcele", tekst: B }] }] });
  assert.deepEqual(r.izvori, [{ url: "https://b.example/pcele", tekst: WEB["https://b.example/pcele"] }], "pokazuje se prava stranica");
  assert.deepEqual(m.otvoreno, ["https://b.example/pcele"], "stranica bez podudaranja ne otvara se");
  assert.ok(r.greske["503"] > 0);
});

test("kad se stranica ne da otvoriti, dokaz je tekst trazilice i upit se ne pamti", async () => {
  const pamcenje = new Pamcenje(), t = { naziv: "t", upiti: () => ["q"], trazi: async () => [{ url: "https://nema.example/", tekst: A }] };
  for (let i = 0; i < 2; i++) assert.deepEqual((await istrazi(A, { pamcenje, otvori: mreza().otvori, trazilice: [t] })).izvori, [{ url: "https://nema.example/", tekst: A }]);
  assert.equal(pamcenje.upit("t", "q"), undefined);
});

test("pamcenje cuva tekst i naslov svake stranice osim iskljucenih, preko ponovnog otvaranja datoteke", () => {
  const mapa = mkdtempSync(join(tmpdir(), "pamcenje-"));
  try {
    const put = join(mapa, "p.sqlite"), nn = "https://narodne-novine.nn.hr/x.html";
    const bez = { smijeTekst: (u: string) => u !== nn };
    let p = new Pamcenje(put, bez);
    p.zapamti("https://a.example/most", A, "Most"); p.zapamti(nn, B); p.zapamtiUpit("t", "q", ["https://a.example/most"]);
    p.zatvori();
    p = new Pamcenje(put);
    const s = p.spremljena("https://a.example/most")!;
    assert.deepEqual([s.tekst, s.naslov], [A, "Most"]);
    assert.equal(p.spremljena(nn), undefined);
    p.zapamti(nn, B);
    assert.equal(p.spremljena(nn)!.tekst, B, "stranica bez teksta dobije ga pri sljedecem otvaranju");
    assert.deepEqual([p.stanje().stranica, p.stanje().sTekstom], [2, 2]);
    assert.equal(p.kandidati(RAD).length, 2);
    assert.deepEqual(p.upit("t", "q"), ["https://a.example/most"]);
    assert.equal(p.upit("druga", "q"), undefined);
    p.zatvori();
  } finally { rmSync(mapa, { recursive: true }); }
});

test("promijenjena stranica mijenja otiske, a upit istekne", () => {
  let sada = 1e12;
  const p = new Pamcenje(":memory:", { sada: () => sada });
  p.zapamti("https://a.example/", A);
  const prije = p.stanje().otisaka;
  p.zapamti("https://a.example/", A);
  assert.equal(p.stanje().otisaka, prije);
  p.zapamti("https://a.example/", B);
  assert.deepEqual(p.kandidati(A), []);
  assert.equal(p.kandidati(B).length, 1);
  p.zapamtiUpit("t", "q", []);
  assert.deepEqual(p.upit("t", "q"), []);
  sada += 31 * 86_400_000;
  assert.equal(p.upit("t", "q"), undefined);
});

test("niz od 10 rijeci uvijek nadje zapamcenu stranicu", () => {
  const p = new Pamcenje(), rijeci = A.split(" ");
  p.zapamti("https://a.example/", A);
  for (let i = 0; i + 10 <= rijeci.length; i++) assert.equal(p.kandidati(`xx yy ${rijeci.slice(i, i + 10).join(" ")} zz`).length, 1, `pomak ${i}`);
});

test("odlomci pokrivaju rad i preskacu popis literature", () => {
  const o = podijeli(`${RAD}\nLiteratura\nHorvat, I. (2020). Mostovi i rijeke u povijesti. Zagreb: Izmišljena naklada.\n`);
  assert.equal(o.length, 3);
  assert.deepEqual(podijeli("Prekratko."), []);
  assert.ok(pravniTekst("Prema članku 5. Zakona o radu") && !pravniTekst(B));
});

test("citac otvara samo javne adrese, a razlicite hostove usporedno", async () => {
  for (const u of ["http://a.example/", "https://127.0.0.1/", "https://[::1]/", "https://localhost/", "https://x.internal/", "https://a.example:8443/", "https://u:p@a.example/", "nije"]) assert.equal(javnaAdresa(u), false, u);
  let uTijeku = 0, najvise = 0;
  const c = new Citac(() => ({ dohvati: async () => { najvise = Math.max(najvise, ++uTijeku); await new Promise((r) => setTimeout(r, 20)); uTijeku--; return Buffer.from("<p>Tekst &scaron;kole</p><script>x()</script>"); } }));
  const t = await Promise.all(["https://a.example/1", "https://a.example/1", "https://b.example/1"].map(c.tekst));
  assert.deepEqual(t, ["Tekst škole", "Tekst škole", "Tekst škole"]);
  assert.equal(c.otvoreno, 2);
  assert.equal(najvise, 2);
  await assert.rejects(c.tekst("https://127.0.0.1/"), /nije javna/);
  assert.equal(tekstIzHtmla("<p>pod<b>ebljano</b></p><p>novi &#269;lan</p>"), "podebljano novi član");
});

test("Haiku: adrese dolaze samo iz rezultata pretrage, a pauza se nastavi", async () => {
  const pozivi: any[] = [];
  const usage = { input_tokens: 1000, output_tokens: 100, server_tool_use: { web_search_requests: 1, web_fetch_requests: 0 } };
  const rezultat = (url: string) => ({ type: "web_search_tool_result", tool_use_id: "t", content: [{ type: "web_search_result", url, title: "", encrypted_content: "", page_age: null }] });
  const odgovori = [
    { stop_reason: "pause_turn", usage, content: [rezultat("https://a.example/most")] },
    { stop_reason: "end_turn", usage, content: [{ type: "web_search_tool_result", tool_use_id: "t", content: { type: "web_search_tool_result_error", error_code: "unavailable" } }, rezultat("https://b.example/pcele"), { type: "text", text: "Izvor je https://izmisljen.example/" }] },
  ];
  const h = new HaikuPretraga({ create: async (p: any) => { pozivi.push(structuredClone(p)); return odgovori.shift(); } } as any);
  assert.deepEqual(await h.trazi(A), ["https://a.example/most", "https://b.example/pcele"]);
  assert.equal(pozivi[1].messages.length, 2);
  assert.ok(Math.abs(h.usd - 0.0203) < 1e-9);
});

test("stranica casopisa donosi i puni PDF, a neuspio PDF ne rusi sazetak", async () => {
  const zvano: string[] = [];
  const c = new Citac(() => ({ dohvati: async (u) => { zvano.push(u); if (u.endsWith("/pdf")) throw new Error("403"); return Buffer.from('<meta name="citation_pdf_url" content="/clanak/pdf"><p>Sažetak</p>'); } }));
  assert.equal((await c.tekst("https://a.example/clanak")).trim(), "Sažetak");
  assert.deepEqual(zvano, ["https://a.example/clanak", "https://a.example/clanak/pdf"]);
});

test("nakon roka ne pocinje nova pretraga, a odlomci su nepretrazeni", async () => {
  let upita = 0;
  const opca = { naziv: "spora", trazi: () => { upita++; return new Promise<string[]>(() => {}); } };
  const r = await istrazi(`${SVOJE}\n${SVOJE.replaceAll("a", "e")}`, { pamcenje: new Pamcenje(), otvori: mreza().otvori, opca, agenata: 1, rokMs: 30 });
  assert.equal(upita, 1);
  assert.deepEqual([r.nepretrazeno, r.greske["isteklo vrijeme"]], [r.odlomaka, 1]);
});

test("odlomak s promijenjenom svakom petom rijeci nadje se u bazi, i u bazi iz ranije inacice", () => {
  const izvor = "Stari kameni most sagradili su klesari nakon velike poplave koja je odnijela drvenu skelu, a kasniji zapisi općinskih vijećnika spominju troškove obnove, nabavu hrastovih greda, plaće nadničara i svađe oko mostarine koju su trgovci odbijali plaćati tijekom zimskih sajmova.";
  const izmijenjen = izvor.split(" ").map((r, i) => (i % 5 === 4 ? "navodno" : r)).join(" ");
  const mapa = mkdtempSync(join(tmpdir(), "trojke-"));
  try {
    const put = join(mapa, "p.sqlite");
    let p = new Pamcenje(put);
    p.zapamti("https://a.example/most", izvor); p.zapamti("https://b.example/", B);
    assert.deepEqual(p.kandidati(izmijenjen).map((k) => k.url), ["https://a.example/most"]);
    assert.equal(p.dopuniIndeks(), 0);
    p.zatvori();
    const b = new DatabaseSync(put);
    b.exec("DELETE FROM trojka; PRAGMA user_version = 0");
    b.close();
    p = new Pamcenje(put);
    assert.deepEqual(p.kandidati(izmijenjen), []);
    assert.deepEqual([p.dopuniIndeks(), p.dopuniIndeks()], [2, 0]);
    assert.equal(p.kandidati(izmijenjen).length, 1);
    p.povuci("https://a.example/most");
    assert.deepEqual(p.kandidati(izmijenjen), [], "uklonjena stranica nestaje iz oba indeksa");
    p.zatvori();
  } finally { rmSync(mapa, { recursive: true }); }
});

test("rijec constructor u tekstu ne rusi upis ni pretragu", () => {
  const p = new Pamcenje(), t = `${A} The class constructor and prototype pattern repeats in this article.`;
  assert.equal(korijenRijeci("constructor"), "constructor");
  p.zapamti("https://a.example/", t);
  assert.equal(p.kandidati(t).length, 1);
});

test("skupni upit: prvo svi odlomci, zadnji dio rada nije zanemaren, a ponovljena provjera ne pita nista", async () => {
  const oznaka = (i: number) => `${"abcdefghij"[i % 10]}${"klmnoprstu"[i / 10 | 0]}`, recenica = (i: number) => `Zapis ${Array.from({ length: 34 }, (_, j) => `riječ${oznaka(i)}${oznaka(j)}`).join(" ")}.`;
  const rad = Array.from({ length: 40 }, (_, i) => recenica(i)).join("\n\n"), url = "https://a.example/zadnji", pitano: string[][] = [], pamcenje = new Pamcenje(), odlomci = podijeli(rad).map((r) => rad.slice(...r)), zadnji = odlomci.at(-1)!.slice(0, 20), prvih = Math.ceil(odlomci.length / 8);
  const trazilica = { naziv: "skup", trazi: async () => { throw new Error("pojedinacni upit"); }, upiti: (t: string) => [t.slice(0, 20), `drugi ${t.slice(0, 20)}`],
    skupno: { najvise: 8, trazi: async (n: readonly string[]) => { pitano.push([...n]); return n.some((x) => x === zadnji) ? [{ url }] : []; } } };
  const o = { pamcenje, trazilice: [trazilica], otvori: async () => odlomci.at(-1)!, najviseUpita: prvih }, r = await istrazi(rad, o);
  assert.deepEqual(pitano.flat(), odlomci.map((t) => t.slice(0, 20)));
  assert.deepEqual(r.izvori.map((i) => i.url), [url]);
  assert.equal(r.nepretrazeno, 0);
  assert.equal((await istrazi(rad, { ...o, pamcenje: new Pamcenje(), najviseUpita: 1 })).nepretrazeno, odlomci.length - 8);
  await istrazi(rad, { ...o, najviseUpita: 1000 });
  const poslije = pitano.length;
  await istrazi(rad, { ...o, najviseUpita: 1000 });
  assert.equal(pitano.length, poslije);
});

test("s istog posluzitelja prvo se cita stranica koju je vratilo vise upita, a neotvorena se broji", async () => {
  const oznaka = (i: number) => `${"abcdefghij"[i % 10]}${"klmnoprstu"[i / 10 | 0]}`, rad = Array.from({ length: 24 }, (_, i) => `Zapis ${Array.from({ length: 34 }, (_, j) => `riječ${oznaka(i)}${oznaka(j)}`).join(" ")}.`).join("\n\n");
  const cesta = "https://a.example/cesta", otvoreno: string[] = []; let n = 0;
  const trazilica = { naziv: "skup", trazi: async () => [], upiti: (t: string) => [t.slice(0, 20)], skupno: { najvise: 8, trazi: async () => [{ url: `https://a.example/${n++}` }, { url: cesta }] } };
  const o = () => ({ pamcenje: new Pamcenje(), trazilice: [trazilica], agenata: 1, otvori: async (u: string) => { otvoreno.push(u); await new Promise((r) => setTimeout(r, 5)); return "Tekst bez ikakve veze s radom."; } });
  const r = await istrazi(rad, o());
  assert.equal(otvoreno[1], cesta);
  assert.equal(new Set(otvoreno).size, otvoreno.length);
  assert.deepEqual([otvoreno.length, r.neprocitano], [n + 1, 0]);
  n = 0; otvoreno.length = 0;
  assert.equal((await istrazi(rad, { ...o(), najviseStranica: 1 })).neprocitano, n);
});

test("datoteka iz repozitorija Dabra ne preuzima se ni izravno ni preko oznake na stranici", async () => {
  const zvano: string[] = [], d = "https://repozitorij.svkst.unist.hr/islandora/object/efst:930", c = new Citac(() => ({ dohvati: async (u) => { zvano.push(u); return Buffer.from(`<meta name="citation_pdf_url" content="${d}/datastream/PDF"><p>Sazetak rada</p>`); } }));
  await assert.rejects(c.tekst(`${d}/datastream/PDF`), /Dabra/);
  await assert.rejects(c.tekst("https://zir.nsk.hr/islandora/object/efzg:1/datastream/PDF/download"), /Dabra/);
  assert.equal((await c.tekst(d)).trim(), "Sazetak rada");
  assert.deepEqual(zvano, [d]);
});
