import assert from "node:assert/strict";
import { test } from "node:test";
import { izvjestajHtml, podaciIzvjestaja } from "../src/agent/izvjestaj.ts";
import { istrazi } from "../src/agent/istraga.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { popisLiterature } from "../src/navodi.ts";
import { adreseIStavke, izLiterature, nazivi, propisi, ustaljeno } from "../src/izdvajanje.ts";

const FRAZA = "Statistička značajnost određena je na razini manjoj od pet posto za sve primijenjene testove u obradi podataka.";
const PREUZETO = "Vrtovi uz stari nasip nastali su kad je grad zatrpao drugi rukavac i ostavio usku traku plodne zemlje bez vlasnika i bez puta.";
const RAD = `Uvodna rečenica govori o tome kako je nastao ovaj ogledni tekst. ${FRAZA} Nakon toga slijedi opis uzorka iz triju škola. ${PREUZETO} Zadnja rečenica zatvara ogledni tekst.
MAROVIĆ, I.: Gradski vrtovi kao mjesto učenja i susreta, Prostor i zajednica
Pogledati i https://primjer.hr/vrtovi/nastanak/drugi-rukavac-i-nasip`;
const host = (n: number) => `https://ustanova${n}.hr/rad`, u = (t: string) => ({ pocetak: RAD.indexOf(t), kraj: RAD.indexOf(t) + t.length, rijeci: t.split(" ").length });

test("adrese i stavke literature izvan popisa se izdvajaju, a obicna recenica ne", () => {
  const m = adreseIStavke(RAD).map((x) => RAD.slice(x.pocetak, x.kraj));
  assert.equal(m.length, 2);
  assert.match(m[0], /^MAROVIĆ/);
  assert.match(m[1], /^https:/);
  assert.deepEqual(adreseIStavke("Horvat, koji je godinama vodio park, tvrdi da je tlo bilo dobro: plodno i rahlo."), []);
});
test("ustaljeno je kratko i stoji na barem pet razlicitih hostova", () => {
  const n = [1, 2, 3, 4, 5].map((i) => ({ url: host(i), ...u(FRAZA) }));
  assert.equal(ustaljeno(n).length, 1);
  assert.deepEqual(ustaljeno(n.slice(1)), []);
  assert.deepEqual(ustaljeno(n.map((x) => ({ ...x, url: host(1) }))), []);
  assert.deepEqual(ustaljeno(n.map((x) => ({ ...x, rijeci: 60 }))), []);
});
test("propis je sluzbeni izvor ili clanak uz koji rad imenuje akt", () => {
  const t = "Prema Zakonu o vrtovima, članak 5 kaže da korisnik vrta održava put uz svoju parcelu.", a = t.indexOf("članak"), n = { pocetak: a, kraj: t.length, rijeci: 12 };
  assert.equal(propisi(t, [{ url: host(1), ...n }]).length, 1);
  assert.deepEqual(propisi(t.replace("Prema Zakonu o vrtovima", "Prema dogovoru susjeda oo"), [{ url: host(1), ...n }]), []);
  assert.equal(propisi(RAD, [{ url: "https://narodne-novine.nn.hr/a", ...u(PREUZETO) }]).length, 1);
});
test("izdvojeno ne ulazi u postotak, a preuzeti odlomak ulazi i sve se vidi u izvjestaju", async () => {
  const pamcenje = new Pamcenje(":memory:"), okolo = "Potpuno drugi sadržaj o moru, brodovima i lukama na jugu.";
  for (let i = 1; i <= 6; i++) pamcenje.zapamti(host(i), `${okolo} ${FRAZA} ${okolo} ${i === 1 ? PREUZETO : ""} https://primjer.hr/vrtovi/nastanak/drugi-rukavac-i-nasip`);
  const r = await istrazi(RAD, { pamcenje, otvori: async () => { throw new Error("bez mreze"); } });
  const x = podaciIzvjestaja(RAD, r.izvori, "1. 1. 2026.", undefined, undefined, undefined, undefined, r.izdvojeno), bez = podaciIzvjestaja(RAD, r.izvori, "1. 1. 2026.");
  assert.deepEqual([...new Set(x.izvjestaj.podudaranja.map((p) => RAD.slice(p.pocetak, p.kraj).slice(0, 6)))], ["Vrtovi"]);
  assert.ok(x.izvjestaj.podudarneRijeci < bez.izvjestaj.podudarneRijeci);
  assert.ok(x.izvjestaj.izuzeto.izdvojeno!.ustaljeno > 10 && x.izvjestaj.izuzeto.izdvojeno!.adresa > 10);
  assert.equal(x.izvjestaj.izuzeto.izdvojeno!.propis, 0);
  assert.ok(x.izvjestaj.izuzeto.mjesta.some((m) => m.vrsta === "ustaljeno"));
  assert.match(izvjestajHtml(x), /Ustaljene formulacije/);
  pamcenje.zatvori();
});
test("naslov iz vlastitog popisa literature i naziv koji rad ponavlja se izdvajaju, a preuzeta recenica ne", () => {
  const djelo = "Marović, Gradski vrtovi kao mjesto učenja i susreta", naziv = "Zavod za gradske vrtove i nasipe", t = `Kako tvrdi ${djelo}, vrtovi zbližavaju ljude. ${PREUZETO} ${`Podatke vodi ${naziv} u svojoj knjizi. `.repeat(4)}Omjeri su 24, 25, 26, 27, 28 i 29 redom.
Literatura
Marović, I. (2020). Gradski vrtovi kao mjesto učenja i susreta. Zagreb: Prostor.
Horvat, A. (2019). Nasipi i ljudi uz rijeku. Zagreb: Prostor.
Babić, M. (2018). Voda u gradu. Zagreb: Prostor.
`, m = (x: string) => ({ url: host(1), pocetak: t.indexOf(x), kraj: t.indexOf(x) + x.length, rijeci: x.split(" ").length }), n = [djelo, naziv, PREUZETO, "24, 25, 26, 27, 28"].map(m), tekst = (l: { pocetak: number; kraj: number }[]) => l.map((x) => t.slice(x.pocetak, x.kraj));
  assert.deepEqual(tekst(izLiterature(t, n)), [djelo]);
  assert.deepEqual(tekst(nazivi(t, n)), [naziv, "24, 25, 26, 27, 28"]);
});
test("popis literature s retkom po stavci prepoznaje se i preko prijeloma stranice", () => {
  const prva = ["1. Marović, I. (2020). Gradski vrtovi kao mjesto susreta. Zagreb: Prostor.", "2. Horvat, A. (2019). Nasipi i ljudi uz rijeku i njezine rukavce kroz stoljeća", "obnove i zapuštanja. Zagreb: Prostor.", "3. Babić, M. (2018). Voda u gradu. Zagreb: Prostor."];
  const druga = ["4. Kos, L. (2017). Mostovi. Zagreb: Prostor.", "5. Vuk, P. (2016). Obale. Zagreb: Prostor."], proza = "Ova je rečenica obična i govori o tome kako su vrtovi nastali, pa ne smije nestati iz usporedbe.";
  const t = `Tekst rada.\n9. Literatura\n\n${prva.join("\n")}\n\n${druga.join("\n")}\n\n${proza}\n\n- **IZVORI S INTERNETA:**\n\nhttps://primjer.hr/vrt (10.06.2015.)\n`;
  const nadeno = popisLiterature(t).map(([a, b]) => t.slice(a, b)).join("|");
  for (const x of [...prva, ...druga, "https://primjer.hr/vrt"]) assert.ok(nadeno.includes(x), x);
  assert.ok(!nadeno.includes(proza));
});
