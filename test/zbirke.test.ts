import assert from "node:assert/strict";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { bajtovi, izVertikale, izZnanja, retci, sWeba, uveziTok } from "../alati/uvezi-zbirku.ts";
import { nizovi } from "../src/zbirke/indeks.ts";
import { Ormar, Pisac } from "../src/zbirke/ormar.ts";

const SLOGOVI = "ka lo mi re tu ve za bo di fe gu ha ne po ri su to vu ze pla kro sti dra gle".split(" ");
function slucajan(sjeme: number, n: number): string[] {
  let s = sjeme;
  const sl = (m: number) => (s = (Math.imul(s, 1_103_515_245) + 12_345) >>> 1) % m;
  return Array.from({ length: n }, () => Array.from({ length: 3 }, () => SLOGOVI[sl(SLOGOVI.length)]).join(""));
}
const mapa = (radi: (m: string) => void | Promise<void>) => async () => { const m = mkdtempSync(join(tmpdir(), "ormar-")); try { await radi(m); } finally { rmSync(m, { recursive: true, force: true }); } };

test("ormar nalazi izvor doslovnog i izmijenjenog odlomka i vraca cijeli dokument", mapa((m) => {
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
    const k = o.kandidati(rad)[0], d = o.dokument(k.dio, k.dokument);
    assert.equal(d.url, `https://primjer.hr/${i}`);
    assert.equal(d.tekst, tekstovi[i].join(" "));
  }
  // Zapis nosi samo dio otiska, pa se poneki slucajan par ne moze iskljuciti; preuzet odlomak ima ih puno vise.
  assert.ok(o.kandidati(slucajan(777_777, 500).join(" ")).every((k) => k.pogodaka <= 3));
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
  const k = o.kandidati(slucajan(65, 120).slice(20, 100).join(" "))[0];
  assert.equal(o.dokument(k.dio, k.dokument).url, "https://primjer.hr/64");
  o.zatvori();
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
