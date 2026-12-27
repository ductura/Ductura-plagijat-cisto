import assert from "node:assert/strict";
import { test } from "node:test";
import { izracunaj, jednakePostavke, prebaci, PREDLOSCI, primijeniPostavke, ZADANO } from "../prikaz/postavke.js";
import { opisPostavki, POSTAVKE } from "../prikaz/tekstovi.js";
import { spremiKopije } from "../src/agent/kopije.ts";
import { podaciIzvjestaja, vrstaIzvora } from "../src/agent/izvjestaj.ts";
import { readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DUGO = "Vrtovi uz stari nasip nastali su kad je grad zatrpao drugi rukavac i ostavio usku traku plodne zemlje bez vlasnika i bez puta.";
const KRATKO = "Korisnici dijele alat, vodu i dogovor o čuvanju zajedničke ograde.";
const CITAT = "Zajednički posao drži susjede na okupu dulje nego bilo koji potpisani pravilnik.";
const PROPIS = "Korisnik vrta dužan je održavati put uz svoju parcelu i očistiti ga do kraja studenoga svake godine.";
const STAVKA = "Marović, I. (2019). Gradski vrtovi kao mjesto učenja i susreta. Prostor i zajednica, 12(3), 44-61.";
const RAD = `Ovaj ogledni tekst govori o vrtovima na rubu izmišljena grada. ${DUGO}

Poslije toga autor opisuje svoj obilazak u proljeće. ${KRATKO} Zapisao je i što je čuo od susjeda.

„${CITAT}” (Marović, 2019, str. 12). Na kraju dolazi vlastiti zaključak o dogovoru. ${PROPIS} Time se rad zatvara.

Literatura
${STAVKA}
Horvat, A. (2020). Voda u gradu. Nakladnik.
`;
const IZVORI = [
  { url: "https://hrcak.srce.hr/1", tekst: `Drugi uvod o nečem trećem. ${DUGO} ${CITAT} Kraj članka.` },
  { url: "https://vrtovi.example/a", tekst: `Naslovnica udruge. ${KRATKO} Dođite na radionicu.` },
  { url: "https://propisi.example/b", tekst: `Odluka vijeća. ${PROPIS} Stupa na snagu danas.` },
  { url: "https://popis.example/c", tekst: `Čitali smo sljedeće. ${STAVKA} I još ponešto.` },
];
const a = RAD.indexOf(PROPIS), podaci = () => podaciIzvjestaja(RAD, IZVORI, "1. 1. 2026.", undefined, undefined, undefined, undefined, [{ vrsta: "propis", pocetak: a, kraj: a + PROPIS.length }]);
const x = podaci(), uz = (s: object) => primijeniPostavke(x, { ...ZADANO, ...s }), odlomci = (y: any) => y.izvjestaj.podudaranja.map((p: any) => RAD.slice(p.pocetak, p.kraj).slice(0, 9));

test("zadane postavke daju isti postotak kao provjera", () => {
  const n = izracunaj(x, ZADANO);
  assert.equal(primijeniPostavke(x, ZADANO), x);
  assert.deepEqual([n.postotak, n.podudarne, n.brojene, n.poKategoriji], [x.izvjestaj.postotak, x.izvjestaj.podudarneRijeci, x.izvjestaj.brojeneRijeci, x.izvjestaj.poKategoriji]);
  assert.ok(n.postotak! > 0);
});
test("propis i popis literature ulaze tek kad se ukljuce, i u nazivnik", () => {
  assert.ok(!odlomci(x).includes(PROPIS.slice(0, 9)));
  const p = uz({ dijelovi: ["propis"] }), l = uz({ dijelovi: ["literatura"] });
  assert.ok(odlomci(p).includes(PROPIS.slice(0, 9)));
  assert.ok(p.izvjestaj.podudarneRijeci > x.izvjestaj.podudarneRijeci && p.izvjestaj.brojeneRijeci > x.izvjestaj.brojeneRijeci);
  assert.equal(l.izvjestaj.podudaranja.filter((n: any) => n.kategorija === "u-popisu").length, 1);
  assert.equal(l.izvjestaj.izuzeto.literatura, 0);
  assert.ok(l.izvjestaj.brojeneRijeci > x.izvjestaj.brojeneRijeci && l.izvori.some((i: any) => i.poveznica === IZVORI[3].url));
});
test("uredan citat se vidi uvijek, a broji samo kad se trazi", () => {
  const c = uz({ kategorije: [...ZADANO.kategorije, "correctly-cited"] });
  assert.equal(c.izvjestaj.podudaranja.length, x.izvjestaj.podudaranja.length);
  assert.equal(c.izvjestaj.podudarneRijeci - x.izvjestaj.podudarneRijeci, x.izvjestaj.poKategoriji["correctly-cited"]);
  assert.ok(uz({ kategorije: [] }).izvjestaj.postotak === 0);
});
test("dulji prag i mali izvori izostavljaju kratko podudaranje, a vrsta izvora svoje", () => {
  assert.ok(odlomci(x).includes(KRATKO.slice(0, 9)));
  assert.ok(!odlomci(uz({ najmanje: 15 })).includes(KRATKO.slice(0, 9)));
  assert.ok(odlomci(uz({ najmanje: 15 })).includes(DUGO.slice(0, 9)));
  assert.deepEqual(uz({ najmanjiIzvor: 15 }).izvori.map((i: any) => i.poveznica), [IZVORI[0].url]);
  assert.deepEqual(uz({ bezVrsta: ["stranica"] }).izvori.map((i: any) => i.poveznica), [IZVORI[0].url]);
  assert.deepEqual(["https://doi.org/10.1/a", "https://repozitorij.ustanova.hr/1", "https://vijesti.example/doi.org"].map(vrstaIzvora), ["rad", "rad", "stranica"]);
});
test("strozi predlozak nikad ne daje vise od blazeg, a opis kaze sto je promijenjeno", () => {
  const p = (s: object) => izracunaj(x, s as typeof ZADANO).podudarne;
  assert.ok(p(PREDLOSCI.dulji) <= p(ZADANO) && p(ZADANO) <= p(PREDLOSCI.sve));
  assert.equal(opisPostavki(ZADANO, ZADANO), "");
  assert.equal(opisPostavki({ ...ZADANO, dijelovi: ["literatura"], kategorije: ["uncited", "own-earlier"], najmanje: 15 }, ZADANO), "Ulazi i: popis literature. Ne ulazi: navod bez navodnika. Najmanje 15 riječi u nizu.");
  assert.ok(jednakePostavke({ ...ZADANO, dijelovi: prebaci(prebaci([], "propis"), "propis") }, ZADANO));
  assert.deepEqual(Object.keys(POSTAVKE.predlosci), Object.keys(PREDLOSCI));
});
test("prvi rezultat nema postavki, a kopije izvora vrijede i uz postavke i uz nalaze po znacenju", async () => {
  assert.equal(podaciIzvjestaja(RAD, IZVORI, "", { odlomaka: 1, nepretrazeno: 0, cijeliWeb: true, traje: true }).zaPostavke, undefined);
  const izvori = [{ url: "https://en.example/a", naslov: "A", tekst: "Gardens grew here." }], y = podaciIzvjestaja(RAD, IZVORI, "", undefined, undefined, undefined, { izvori, izvora: 1, nalazi: [{ pocetak: 0, kraj: 10, izvor: 0, uIzvoru: { pocetak: 0, kraj: 18 }, navod: false } as never] });
  const m = await mkdtemp(join(tmpdir(), "postavke-"));
  try {
    await spremiKopije(join(m, "rad.html"), IZVORI, y, "");
    assert.ok(y.izvori.some((i) => i.id === "z0") && primijeniPostavke(y, { ...ZADANO, najmanje: 15 }).izvori.some((i: any) => i.id === "z0"));
    assert.match(y.zaPostavke!.podudaranja.find((p) => p.kategorija === "uncited")!.kopija!, /^rad-izvori\/0\.html/);
  } finally { await rm(m, { recursive: true }); }
});
test("demo posluzuje svaku skriptu koju izvjestaj uvozi", () => {
  const citaj = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), popis = citaj("demo/server.ts").match(/const PRIKAZ = \[(.*?)\]/s)![1];
  const uvozi = [...citaj("prikaz/izvjestaj.js").matchAll(/from "\.\/([\w-]+\.js)"/g)].map((m) => m[1]);
  assert.ok(uvozi.includes("postavke.js"));
  for (const f of uvozi) assert.ok(popis.includes(`"${f}"`), f);
});
