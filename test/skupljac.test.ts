import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { cistaAdresa, glavniTekst, hrvatski, mojHost, pocetnaCijena, Red, skupi, smijeHost, zabranjuje } from "../src/agent/skupljac.ts";
import { HostOdbio, OdgovorGreska, RobotsZabranjuje } from "../src/uvoz/mreza.ts";
import { otisakAdrese, Poznato } from "../src/agent/poznato.ts";

const recenica = (t: string) => `Izmišljena priča o temi ${t} kaže da je stari mlin na rijeci radio sve do rata, ali se nakon toga više nije obnovio jer su mještani otišli za poslom. `;
const clanak = (t: string, jos = "") => `<html><head><title>${t}</title></head><body><nav>Izbornik koji se ponavlja</nav><p>${recenica(t).repeat(5)}</p>${jos}</body></html>`;
function svijet(stranice: Record<string, string | Error>) {
  const trazeno: string[] = [];
  return { trazeno, mreza: () => ({ dohvati: async (u: string) => { trazeno.push(u); const s = stranice[u]; if (s === undefined) throw new OdgovorGreska(404); if (s instanceof Error) throw s; return Buffer.from(s); } }) };
}

test("mapa stranica i poveznice pune bazu, a izbornik i strani jezik ne ulaze", async () => {
  const s = svijet({
    "https://a.hr/robots.txt": "User-agent: *\nSitemap: https://a.hr/mape.xml",
    "https://a.hr/mape.xml": "<sitemapindex><sitemap><loc>https://a.hr/m1.xml</loc></sitemap></sitemapindex>",
    "https://a.hr/m1.xml": "<urlset><url><loc>https://a.hr/jedan</loc></url><url><loc>https://a.hr/slika.jpg</loc></url></urlset>",
    "https://a.hr/": clanak("naslovnica", '<a href="/dva?utm_source=x#dio">dva</a><a href="https://b.hr/tri">b</a><a href="https://hrcak.srce.hr/1">h</a><a href="https://c.com/">c</a>'),
    "https://a.hr/jedan": clanak("jedan"), "https://a.hr/dva": `<p>${"This page is written in English and must not be stored here at all. ".repeat(12)}</p>`,
    "https://b.hr/": clanak("susjed"),
  });
  const red = new Red(), pamcenje = new Pamcenje(), o = { red, pamcenje, mreza: s.mreza, hostova: 2 };
  red.dodajHost("a.hr");
  assert.deepEqual(await skupi(o), { hostova: 2, spremljeno: 3, preskoceno: 1, gresaka: 0 });
  assert.deepEqual([red.stanje(), pamcenje.spremljena("https://a.hr/jedan")!.naslov], [{ "host gotov": 2, "adresa preskoceno": 1, "adresa spremljeno": 3 }, "jedan"]);
  assert.ok(!pamcenje.spremljena("https://a.hr/jedan")!.tekst.includes("Izbornik"));
  assert.ok(!s.trazeno.some((u) => /hrcak|c\.com|jpg/.test(u)));
  assert.equal(new Set(s.trazeno).size, s.trazeno.length, "nijedna adresa ne otvara se dvaput");
  const prije = s.trazeno.length;
  await skupi(o);
  assert.equal(s.trazeno.length, prije, "gotov host ne obilazi se ponovno");
});

test("host koji odbije ili pridrzi rudarenje teksta se napusta, a zabranjena stranica preskace", async () => {
  const s = svijet({
    "https://odbija.hr/": new HostOdbio("odbija.hr: 403", 403), "https://odbija.hr/drugo": clanak("x"),
    "https://pridrzano.hr/.well-known/tdmrep.json": '[{"location":"/","tdm-reservation":1}]', "https://pridrzano.hr/": clanak("x"),
    "https://djelomicno.hr/": clanak("x", '<a href="/ne">ne</a>'), "https://djelomicno.hr/ne": new RobotsZabranjuje("x"),
  });
  const red = new Red(), pamcenje = new Pamcenje();
  for (const h of ["odbija.hr", "pridrzano.hr", "djelomicno.hr"]) red.dodajHost(h);
  const n = await skupi({ red, pamcenje, mreza: s.mreza });
  assert.deepEqual([n.spremljeno, n.preskoceno, pamcenje.stanje().stranica], [1, 1, 1]);
  assert.deepEqual(red.razlozi().map((x) => x.host), ["odbija.hr", "pridrzano.hr"]);
  assert.equal(red.stanje()["host odbio"], 2);
});

test("host koji se ne javlja nije odbio, a proba se i s www", async () => {
  const s = svijet({ "https://mrtav.hr/.well-known/tdmrep.json": new HostOdbio("mrtav.hr", 599), "https://www.mrtav.hr/": clanak("x") }), red = new Red(), pamcenje = new Pamcenje();
  red.dodajHost("mrtav.hr");
  assert.equal((await skupi({ red, pamcenje, mreza: s.mreza })).spremljeno, 1);
  assert.deepEqual([red.stanje()["host kvar"], red.stanje()["host odbio"]], [1, undefined]);
});

test("granica po hostu daje sirinu, a prekinut posao nastavlja se gdje je stao", async () => {
  const s = svijet({ "https://a.hr/": clanak("0", [1, 2, 3].map((i) => `<a href="/${i}">x</a>`).join("")), "https://a.hr/1": clanak("1"), "https://a.hr/2": clanak("2"), "https://a.hr/3": clanak("3") });
  const red = new Red(), pamcenje = new Pamcenje();
  red.dodajHost("a.hr");
  assert.equal((await skupi({ red, pamcenje, mreza: s.mreza, hostova: 1, poHostu: 3 })).spremljeno, 4);
  assert.equal(s.trazeno.filter((u) => u.endsWith("robots.txt")).length, 1);
  assert.equal((await skupi({ red, pamcenje, mreza: s.mreza, rokMs: 0 })).spremljeno, 0);
});

test("host koji ne odgovori do roka vraca se u red i ne zadrzava posao", async () => {
  const red = new Red(), pamcenje = new Pamcenje(), pocetak = performance.now();
  red.dodajHost("spor.hr");
  await skupi({ red, pamcenje, mreza: () => ({ dohvati: () => new Promise(() => {}) }), rokMs: 100 });
  assert.ok(performance.now() - pocetak < 5_000);
  assert.equal(red.stanje()["host ceka"], 1);
});

test("kvar se moze ponoviti, odbijanje ne, a znak za stajanje prekida posao", async () => {
  const s = svijet({ "https://www.kvar.hr/.well-known/tdmrep.json": new HostOdbio("www.kvar.hr", 599), "https://odbija.hr/": new HostOdbio("odbija.hr: 403", 403) }), red = new Red(), pamcenje = new Pamcenje();
  for (const h of ["www.kvar.hr", "odbija.hr"]) red.dodajHost(h);
  await skupi({ red, pamcenje, mreza: s.mreza });
  red.ponoviKvar();
  assert.deepEqual([red.stanje()["host ceka"], red.stanje()["host odbio"]], [1, 1]);
  assert.equal((await skupi({ red, pamcenje, mreza: s.mreza, stani: () => true })).hostova, 0);
});

test("pomocna pravila", () => {
  assert.deepEqual(["www.hrt.hr", "hrcak.srce.hr", "repozitorij.ffzg.unizg.hr", "zir.nsk.hr", "www.forum.hr", "www.njuskalo.hr", "a.com"].map(smijeHost), [true, false, false, false, false, false, false]);
  assert.equal(cistaAdresa("http://a.hr/x?fbclid=1&id=2#s"), "https://a.hr/x?id=2");
  assert.deepEqual([cistaAdresa("https://a.hr/?a=1&b=2&c=3"), cistaAdresa("mailto:a@a.hr"), cistaAdresa("/x", "https://a.hr/y")], [undefined, undefined, "https://a.hr/x"]);
  assert.ok(hrvatski(recenica("x"))); assert.ok(!hrvatski("The mill on the river worked until the war and was never rebuilt."));
  assert.ok(zabranjuje('<meta name="robots" content="noindex, follow">')); assert.ok(zabranjuje('<meta content="1" name="tdm-reservation">')); assert.ok(!zabranjuje('<meta name="robots" content="index, follow">'));
  assert.ok(hrvatski(`${"Izbornik Poslovanje Statistika Kontakt Arhiva ".repeat(20)} ${recenica("x")}`), "velik izbornik ne skriva hrvatski tekst");
  assert.equal(glavniTekst('<ul><li><a href="/">Kontakt</a></li><li class="x"><a href="/2"><span>Arhiva</span></a></li></ul><li><a href="/3">Mlin</a> radi od jutra.</li>'), "Mlin radi od jutra.");
  assert.equal(glavniTekst("<header>a</header><p>b</p><footer>c</footer>"), "b");
});

test("petlje i trgovine ne dobiju zahtjev, ni kad su vec u redu", () => {
  assert.deepEqual(["https://a.hr/cjenik/cjenik/cjenik/privatnost", `https://a.hr/${"a/b/c/d/e/f/g/h/i/j/k/l/m".replace(/\w/g, (x) => x + x)}`, "https://a.hr/product/kabel", "https://a.hr/kosarica"].map((u) => cistaAdresa(u)), [undefined, undefined, undefined, undefined]);
  assert.equal(cistaAdresa("https://a.hr/vijesti/2026/vijesti/x"), "https://a.hr/vijesti/2026/vijesti/x");
});

test("vazni hostovi dolaze prvi i cesce, a host s malo teksta posljednji", async () => {
  assert.deepEqual(["www.ffzg.unizg.hr", "vlada.gov.hr", "www.enciklopedija.hr", "autoklub.hr", "mojazakon.hr"].map(pocetnaCijena), [0.2, 0.2, 0.2, 1, 1]);
  const red = new Red(), redom = (n: number) => Array.from({ length: n }, () => { const h = red.uzmiHost()!.host; red.vrati(h, "ceka"); return h; });
  for (const h of ["aa.hr", "bb.hr", "www.unizg.hr"]) red.dodajHost(h);
  assert.deepEqual(redom(5), Array(5).fill("www.unizg.hr"), "vazan host dobije pet obilazaka prije prvog obicnog");
  red.ocijeni("aa.hr", 200, 200 * 40); red.ocijeni("bb.hr", 200, 200 * 500); red.ocijeni("www.unizg.hr", 200, 0);
  const jos = redom(8);
  assert.ok(jos.filter((h) => h === "bb.hr").length > 1 && !jos.includes("aa.hr") && jos.includes("www.unizg.hr"));
});

test("red iz ranije inacice zadrzi napredak i dobije cijene", () => {
  const mapa = mkdtempSync(join(tmpdir(), "red-"));
  try {
    const put = join(mapa, "r.sqlite"), b = new DatabaseSync(put);
    b.exec(`CREATE TABLE host (host TEXT PRIMARY KEY, stanje TEXT NOT NULL DEFAULT 'ceka', razlog TEXT, spremljeno INTEGER NOT NULL DEFAULT 0, obilazaka INTEGER NOT NULL DEFAULT 0) STRICT, WITHOUT ROWID;
      INSERT INTO host (host, spremljeno, obilazaka) VALUES ('a.hr', 7, 1), ('www.hazu.hr', 9, 2);`);
    b.close();
    for (let i = 0; i < 2; i++) { const red = new Red(put); assert.equal(red.stanje()["host ceka"], 2); assert.equal(red.uzmiHost()!.host, "www.hazu.hr"); red.zatvori(); }
  } finally { rmSync(mapa, { recursive: true }); }
});
test("stranica koju vec imamo ne dobije zahtjev, a naslovnica i nove poveznice da", async () => {
  const s = svijet({ "https://a.hr/": clanak("naslovnica", '<a href="/staro/">s</a><a href="/novo">n</a>'), "https://a.hr/staro": clanak("staro"), "https://a.hr/novo": clanak("novo") });
  const poznato = Poznato.za(100);
  for (const u of ["http://www.a.hr/staro", "https://a.hr/"]) poznato.dodaj(otisakAdrese(u));
  const red = new Red(":memory:", { poznato });
  red.dodajHost("a.hr");
  assert.equal((await skupi({ red, pamcenje: new Pamcenje(), mreza: s.mreza, hostova: 1 })).spremljeno, 2);
  assert.ok(!s.trazeno.some((u) => u.includes("staro")));
  red.zatvori();
});
test("popis poznatih adresa rijetko pogrijesi, i samo u jednom smjeru", () => {
  const p = Poznato.za(5_000), u = (x: string, i: number) => `https://a.hr/${x}/${i}`;
  for (let i = 0; i < 5_000; i++) p.dodaj(otisakAdrese(u("ima", i)));
  let promasaja = 0, laznih = 0;
  for (let i = 0; i < 5_000; i++) { if (!p.ima(u("ima", i))) promasaja++; if (p.ima(u("nema", i))) laznih++; }
  assert.equal(promasaja, 0);
  assert.ok(laznih < 100, String(laznih));
});
test("procesi dijele hostove bez preklapanja, a popis nosi ocjenu", async () => {
  const hostovi = Array.from({ length: 60 }, (_, i) => `h${i}.hr`), dijelovi = [0, 1, 2].map((redni) => ({ redni, od: 3 }));
  for (const h of hostovi) assert.deepEqual([dijelovi.filter((d) => mojHost(h, d)).length, dijelovi.filter((d) => mojHost(h, d)).map((d) => d.redni)], [1, dijelovi.filter((d) => mojHost(`www.${h}`, d)).map((d) => d.redni)]);
  const redovi = dijelovi.map((dio) => new Red(":memory:", { dio }));
  for (const r of redovi) r.dodajPopis(`# popis\n${hostovi.join("\n")}\n`);
  assert.deepEqual([redovi.reduce((a, r) => a + r.stanje()["host ceka"], 0), redovi.every((r) => r.stanje()["host ceka"] > 5)], [60, true]);
  const red = new Red();
  red.dodajPopis("slab.hr slab\nobican.hr\ndobar.hr sadrzajan\nwww.gov.hr slab\n");
  assert.deepEqual(Array.from({ length: 4 }, () => red.uzmiHost()?.host), ["www.gov.hr", "dobar.hr", "obican.hr", "slab.hr"]);
  for (const r of [...redovi, red]) r.zatvori();
});
test("popis stranica puni red, ali zabrana hosta vrijedi i za njega", async () => {
  const s = svijet({ "https://a.hr/": clanak("naslovnica"), "https://a.hr/x": clanak("x"), "https://b.hr/.well-known/tdmrep.json": '[{"location":"/","tdm-reservation":1}]', "https://b.hr/y": clanak("y") });
  const red = new Red();
  assert.equal(red.dodajAdrese(["http://a.hr/x", "https://a.hr/x", "https://a.hr/", "https://b.hr/y", "https://c.com/z", ""]), 2);
  assert.equal((await skupi({ red, pamcenje: new Pamcenje(), mreza: s.mreza, hostova: 1 })).spremljeno, 2);
  assert.ok(!s.trazeno.includes("https://b.hr/y"));
  red.zatvori();
});
