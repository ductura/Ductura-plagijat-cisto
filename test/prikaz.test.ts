import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dijeloviTeksta, komadiOdlomka, nalazNa, redoslijed } from "../prikaz/dijelovi.js";
import { KATEGORIJE as NAZIVI, mjesto, postotak, RAZLOZI, recenice, rijeci, webOpis } from "../prikaz/tekstovi.js";
import { KATEGORIJE, provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { opisZapazanja } from "../src/tekst.ts";

const p = (pocetak: number, kraj: number, jednako = [[pocetak, kraj]]) => ({ pocetak, kraj, jednako });
type Dio = { podudaranje: number; komadi: { tekst: string; jednako: boolean }[] };
const sve = (d: Dio[]) => d.map((x) => x.komadi.map((k) => k.tekst).join("")).join("");

test("svaki znak rada prikazan je tocno jednom, i kad se odlomci preklapaju", () => {
  const t = "Prvi <b>odlomak</b> & drugi\n\nodlomak rada.";
  for (const x of [[], [p(0, t.length)], [p(0, 12), p(5, 20)], [p(3, 9), p(3, 9), p(20, 30)], [p(0, 20, [[2, 5], [8, 20]]), p(4, 10)]]) {
    assert.equal(sve(dijeloviTeksta(t, x)), t);
  }
  assert.deepEqual(dijeloviTeksta("abcdef", [p(0, 4), p(2, 6)]).map((d: Dio) => [d.podudaranje, sve([d])]), [[0, "abcd"], [1, "ef"]]);
});

test("kad se iskljuci kategorija iznad, nalaz ispod nje dobiva svoj dio teksta", () => {
  const n = [{ ...p(0, 6), kategorija: "a" }, { ...p(2, 5), kategorija: "b" }];
  const s = (bez?: Set<string>) => dijeloviTeksta("abcdef", n, bez).map((d: Dio) => [d.podudaranje, sve([d])]);
  assert.deepEqual(s(), [[0, "abcdef"]]);
  assert.deepEqual(s(new Set(["a"])), [[-1, "ab"], [1, "cde"], [-1, "f"]]);
  // Izuzeto mjesto ispod oba nalaza vodi na onaj koji je prikazan.
  assert.deepEqual([nalazNa(n, 3, 4), nalazNa(n, 3, 4, new Set(["a"])), nalazNa(n, 3, 4, new Set(["a", "b"]))], [0, 1, -1]);
});

test("promijenjena rijec unutar odlomka nije oznacena kao jednaka", () => {
  const [d] = dijeloviTeksta("jedan dva tri", [p(0, 13, [[0, 5], [10, 13]])]);
  assert.deepEqual(d.komadi, [{ tekst: "jedan", jednako: true }, { tekst: " dva ", jednako: false }, { tekst: "tri", jednako: true }]);
});

test("usporedba: mjesta idu redom rada, bez iskljucene kategorije, a odlomak ima svoje oznake", () => {
  const n = [{ ...p(20, 30), kategorija: "a" }, { ...p(0, 5), kategorija: "b" }, { ...p(0, 9), kategorija: "a" }];
  assert.deepEqual(redoslijed(n), [1, 2, 0]);
  assert.deepEqual(redoslijed(n, new Set(["b"])), [2, 0]);
  assert.deepEqual(komadiOdlomka("nula jedan dva tri", p(5, 18, [[5, 10], [15, 18]])),
    [{ tekst: "jedan", jednako: true }, { tekst: " dva ", jednako: false }, { tekst: "tri", jednako: true }]);
});

test("brojevi i mjesta po hrvatskom pravopisu", () => {
  assert.deepEqual([1, 2, 11, 21, 111, 1234].map(rijeci), ["1 riječ", "2 riječi", "11 riječi", "21 riječ", "111 riječi", "1.234 riječi"]);
  assert.deepEqual([1, 2, 5, 12, 21, 24].map(recenice), ["1 rečenica", "2 rečenice", "5 rečenica", "12 rečenica", "21 rečenica", "24 rečenice"]);
  assert.equal(postotak(12.5), "12,5 %");
  assert.equal(mjesto({ vrsta: "stranica", stranica: 3 }), "stranica 3");
  assert.equal(mjesto(undefined), "");
});

test("svaka kategorija i svaki razlog necitanja imaju tekst", () => {
  assert.deepEqual(Object.keys(NAZIVI).sort(), [...KATEGORIJE].sort());
  for (const r of ["nepoznat-format", "zasticena-datoteka", "ostecena-datoteka", "prevelika-datoteka", "bez-teksta", "premalo-teksta"]) assert.ok(r in RAZLOZI, r);
});

test("u sucelju nema rijeci iz Rjecnika", () => {
  const zabranjeno = /plagij|sumnj|(?<!k)rizi[kc]|anomalij|vjerojat|autenti|kopira|prepisa|skriven|sakriven|prikriven|izvornost|originalnost|integritet|neobi[cč]|neuobi[cč]aj|nepraviln|nestal|izgubljen|nedostaju[cć]|umjetne inteligencije|\bAI\b|ljudsk|spremljeno(?! na)/iu;
  const mapa = new URL("../prikaz/", import.meta.url);
  const datoteke = [...readdirSync(mapa).filter((f) => /\.(js|html)$/.test(f)).map((f) => new URL(f, mapa)), new URL("../demo/index.html", import.meta.url), new URL("../demo/podaci.ts", import.meta.url)];
  for (const f of datoteke) assert.doesNotMatch(readFileSync(f, "utf8"), zabranjeno, f.pathname);
  for (const vrsta of ["nevidljivi-znakovi", "slova-drugog-pisma", "tekst-bez-prikaza"] as const) assert.doesNotMatch(opisZapazanja({ vrsta, broj: 1, mjesta: [] }), zabranjeno);
});

test("prikaz ne umece HTML iz podataka", () => {
  const kod = readFileSync(new URL("../prikaz/izvjestaj.js", import.meta.url), "utf8");
  assert.doesNotMatch(kod, /innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
});

/** Najmanji zamjenski DOM: dovoljno je procitati tekst. */
class Cvor { classList = { add() {}, remove() {}, toggle() {} }; djeca: unknown[] = []; svojstva: Record<string, unknown> = {}; addEventListener() {} setAttribute(k: string, v: unknown) { this.svojstva[k] = v; } append(...d: unknown[]) { this.djeca.push(...d); } replaceChildren(...d: unknown[]) { this.djeca = d; }
  get tekst(): string { return this.djeca.map((d) => d instanceof Cvor ? d.tekst : String(d)).join(" "); }
  get svi(): Cvor[] { return [this, ...this.djeca.flatMap((d) => d instanceof Cvor ? d.svi : [])]; } }
Object.assign(globalThis, { document: { createElement: () => new Cvor() } });

test("izvjestaj pokazuje svako izuzeto mjesto, u tekstu i u popisu", async () => {
  const { prikaziIzvjestaj } = await import("../prikaz/izvjestaj.js");
  const tekst = "Promet u gradu raste iz godine u godinu, pa grad uvodi nove linije i produljuje postojeće pravce.\n\nLiteratura\n\nHorvat, A. (2020). Naslov. Zagreb.";
  const k = new Cvor();
  prikaziIzvjestaj(k as never, { stanje: "gotovo", tekst, izvori: [], iskljucenja: [], znacenje: null, izvjestaj: provjeriPodudarnost(tekst, new ZbirkaUMemoriji()) }, null);
  const siva = k.svi.filter((c) => c.svojstva.class === "izuzeto").map((c) => c.tekst);
  assert.deepEqual(siva, ["Literatura", "Horvat, A. (2020). Naslov. Zagreb."]);
  const popis = k.svi.filter((c) => c.svojstva.class === "odlomak").map((c) => c.tekst);
  assert.deepEqual(popis, siva);
  assert.match(k.tekst, /Popis literature: 6 riječi/);
  assert.equal(k.svi.find((c) => c.svojstva.class === "list")!.djeca.map((d) => d instanceof Cvor ? d.tekst : d).join(""), tekst);
});

test("zadnji izracun ostaje dok nova provjera ceka, ne uspije ili se rad promijeni", async () => {
  const { prikaziIzvjestaj } = await import("../prikaz/izvjestaj.js");
  const raniji = { postotak: 12.4, zavrseno: "2026-12-24T12:00:00Z", izvori: [
    { id: "a", vrsta: "predani-rad", kolegij: "Prometna politika", akademskaGodina: "2026./2027.", rijeci: 41, iskljucen: false },
    { id: "b", vrsta: "javni-izvor", naslov: "Isključeni naslov", rijeci: 5, iskljucen: true }] };
  const prikaz = (x: object) => { const k = new Cvor(); prikaziIzvjestaj(k as never, x, null); return k.tekst; };
  for (const [x, naslov] of [[{ stanje: "u-redu" }, /u tijeku/], [{ stanje: "nije-uspjelo" }, /nije uspjela/], [{ stanje: "gotovo", promijenjen: true }, /Rad se promijenio/]] as const) {
    const t = prikaz({ ...x, raniji });
    assert.match(t, naslov);
    assert.match(t, /Zadnji izračun: 12,4 %.*24\. prosinca 2026\..*inačicu rada.*Drugi rad.*Prometna politika, 2026\.\/2027\..*41 riječ u postotku/s);
    assert.doesNotMatch(t, /Isključeni naslov/);
    assert.doesNotMatch(prikaz({ ...x, raniji: null }), /Zadnji izračun/);
  }
});

test("dok pretraga interneta traje ili nije uspjela, to pise uz izvore", () => {
  const w = { odlomaka: 4, nepretrazeno: 4, cijeliWeb: false };
  assert.match(webOpis({ ...w, traje: true }), /još traje/);
  assert.match(webOpis(w), /^Internet nije pretražen\./);
  assert.match(webOpis(null), /^Internet nije pretražen\./);
  assert.doesNotMatch(webOpis({ ...w, nepretrazeno: 0 }), /nije pretražen|traje/);
  assert.match(webOpis({ ...w, nepretrazeno: 0, neprocitano: 24 }), /nisu otvoreni: 24\.$/);
  assert.doesNotMatch(webOpis({ ...w, nepretrazeno: 0 }), /nisu otvoreni/);
});
