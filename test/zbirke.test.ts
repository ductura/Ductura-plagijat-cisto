import assert from "node:assert/strict";
import { spojiIndekse } from "../src/zbirke/veliki.ts";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { bajtovi, izVertikale, izZnanja, retci, sWeba, uveziTok } from "../alati/uvezi-zbirku.ts";
import { nizovi } from "../src/zbirke/indeks.ts";
import { istrazi } from "../src/agent/istraga.ts";
import { naViseJezgri } from "../src/agent/usporedba.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { otisakAdrese, Poznato } from "../src/agent/poznato.ts";
import { osvjezi } from "../src/agent/pretraga-rada.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { skupNizova, zajednickiDijelovi } from "../src/zbirke/indeks.ts";
import { Ormar, Pisac } from "../src/zbirke/ormar.ts";

const SLOGOVI = "ka lo mi re tu ve za bo di fe gu ha ne po ri su to vu ze pla kro sti dra gle".split(" ");
function slucajan(sjeme: number, n: number): string[] {
  let s = sjeme;
  const sl = (m: number) => (s = (Math.imul(s, 1_103_515_245) + 12_345) >>> 1) % m;
  return Array.from({ length: n }, () => Array.from({ length: 3 }, () => SLOGOVI[sl(SLOGOVI.length)]).join(""));
}
const mapa = (radi: (m: string) => void | Promise<void>) => async () => { const m = mkdtempSync(join(tmpdir(), "ormar-")); try { await radi(m); } finally { rmSync(m, { recursive: true, force: true }); } };

test("ormar nalazi izvor doslovnog i izmijenjenog odlomka i vraca cijeli dokument", mapa(async (m) => {
  const tekstovi = Array.from({ length: 300 }, (_, i) => slucajan(i + 1, 400));
  for (const dio of [0, 1]) {
    const p = new Pisac(join(m, "z", `0${dio}`));
    tekstovi.forEach((t, i) => { if (i % 2 === dio) p.dodaj({ url: `https://primjer.hr/${i}`, tekst: t.join(" ") }); });
    assert.equal(p.zavrsi().dokumenata, 150);
  }
  const o = new Ormar(m);
  assert.equal(o.dokumenata, 300);
  assert.equal(o.dijelova, 2);
  for (const [i, svaka] of [[7, 0], [120, 0], [299, 0], [42, 6], [201, 6]]) {
    const rad = [...slucajan(9000 + i, 300), ...tekstovi[i].slice(100, 200).map((w, k) => (svaka && k % svaka === 0 ? "promijenjeno" : w)), ...slucajan(8000 + i, 300)].join(" ");
    const k = (await o.kandidati(rad))[0], d = await o.dokument(k.dio, k.dokument);
    assert.equal(d.url, `https://primjer.hr/${i}`);
    assert.equal(d.tekst, tekstovi[i].join(" "));
  }
  // Zapis nosi samo dio otiska, pa se poneki slucajan par ne moze iskljuciti; preuzet odlomak ima ih puno vise.
  assert.ok((await o.kandidati(slucajan(777_777, 500).join(" "))).every((k) => k.pogodaka <= 3));
  o.zatvori();
}));

test("isti tekst na dvije adrese sprema se jednom, a nedovrsen dio se ne cita", mapa((m) => {
  const p = new Pisac(join(m, "a")), t = slucajan(5, 200).join(" ");
  p.dodaj({ url: "https://primjer.hr/1", tekst: t }); p.dodaj({ url: "https://primjer.hr/2", tekst: t });
  assert.equal(new Ormar(m).dijelova, 0);
  const s = p.zavrsi();
  assert.deepEqual([s.dokumenata, s.ponovljenih], [1, 1]);
  assert.equal(new Ormar(m).dijelova, 1);
}));

test("otisak ne ovisi o nastavku ni o sitnim rijecima", () => {
  const h = (s: string) => nizovi(s).map((x) => `${x.v}/${x.n}`);
  const t = "Ustavni sud ocijenio je ustavnost zakona o izborima zastupnika i utvrdio povredu nacela jednakosti birackog prava gradana";
  assert.ok(h(t).length > 0);
  assert.deepEqual(h(t.replace("zakona o izborima", "zakona izborima")), h(t));
});

test("cestine datoteke daju svaki redak tocno jednom, i kad veza pukne", async () => {
  const sve = Array.from({ length: 60 }, (_, i) => `{"n":${i},"t":"${"š".repeat(i % 9)}"}`), b = Buffer.from(sve.join("\n") + "\n");
  let zahtjeva = 0;
  const lazni = (async (_: string, o: { headers: { range: string } }) => {
    const od = Number(/\d+/.exec(o.headers.range)![0]), puca = zahtjeva++ === 0;
    if (od >= b.length) return new Response(null, { status: 416 });
    return new Response(new ReadableStream({ start(c) {
      for (let i = od; i < (puca ? od + 40 : b.length); i += 7) c.enqueue(new Uint8Array(b.subarray(i, i + 7)));
      if (puca) setTimeout(() => c.error(new Error("veza")), 5); else c.close();
    } }), { status: 206 });
  }) as unknown as typeof fetch;
  for (const n of [1, 3, 7]) {
    const izlaz: string[] = [];
    for (let i = 0; i < n; i++) for await (const r of retci("https://primjer.hr/z", Math.floor((b.length * i) / n), Math.floor((b.length * (i + 1)) / n), lazni)) izlaz.push(r);
    assert.deepEqual(izlaz, sve);
  }
});

test("redak ZNANJA: oznake recenica nestaju, a oznaka prava ostaje uz rad", () => {
  const t = "<s>Prava / Rights: In copyright</s><s>" + "Tekst rada. ".repeat(60) + "</s>";
  const d = izZnanja({ "dc.title": "Naslov", "dc.creator": "Autor", "dc.source": "Repozitorij", id: "x:1", pdf_url: "https://primjer.hr/1", text: t })!;
  assert.equal(d.prava, "In copyright");
  assert.ok(!d.tekst.includes("<s>"));
  assert.equal(izZnanja({ id: "x:2", text: "kratko" }), null);
});

test("stisnuta zbirka ide trojici radnika, nastavlja gdje je stala i ne dira gotove dijelove", mapa(async (m) => {
  const redak = (i: number) => JSON.stringify({ url: `https://primjer.hr/${i}`, title: `T${i}`, text: slucajan(i + 1, 120).join(" ") });
  const tok = async function* (n: number, puca = false) { for (let i = 0; i < n; i++) yield i === 4 ? "{krnji" : redak(i); if (puca) throw new Error("veza"); };
  await assert.rejects(uveziTok("classla", m, tok(40, true), 10));
  const prvi = join(m, "classla", "000", "tekst.zst"), prije = statSync(prvi).mtimeMs;
  assert.equal(new Ormar(m).dijelova, 3); // druga skupina je prekinuta i ne smije izgledati gotova
  await uveziTok("classla", m, tok(65), 10);
  const o = new Ormar(m);
  assert.deepEqual([o.dokumenata, statSync(prvi).mtimeMs], [64, prije]);
  const k = (await o.kandidati(slucajan(65, 120).slice(20, 100).join(" ")))[0];
  assert.equal((await o.dokument(k.dio, k.dokument)).url, "https://primjer.hr/64");
  o.zatvori();
  // Stranice iz drugih zbirki ne ulaze ponovno, a popis koji ne postoji ne smije znaciti "nista nije poznato".
  const p = Poznato.za(1000), put = join(m, "poznato.bin");
  for (let i = 0; i < 12; i++) p.dodaj(otisakAdrese(`http://www.primjer.hr/${i}`));
  p.spremi(put);
  await uveziTok("hrwac", m, tok(20), 10, 2, put);
  const s2 = new Ormar(m);
  assert.equal(s2.opseg().find((x) => x.zbirka === "hrwac")!.dokumenata, 8);
  s2.zatvori();
  await assert.rejects(uveziTok("hplt", m, tok(3), 10, 1, join(m, "nema.bin")), /ne postoji/);
}));

test("prekinuto preuzimanje nastavlja od zadnjeg bajta", async () => {
  const b = Buffer.from(Array.from({ length: 900 }, (_, i) => i % 251));
  let zahtjeva = 0;
  const lazni = (async (_: string, o: { headers: { range: string } }) => {
    const od = Number(/\d+/.exec(o.headers.range)![0]), do_ = Math.min(b.length, od + 400);
    zahtjeva++;
    return new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(b.subarray(od, do_))); c.close(); } }), { status: 206, headers: { "content-range": `bytes ${od}-${b.length - 1}/${b.length}` } });
  }) as unknown as typeof fetch;
  const x: Uint8Array[] = [];
  for await (const y of bajtovi("https://primjer.hr/z.gz", lazni)) x.push(y);
  assert.deepEqual([Buffer.concat(x).equals(b), zahtjeva], [true, 3]);
});

test("okomiti zapis hrWaC-a postaje obican tekst", async () => {
  const r = ['<corpus id="x">', '<p urldomain="primjer.hr" url="http://primjer.hr/a?b=1&amp;c=2" lang="hr">', "<s>", "Tri\ttri\ttri", "motora\tmotor\tm", "<g/>", ":\t:\tZ", "&lt;jedan&gt;\tjedan\tn", "</s>", "</p>", "</corpus>"];
  const izlaz: string[] = [];
  for await (const x of izVertikale((async function* () { yield* r; })())) izlaz.push(x);
  assert.deepEqual(izlaz.map((x) => JSON.parse(x)), [{ url: "http://primjer.hr/a?b=1&c=2", text: "Tri motora: <jedan>" }]);
});

test("stranica bez adrese ili s premalo teksta ne ulazi", () => {
  const text = "rijec ".repeat(100);
  assert.equal(sWeba({ url: "", text }), null);
  assert.equal(sWeba({ url: "https://primjer.hr", text: "kratko" }), null);
  assert.deepEqual(sWeba({ url: "https://primjer.hr", text }), { url: "https://primjer.hr", tekst: text.trim() });
});

test("provjera rada koristi zbirku, a tekst dohvaca iz arhive kad nije na disku", mapa(async (m) => {
  const izvor = slucajan(3, 400), p = new Pisac(join(m, "z", "000"));
  for (let i = 10; i < 60; i++) p.dodaj({ url: `https://primjer.hr/${i}`, tekst: slucajan(i, 400).join(" ") });
  p.dodaj({ url: "https://primjer.hr/izvor", naslov: "Izvor", tekst: izvor.join(" ") });
  p.zavrsi();
  const rad = [...slucajan(9001, 200), ...izvor.slice(100, 180), ...slucajan(9002, 200)].join(" ");
  const pamcenje = new Pamcenje(join(m, "p.sqlite")), otvori = async (): Promise<string> => { throw new Error("mreza se ne smije pitati"); };
  const provjeri = async (zbirke: Ormar) => { const r = await istrazi(rad, { pamcenje, zbirke, otvori }); zbirke.zatvori(); return r; };
  const s = await provjeri(new Ormar(m));
  assert.deepEqual(s.izvori.map((x) => [x.url, x.spremljeno?.naslov]), [["https://primjer.hr/izvor", "Izvor"]]);
  assert.ok(s.nalazi[0].rijeci >= 75);

  const put = join(m, "z", "000", "tekst.zst"), sadrzaj = readFileSync(put), zahtjevi: [string, string, string][] = [];
  renameSync(put, `${put}.negdje`);
  const dohvati = (async (u: string, o: { method?: string; headers: Record<string, string> }) => {
    if (o.method === "HEAD") { zahtjevi.push([u, "HEAD", o.headers.authorization]); return new Response(null, { status: 302, headers: { location: "https://pohrana.primjer.hr/potpis" } }); }
    zahtjevi.push([u, o.headers.range, o.headers.authorization]);
    const [a, b] = o.headers.range.match(/\d+/g)!.map(Number);
    return new Response(new Uint8Array(sadrzaj.subarray(a, b + 1)), { status: 206 });
  }) as unknown as typeof fetch;
  const d = await provjeri(new Ormar(m, { adresa: "https://arhiva.primjer.hr", kljuc: "k", dohvati }));
  assert.deepEqual(d.nalazi, s.nalazi);
  assert.deepEqual(zahtjevi[0], ["https://arhiva.primjer.hr/z/000/tekst.zst", "HEAD", "Bearer k"]);
  // Kljuc arhive ne smije otici posluzitelju na koji ona preusmjeri.
  assert.ok(zahtjevi.length > 1 && zahtjevi.slice(1).every((z) => z[0] === "https://pohrana.primjer.hr/potpis" && z[2] === undefined));
  // Bez teksta i bez arhive to je zabiljezena greska, a ne cist rad.
  const bez = await provjeri(new Ormar(m));
  assert.deepEqual([bez.nalazi.length, Object.keys(bez.greske)], [0, ["tekst nije na disku, a arhiva nije zadana"]]);
  pamcenje.zatvori();
}));

test("datoteka iz Dabra ne otvara se ponovno", () => {
  assert.equal(osvjezi("https://repository.primjer.hr/islandora/object/x%3A1/datastream/FILE0/view"), false);
  assert.equal(osvjezi("https://primjer.hr/clanak"), true);
});

test("sablonski odlomak iz mnogo dokumenata ne istiskuje izvor slabije podudarnog odlomka", mapa(async (m) => {
  const zakon = slucajan(1, 120), izvor = slucajan(2, 300), p = new Pisac(join(m, "z"));
  for (let i = 0; i < 80; i++) p.dodaj({ url: `https://primjer.hr/zakon-${i}`, tekst: [...slucajan(100 + i, 100), ...zakon].join(" ") });
  p.dodaj({ url: "https://primjer.hr/izvor", tekst: izvor.join(" ") }); // redni broj 80
  p.zavrsi();
  const rad = [...zakon, ...slucajan(9001, 300), ...izvor.slice(100, 180).map((w, i) => (i % 5 === 4 ? "promijenjeno" : w)), ...slucajan(9002, 100)].join(" ");
  const o = new Ormar(m);
  assert.ok((await o.kandidati(rad, 6)).some((k) => k.dokument === 80));
  o.zatvori();
}));

test("suzeni izvor daje iste nalaze kao cijeli", () => {
  const izvor = slucajan(3, 20_000), rad = [...slucajan(9001, 200), ...izvor.slice(5000, 5080), ...slucajan(9002, 50), ...izvor.slice(15_000, 15_060).map((w, i) => (i % 5 === 4 ? "promijenjeno" : w))].join(" ");
  const nalazi = (tekst: string) => provjeriPodudarnost(rad, new ZbirkaUMemoriji([{ id: "x", vrsta: "izvor", tekst }])).podudaranja.map((p) => [p.pocetak, p.kraj, p.rijeci]);
  const uzi = zajednickiDijelovi(skupNizova(rad), izvor.join(" "));
  assert.ok(uzi.length < izvor.join(" ").length / 20);
  assert.equal(nalazi(uzi).length, 2);
  assert.deepEqual(nalazi(uzi), nalazi(izvor.join(" ")));
});

test("odlomak s promijenjenom svakom trecom rijeci oznacen je cijeli, a nekoliko istih parova nije nalaz", () => {
  const izvor = slucajan(5, 2000), zbirka = new ZbirkaUMemoriji([{ id: "x", vrsta: "izvor", tekst: izvor.join(" ") }]);
  // Sitne rijeci ne nose otisak, pa izmedju promjena ostaju po dva ista korijena.
  const odlomak = izvor.slice(500, 560).map((w, i) => (i % 3 === 2 ? `zamjena${"abcdefghij"[i % 10]}` : w));
  const rad = [...slucajan(9001, 100), ...odlomak, ...slucajan(9002, 100)].join(" ");
  const p = provjeriPodudarnost(rad, zbirka).podudaranja;
  assert.equal(p.length, 1);
  assert.ok(p[0].kraj - p[0].pocetak > 0.9 * odlomak.join(" ").length);
  const rasuto = Array.from({ length: 12 }, (_, i) => [...izvor.slice(i * 100, i * 100 + 2), ...slucajan(7000 + i, 4)]).flat().join(" ");
  assert.equal(provjeriPodudarnost(rasuto, zbirka).podudaranja.length, 0);
});

test("vise jezgri daje isti nalaz kao jedna, a zatvaranje ne ostavlja poslove da vise", async () => {
  const izvori = Array.from({ length: 12 }, (_, i) => slucajan(50 + i, 1500)), rad = izvori.flatMap((w, i) => [...slucajan(9100 + i, 60), ...w.slice(300, 340)]).join(" ");
  const nalazi = async (jezgri: number) => {
    const j = naViseJezgri(rad, jezgri);
    try { return await Promise.all(izvori.map((w) => j.usporedi(w.join(" ")))); } finally { j.zatvori(); }
  };
  const jedna = await nalazi(1);
  assert.deepEqual(jedna.map((p) => p.length), izvori.map(() => 1));
  assert.deepEqual(await nalazi(3), jedna);
  const j = naViseJezgri(rad, 2), cekaju = Promise.allSettled(izvori.map((w) => j.usporedi(w.join(" "))));
  j.zatvori();
  assert.ok((await cekaju).every((x) => x.status === "rejected"));
});

test("spojeni indeks daje iste izvore kao odvojeni dijelovi, i kad su zapisi samo u arhivi", mapa(async (m) => {
  // Dijelovi razlicite velicine imaju razlicit broj pretinaca.
  const velicine = [3, 90, 40], dijelovi = velicine.map((n, d) => { const dio = `z/00${d}`, p = new Pisac(join(m, dio)); for (let i = 0; i < n; i++) p.dodaj({ url: `https://primjer.hr/${d}/${i}`, tekst: slucajan(1000 * d + i, 400).join(" ") }); p.zavrsi(); return dio; });
  const rad = [[0, 2], [1, 77], [2, 39], [1, 0]].flatMap(([d, i]) => [...slucajan(9000 + d * 10 + i, 150), ...slucajan(1000 * d + i, 400).slice(120, 200)]).join(" ");
  const trazi = async (o: Ormar) => { const k = await o.kandidati(rad), adrese = await Promise.all(k.filter((x) => x.pogodaka > 5).map(async (x) => (await o.dokument(x.dio, x.dokument)).url)); o.zatvori(); return adrese.sort(); };
  const prije = await trazi(new Ormar(m));
  assert.deepEqual(prije, ["https://primjer.hr/0/2", "https://primjer.hr/1/0", "https://primjer.hr/1/77", "https://primjer.hr/2/39"]);
  const opis = spojiIndekse(m, dijelovi, join(m, "veliki"), 9);
  assert.equal(opis.dokumenata, 133);
  assert.deepEqual(await trazi(new Ormar(m)), prije);

  const arhiva = join(m, "..", `${m.split(/[\\/]/).at(-1)}-arhiva`);
  renameSync(m, arhiva); mkdirSync(join(m, "veliki"), { recursive: true });
  try {
    for (const f of ["opis.json", "kraj.bin"]) copyFileSync(join(arhiva, "veliki", f), join(m, "veliki", f));
    let krnji = false;
    const dohvati = (async (u: string, o: { method?: string; headers: Record<string, string> }) => {
      if (o.method === "HEAD") return new Response(null, { status: 302, headers: { location: u } });
      const [a, b] = o.headers.range.match(/\d+/g)!.map(Number);
      return new Response(new Uint8Array(readFileSync(join(arhiva, new URL(u).pathname)).subarray(a, b + (krnji ? 0 : 1))), { status: 206 });
    }) as unknown as typeof fetch;
    assert.deepEqual(await trazi(new Ormar(m, { adresa: "https://arhiva.primjer.hr", dohvati })), prije);
    krnji = true;
    await assert.rejects(trazi(new Ormar(m, { adresa: "https://arhiva.primjer.hr", dohvati })), /krnji odgovor/);
  } finally { rmSync(arhiva, { recursive: true, force: true }); }
}));

test("isti tekst iz druge zbirke ulazi u spojeni indeks jednom, a izmijenjen ostaje", mapa(async (m) => {
  const t = slucajan(5, 900), pisi = (dio: string, d: [string, string[]][]) => { const p = new Pisac(join(m, dio)); for (const [url, w] of d) p.dodaj({ url, tekst: w.join(" ") }); for (let i = 0; i < (dio === "b/000" ? 80 : 5); i++) p.dodaj({ url: `${dio}/${i}`, tekst: slucajan(dio.charCodeAt(0) * 1000 + i, 500).join(" ") }); p.zavrsi(); };
  pisi("a/000", [["izvor", t]]);
  pisi("b/000", [["jedna-rijec", t.map((w, i) => (i === 450 ? "drukcije" : w))], ["pola", [...t.slice(0, 450), ...slucajan(77, 450)]], ["nastavak", [...t, ...slucajan(78, 200)]]]);
  const o = spojiIndekse(m, ["a/000", "b/000"], join(m, "veliki"));
  assert.deepEqual([o.ponovljenih, o.dokumenata], [1, 88]);
  const ormar = new Ormar(m), k = await ormar.kandidati(t.slice(100, 400).join(" "));
  assert.deepEqual((await Promise.all(k.filter((x) => x.pogodaka > 5).map(async (x) => (await ormar.dokument(x.dio, x.dokument)).url))).sort(), ["izvor", "nastavak", "pola"]);
  ormar.zatvori();
}));

test("kratki clanci po istom predlosku nisu ponavljanje", mapa((m) => {
  const predlozak = slucajan(6, 130), imena = slucajan(300, 200), p = new Pisac(join(m, "z")), razliciti = new Set<string>();
  for (const [i, ime] of imena.entries()) {
    const tekst = predlozak.map((w, j) => (j % 40 === 7 ? `mjesto${ime}` : w)).join(" ");
    p.dodaj({ url: `selo-${i}`, tekst }); razliciti.add(nizovi(tekst).map((x) => `${x.v}:${x.n}`).sort().join());
  }
  p.zavrsi();
  assert.ok(razliciti.size > 150);
  assert.equal(spojiIndekse(m, ["z"], join(m, "veliki")).dokumenata, razliciti.size);
}));

test("alat za arhivu iz pamcenja pravi dio koji pretraga cita, bez povucenih stranica i bez prepisivanja starog dijela", async () => {
  const m = mkdtempSync(join(tmpdir(), "u-ormar-")), baza = join(m, "p.sqlite"), p = new Pamcenje(baza);
  p.zapamti("https://a.example/1", "Vrtovi na krovovima gradskih kuca zadrzavaju kisnicu i hlade stanove u najtoplijem dijelu ljeta, pa ih grad potice.", "Vrtovi");
  p.zapamti("https://a.example/2", "Ribari na otoku popravljaju mreze zimi, kada bura danima ne dopusta izlazak brodova iz stare luke.");
  p.povuci("https://a.example/2"); p.zatvori();
  const alat = (...a: string[]) => spawnSync(process.execPath, [fileURLToPath(new URL("../alati/u-ormar.ts", import.meta.url)), ...a], { encoding: "utf8" }), dio = join(m, "ormar", "literatura", "000");
  assert.equal(alat(dio, "--pamcenje", baza).status, 0);
  assert.notEqual(alat(dio, "--pamcenje", baza).status, 0);
  const o = new Ormar(join(m, "ormar"));
  assert.deepEqual(o.opseg(), [{ zbirka: "literatura", dokumenata: 1 }]);
  rmSync(m, { recursive: true });
});
