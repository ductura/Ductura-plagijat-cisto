// Rezervna kopija iz javne arhive, verzije i uklonjene stranice, kratka pokrivena podudaranja i uredni radovi.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { SKUPINE, uredniRadovi } from "../bench/mjere/uredni.ts";
import { Arhiva, ArhivaOdbila, kljucArhive, type Raspon } from "../src/agent/arhiva.ts";
import { Citac } from "../src/agent/citac.ts";
import { istrazi } from "../src/agent/istraga.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { HostOdbio, OdgovorGreska, PristojnaMreza, RobotsZabranjuje } from "../src/uvoz/mreza.ts";

const A = "Stari kameni most spajao je dvije obale rijeke puna tri stoljeća, sve dok ga proljetna bujica nije odnijela zajedno s mlinom i drvenom kapelicom.";
const B = "Pčelari s otoka bilježe datume cvatnje kadulje u male bilježnice koje se nasljeđuju s koljena na koljeno već gotovo dva stoljeća bez prekida.";

/** Arhiva u memoriji: imenik od `n` adresa u blokovima po 50, kao pravi, samo manji. */
function laznaArhiva(stranice: Record<string, { status?: string; tijelo: string; truncated?: string }[]>, n = 20_000) {
  const redci: [string, object][] = [], datoteke = new Map<string, Buffer>();
  let warc = Buffer.alloc(0);
  for (let i = 0; i < n; i++) redci.push([`hr,primjer)/popuna/${String(i).padStart(6, "0")} 20261201000000`, { status: "404" }]);
  for (const [url, snimke] of Object.entries(stranice)) snimke.forEach((s, k) => {
    const tijelo = Buffer.from(s.tijelo), http = Buffer.concat([Buffer.from("HTTP/1.1 200 OK\r\ncontent-type: text/html\r\n\r\n"), tijelo]);
    const z = gzipSync(Buffer.concat([Buffer.from(`WARC/1.0\r\nWARC-Type: response\r\nContent-Length: ${http.length}\r\n\r\n`), http, Buffer.from("\r\n\r\n")]));
    redci.push([`${kljucArhive(url)} 202612${String(k + 10)}120000`, { url, languages: "hrv,eng", status: s.status ?? "200", filename: "w.gz", offset: String(warc.length), length: String(z.length), ...(s.truncated && { truncated: s.truncated }) }]);
    warc = Buffer.concat([warc, z]);
  });
  redci.sort((x, y) => x[0] < y[0] ? -1 : 1);
  let cdx = Buffer.alloc(0), imenik = "";
  for (let i = 0; i < redci.length; i += 50) {
    const z = gzipSync(redci.slice(i, i + 50).map(([k, j]) => `${k} ${JSON.stringify(j)}\n`).join(""));
    imenik += `${redci[i][0]}\tcdx-0.gz\t${cdx.length}\t${z.length}\t${i / 50 + 1}\n`;
    cdx = Buffer.concat([cdx, z]);
  }
  const m = "cc-index/collections/CC-MAIN-2026-51/indexes/";
  datoteke.set("cc-index/collections/index.html", Buffer.from("CC-MAIN-2026-51")).set(`${m}cluster.idx`, Buffer.from(imenik)).set(`${m}cdx-0.gz`, cdx).set("w.gz", warc);
  const zvano: string[] = [];
  const raspon: Raspon = async (put, od = 0, duljina = Infinity) => { zvano.push(put); const d = datoteke.get(put)!; return { bajtovi: d.subarray(od, od + duljina), ukupno: d.length }; };
  return { arhiva: new Arhiva(raspon, 0), zvano };
}

test("arhiva: popis hrvatskih adresa jedne domene u malo zahtjeva, bez susjednih domena i neuspjelih snimki", async () => {
  const hr = Array.from({ length: 170 }, (_, i) => `https://novi${String(i).padStart(3, "0")}.hr/tekst`);
  const { arhiva, zvano } = laznaArhiva(Object.fromEntries([...hr, "https://prvi.hq/", "https://zadnji.hu/", "https://x.hr-a/"].map((u) => [u, [{ tijelo: "x" }]]).concat([["https://nema.hr/", [{ tijelo: "x", status: "404" }]]])), 3_000);
  const [izdanje] = await arhiva.izdanja(), nadeno: string[] = [];
  zvano.length = 0;
  for await (const l of arhiva.adrese(izdanje, "hr", 4_000)) nadeno.push(...l);
  assert.deepEqual(nadeno.sort(), hr);
  assert.ok(zvano.length < 25, String(zvano.length));
});
test("arhiva: zadnja cijela snimka tocno te adrese, i kad pada na rub bloka", async () => {
  const stranice = { "https://www.Primjer.hr/Popuna/000050/": [{ tijelo: "stara" }, { tijelo: "nova č" }, { tijelo: "404", status: "404" }, { tijelo: "pola", truncated: "length" }], "https://zadnji.zz/": [{ tijelo: "kraj" }], "https://prvi.aa/x?b=2&a=1": [{ tijelo: "početak" }] };
  const { arhiva } = laznaArhiva(stranice), tekst = async (u: string) => { const s = await arhiva.dohvati(u); return s && [Buffer.from(s.bajtovi).toString(), s.snimljeno]; };
  assert.deepEqual(await tekst("https://primjer.hr/popuna/000050"), ["nova č", "2026-12-11"]);
  assert.deepEqual(await tekst("https://zadnji.zz/"), ["kraj", "2026-12-10"]);
  assert.deepEqual(await tekst("https://prvi.aa/x?a=1&b=2"), ["početak", "2026-12-10"]);
  assert.equal(await tekst("https://primjer.hr/nema"), undefined);
  assert.equal(await tekst("https://0.example/"), undefined);
  assert.equal(await tekst("https://primjer.hr/popuna/000051"), undefined, "snimka greske nije kopija");
});

test("arhiva: velik imenik trazi se binarno, a nakon odbijanja vise se ne pita", async () => {
  const { arhiva, zvano } = laznaArhiva({ "https://primjer.hr/zz": [{ tijelo: "x" }] }, 400_000);
  assert.ok(await arhiva.dohvati("https://primjer.hr/zz"));
  assert.ok(zvano.length <= 8, `${zvano.length} zahtjeva`);
  let n = 0;
  const odbija = new Arhiva(async () => { n++; throw new ArhivaOdbila("403"); }, 0);
  for (let i = 0; i < 3; i++) await assert.rejects(odbija.dohvati("https://a.example/"), ArhivaOdbila);
  assert.equal(n, 1);
});

test("arhiva sluzi samo za nestalu stranicu, nikad za zaobilazenje odbijanja", async () => {
  let pitano = 0;
  const arhiva = { dohvati: async () => { pitano++; return { bajtovi: Buffer.from(`<title>Most</title><p>${A}</p>`), snimljeno: "2026-12-08" }; } };
  const c = (g: unknown) => new Citac(() => ({ dohvati: async () => { throw g; } }), arhiva);
  for (const g of [new HostOdbio("a: 403", 403), new HostOdbio("a: 429", 429), new HostOdbio("a"), new RobotsZabranjuje("a"), new OdgovorGreska(400), new Error("neprocitljivo")]) await assert.rejects(c(g).tekst("https://a.example/"));
  assert.equal(pitano, 0);
  for (const g of [new OdgovorGreska(404), new OdgovorGreska(410), new HostOdbio("a: 503", 503), new TypeError("fetch failed")]) {
    const x = c(g);
    assert.ok((await x.tekst("https://a.example/")).includes(A));
    assert.equal(x.naslovi.get("https://a.example/"), "Most (javna arhiva Common Crawl, snimka od 8. 12. 2026.)");
  }
});

test("mreza razlikuje posluzitelj koji ne radi od posluzitelja koji odbija", async () => {
  const status = async (robots: () => Response) => {
    const m = new PristojnaMreza({ fetch: async () => robots(), sada: () => 0, cekaj: async () => {} });
    await m.dohvati("https://a.hr/1").catch(() => {});
    return m.dohvati("https://a.hr/2").then(() => null, (g) => (g as HostOdbio).status);
  };
  assert.equal(await status(() => new Response("", { status: 403 })), 403);
  assert.equal(await status(() => new Response("", { status: 502 })), 502);
  assert.equal(await status(() => { throw new TypeError("fetch failed"); }), 599);
});

test("pamcenje biljezi verzije, a uklonjena stranica vise nije kandidat dok se ne vrati", async () => {
  let sada = 100;
  const p = new Pamcenje(":memory:", { sada: () => sada }), u = "https://a.example/";
  p.zapamti(u, A); sada = 200; p.zapamti(u, A); sada = 300; p.zapamti(u, B);
  assert.deepEqual(p.povijest(u), { verzije: [{ od: 100, do: 200, rijeci: A.split(" ").length }], povuceno: null });
  sada = 400;
  const r = await istrazi(B, { pamcenje: p, osvjezi: () => true, otvori: async () => { throw new OdgovorGreska(404); } });
  assert.deepEqual(r.nalazi, []);
  assert.equal(p.povijest(u)!.povuceno, 400);
  assert.deepEqual([p.kandidati(B), p.stanje().otisaka], [[], 0]);
  sada = 500; p.povuci(u);
  assert.equal(p.povijest(u)!.povuceno, 400, "vrijedi prvi datum");
  p.zapamti(u, B);
  assert.equal(p.kandidati(B).length, 1);
  assert.deepEqual([p.povijest(u)!.povuceno, p.povijest(u)!.verzije.length], [null, 1]);
  assert.equal(p.povijest("https://nema.example/"), undefined);
});

test("odbijena stranica ne brise se iz pamcenja", async () => {
  const p = new Pamcenje();
  p.zapamti("https://a.example/", A);
  await istrazi(A, { pamcenje: p, otvori: async () => { throw new HostOdbio("a: 403", 403); } });
  assert.equal(p.kandidati(A).length, 1);
});

test("datoteka pamcenja iz ranije inacice i dalje radi", () => {
  const mapa = mkdtempSync(join(tmpdir(), "pamcenje-")), put = join(mapa, "p.sqlite");
  try {
    const b = new DatabaseSync(put);
    b.exec("CREATE TABLE stranica (id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, zbroj BLOB NOT NULL, rijeci INTEGER NOT NULL, vidjeno INTEGER NOT NULL, tekst BLOB) STRICT; INSERT INTO stranica VALUES (1, 'https://a.example/', x'00', 5, 70, NULL)");
    b.close();
    const p = new Pamcenje(put, { sada: () => 90 });
    p.zapamti("https://a.example/", A);
    assert.deepEqual(p.povijest("https://a.example/"), { verzije: [{ od: 70, do: 70, rijeci: 5 }], povuceno: null });
    p.zatvori();
  } finally { rmSync(mapa, { recursive: true }); }
});

test("kratko podudaranje pokriveno duljim izostavlja se, a postotak i iskljucivanje ostaju tocni", () => {
  const kratko = A.split(" ").slice(3, 13).join(" "), izvor = (id: string, tekst: string) => ({ id, vrsta: "izvor" as const, tekst });
  const dugi = izvor("dugi", A), kratki = izvor("kratki", `Drugi tekst o nečemu trećem, ${kratko} i onda opet nešto svoje.`), z = new ZbirkaUMemoriji([dugi, kratki]);
  const svi = provjeriPodudarnost(A, z), manje = provjeriPodudarnost(A, z, { bezPokrivenih: true });
  assert.deepEqual([svi.izvori.length, svi.pokrivenih], [2, undefined]);
  assert.deepEqual([manje.izvori.map((i) => i.izvorId), manje.pokrivenih], [["dugi"], 1]);
  assert.deepEqual([manje.postotak, manje.podudarneRijeci, manje.poKategoriji], [svi.postotak, svi.podudarneRijeci, svi.poKategoriji]);
  assert.equal(provjeriPodudarnost(A, new ZbirkaUMemoriji([kratki]), { bezPokrivenih: true }).izvori.length, 1, "bez duljeg se kratko opet vidi");
  // Isto podudaranje u dva izvora nitko ne pokriva: oba ostaju.
  assert.equal(provjeriPodudarnost(A, new ZbirkaUMemoriji([dugi, izvor("kopija", A)]), { bezPokrivenih: true }).izvori.length, 2);
  // Djelomicno pokriveno ostaje.
  const r = `${A} ${B}`, rub = r.split(" ").slice(18, 28).join(" ");
  assert.equal(provjeriPodudarnost(r, new ZbirkaUMemoriji([dugi, izvor("rub", rub)]), { bezPokrivenih: true }).izvori.length, 2);
});

test("180 urednih radova: nijedna lazna uzbuna, a isti nenavedeni tekst se nadje", () => {
  const S = "abcdefghij", rijec = (n: number) => "x" + [...String(n)].map((c) => S[Number(c)]).join("");
  // Izmisljene rijeci: izvor nema nista zajednicko s radovima osim citata i zavrsne odredbe.
  const izvori = Array.from({ length: 12 }, (_, i) => `${Array.from({ length: 8 }, (_, k) => `Tekst ${Array.from({ length: 15 }, (_, j) => rijec(1000 + i * 200 + k * 20 + j)).join(" ")}.`).join(" ")} Ovaj Pravilnik stupa na snagu osmoga dana od dana objave u »Narodnim novinama«.`);
  const zbirka = new ZbirkaUMemoriji(izvori.map((tekst, i) => ({ id: String(i), vrsta: "izvor", tekst }))), radovi = uredniRadovi(izvori);
  assert.deepEqual(SKUPINE.map((s) => radovi.filter((r) => r.skupina === s).length), [60, 60, 60]);
  assert.equal(new Set(radovi.map((r) => r.tekst)).size, 180);
  const nalazi = (t: string) => provjeriPodudarnost(t, zbirka).podudaranja;
  let citata = 0;
  for (const r of radovi) for (const p of nalazi(r.tekst)) {
    if (p.kategorija === "correctly-cited") citata++;
    else assert.fail(`${r.id}: ${r.tekst.slice(p.pocetak, p.kraj)}`);
  }
  assert.ok(citata >= 50, `${citata}`);
  const bez = radovi.filter((r) => r.skupina === "citat").map((r) => r.tekst.replace(/Autor navodi: „|” \(Horvat[^)]*\)/g, ""));
  assert.ok(bez.filter((t) => nalazi(t).some((p) => p.kategorija === "uncited")).length >= 50);
});

test("preusmjeren robots.txt nije zabrana, ali se njegova pravila postuju", async () => {
  const zvano: string[] = [], mreza = (cilj: string, pravila: Response) => new PristojnaMreza({ sada: () => 0, cekaj: async () => {}, fetch: async (u) => { zvano.push(u);
    return u === "https://a.hr/robots.txt" ? new Response(null, { status: 301, headers: { location: cilj } }) : u.endsWith("/robots.txt") ? pravila : new Response("ok"); } });
  assert.equal(Buffer.from(await mreza("https://www.a.hr/robots.txt", new Response("", { status: 404 })).dohvati("https://a.hr/1")).toString(), "ok");
  await assert.rejects(mreza("https://www.a.hr/robots.txt", new Response("User-agent: *\nDisallow: /1")).dohvati("https://a.hr/1"), RobotsZabranjuje);
  await assert.rejects(mreza("https://www.a.hr/robots.txt", new Response("", { status: 403 })).dohvati("https://a.hr/1"), HostOdbio);
  await assert.rejects(mreza("http://www.a.hr/robots.txt", new Response("")).dohvati("https://a.hr/1"), HostOdbio);
  zvano.length = 0;
  await assert.rejects(mreza("https://a.hr/robots.txt", new Response("")).dohvati("https://a.hr/1"), HostOdbio);
  assert.equal(zvano.length, 6, "krug preusmjeravanja staje");
});
