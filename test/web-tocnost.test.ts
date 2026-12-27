import assert from "node:assert/strict";
import { test } from "node:test";
import { CISTIH_RADOVA, hrvatski, istaAdresa, istiNiz, IZVORA_PO_VRSTI, izmijeni, RADOVA_S_ODLOMCIMA, slozi, VRSTE_IZVORA, zapisHrcka, type Izvor } from "../bench/mjere/web.ts";
import { pripremiUpiteZaFraze } from "../src/javni.ts";
import { BravePretraga, PretragaStala, skrati } from "../src/pretraga-brave.ts";

const SLOVA = "abcdefghijklmnoprstuvz";
const rijec = (n: number) => "x" + [n % 22, Math.floor(n / 22) % 22, Math.floor(n / 484) % 22].map((i) => SLOVA[i]).join("");
const izvori: Izvor[] = VRSTE_IZVORA.flatMap((vrsta, v) => Array.from({ length: IZVORA_PO_VRSTI }, (_, i) => ({
  id: `${vrsta}-${i}`, vrsta, adrese: [`https://primjer.hr/${vrsta}/${i}`],
  tekst: Array.from({ length: 6 }, (_, r) => "Tekst " + Array.from({ length: 15 }, (_, k) => rijec(v * 2000 + i * 100 + r * 15 + k)).join(" ") + ".").join(" "),
})));

test("radovi su ravnomjerni, ponovljivi i imaju ciste kontrole", () => {
  const r = slozi(izvori);
  assert.equal(r.length, RADOVA_S_ODLOMCIMA + CISTIH_RADOVA);
  assert.equal(r.filter((x) => x.odlomci.length === 0).length, CISTIH_RADOVA);
  const broj = new Map<string, number>();
  for (const o of r.flatMap((x) => x.odlomci)) broj.set(`${o.vrsta}/${o.preinaka}`, (broj.get(`${o.vrsta}/${o.preinaka}`) ?? 0) + 1);
  assert.deepEqual([...broj.values()], Array(12).fill(6));
  assert.equal(new Set(r.flatMap((x) => x.odlomci.map((o) => o.izvor))).size, 72);
  assert.deepEqual(slozi(izvori), r);
  for (const x of r) for (const o of x.odlomci) assert.ok(x.tekst.includes(o.tekst));
});

test("premalo izvora je greska, ne manji uzorak", () => {
  assert.throws(() => slozi(izvori.filter((i) => i.vrsta !== "wikipedija")), /premalo izvora/);
});

test("sa sest izvora svaki daje tri razlicite preinake", () => {
  const malo = izvori.filter((i) => i.vrsta !== "wikipedija" || Number(i.id.split("-")[1]) < 6);
  const w = slozi(malo).flatMap((r) => r.odlomci).filter((o) => o.vrsta === "wikipedija").map((o) => `${o.izvor}/${o.preinaka}`);
  assert.equal(w.length, 18);
  assert.equal(new Set(w).size, 18);
});

test("izmijenjen odlomak nema osam istih rijeci zaredom", () => {
  const t = izvori[0].tekst;
  assert.ok(istiNiz(t, t));
  assert.ok(!istiNiz(izmijeni(t), t));
});

test("adresa se prepoznaje na mobilnoj i engleskoj inacici", () => {
  assert.ok(istaAdresa("https://hr.m.wikipedia.org/wiki/Stari_Grad", "https://hr.wikipedia.org/wiki/Stari%20Grad"));
  assert.ok(istaAdresa("https://hrcak.srce.hr/en/123", "https://hrcak.srce.hr/123"));
  assert.ok(istaAdresa("https://narodne-novine.nn.hr/eli/sluzbeni/2022/1/4", "https://narodne-novine.nn.hr/clanci/sluzbeni/2022_01_1_4.html"));
  assert.ok(!istaAdresa("https://narodne-novine.nn.hr/eli/sluzbeni/2022/1/40", "https://narodne-novine.nn.hr/clanci/sluzbeni/2022_01_1_4.html"));
  assert.ok(!istaAdresa("https://hrcak.srce.hr/1234", "https://hrcak.srce.hr/123"));
});

test("jezik izvora", () => {
  assert.ok(hrvatski("Grad je na rijeci koja se ulijeva u more, a ljudi su od davnine za život koristili polja i šume. ".repeat(3)));
  assert.ok(!hrvatski("The city is on the river and people have used the fields for a very long time indeed. ".repeat(4)));
});

test("skracen upit zadrzava zatvorene navodnike", () => {
  const u = skrati(`"${"dugarijec ".repeat(60)}"`);
  assert.ok(u.length <= 400 && u.startsWith('"') && u.endsWith('"'));
  assert.equal(skrati("a b"), "a b");
  for (const { upit } of pripremiUpiteZaFraze(slozi(izvori)[0].tekst)) assert.ok(skrati(upit).length <= 400);
});

const odgovor = (status: number, j: unknown = {}) => new Response(JSON.stringify(j), { status });
test("Hrcak: stranica clanka daje zapis i datoteke, tudja poveznica ne", () => {
  const s = '<a href="https://hrcak.srce.hr/11">drugi rad</a><a href="https://hrcak.srce.hr/22">https://hrcak.srce.hr/22</a> <meta content="https://hrcak.srce.hr/file/33"/><a href="https://hrcak.srce.hr/file/33">';
  assert.deepEqual(zapisHrcka(s), { zapis: "22", datoteke: ["https://hrcak.srce.hr/file/33"] });
  assert.equal(zapisHrcka("<html></html>").zapis, "");
});

test("Brave: rezultat, ponovljen pokusaj i tvrda granica zahtjeva", async () => {
  const niz = [odgovor(429), odgovor(200, { web: { results: [{ title: "N", url: "https://a.hr/1", description: "d", extra_snippets: ["e"] }] } })];
  const b = new BravePretraga({ najviseZahtjeva: 2, fetch: async () => niz.shift()!, cekaj: async () => {} });
  assert.deepEqual(await b.trazi("x"), [{ naslov: "N", poveznica: "https://a.hr/1", sazetak: "d\ne" }]);
  assert.equal(b.zahtjeva, 2);
  await assert.rejects(b.trazi("y"), PretragaStala);
});

test("Brave: odbijen kljuc zaustavlja pretragu", async () => {
  const b = new BravePretraga({ najviseZahtjeva: 5, fetch: async () => odgovor(401), cekaj: async () => {} });
  await assert.rejects(b.trazi("x"), PretragaStala);
  assert.equal(b.zahtjeva, 1);
});
