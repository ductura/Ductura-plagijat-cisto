import assert from "node:assert/strict";
import { test } from "node:test";
import { adresaMjesta, izvjestajHtml, podaciIzvjestaja } from "../src/agent/izvjestaj.ts";
import { jednakoUIzvoru } from "../src/usporedba.ts";

const IZVOR = "Građani srednje velikih gradova sve rjeđe koriste autobus za svakodnevne odlaske na posao, a najčešći razlog koji navode jest nepouzdan vozni red.";
const rijeci = (rad: string, izvor: string) => jednakoUIzvoru(rad, [[0, rad.length]], izvor).map(([a, b]) => izvor.slice(a, b));

test("u izvoru je oznacena svaka jednaka rijec, a zamijenjena nije", () => {
  assert.deepEqual(rijeci(IZVOR, IZVOR), [IZVOR.slice(0, -1)]);
  assert.deepEqual(rijeci(IZVOR.replace("autobus", "tramvaj").replace(" najčešći", ""), IZVOR),
    ["Građani srednje velikih gradova sve rjeđe koriste", "za svakodnevne odlaske na posao, a", "razlog koji navode jest nepouzdan vozni red"]);
  // Ponovljena mala rijec ne odvlaci oznaku od svog niza.
  assert.deepEqual(rijeci("na posao i na more", "na put, na posao i na more"), ["na posao i na more"]);
  assert.deepEqual(rijeci("sasvim drugo", "nema veze"), []);
});

test("poveznica vodi na mjesto u stranici", () => {
  assert.equal(adresaMjesta("https://a.example/x#dno", "kratki dio-tekst"), "https://a.example/x#:~:text=kratki%20dio%2Dtekst");
  assert.equal(adresaMjesta("https://a.example/x", IZVOR), `https://a.example/x#:~:text=${encodeURIComponent("Građani srednje velikih gradova sve")},${encodeURIComponent("navode jest nepouzdan vozni red.")}`);
  assert.equal(adresaMjesta("https://a.example/x.pdf", IZVOR), "https://a.example/x.pdf");
  assert.equal(adresaMjesta("https://a.example/x.pdf", "prva druga", 4), "https://a.example/x.pdf#page=4&search=prva%20druga&phrase=true");
});

test("izvjestaj agenta: tocan odlomak, okolina i sigurni podaci", () => {
  const rad = `Moj uvod je sasvim vlastit i nema nikakve veze s bilo čime.\n\n${IZVOR.replace("autobus", "tramvaj")}\n\n</script><b>x</b>`;
  const x = podaciIzvjestaja(rad, [{ url: "https://a.example/x", tekst: `Rečenica prije. ${IZVOR} Rečenica poslije.`, naslov: "Naslov" }, { url: "https://b.example/", tekst: "Nešto deseto o krumpirima i pjeskovitom tlu." }], "26. 12. 2026.");
  assert.deepEqual(x.izvori.map((i) => i.poveznica), ["https://a.example/x"]);
  const [p] = x.izvjestaj.podudaranja;
  assert.equal(p.okoIzvora.prije + p.odlomakIzvora + p.okoIzvora.poslije, `Rečenica prije. ${IZVOR} Rečenica poslije.`);
  assert.ok(!p.jednakoIzvora.map(([a, b]) => p.odlomakIzvora.slice(a, b)).join(" ").includes("autobus"));
  const html = izvjestajHtml(x);
  // Samo se prvi rezultat osvjezava dok konacni ne stigne.
  assert.doesNotMatch(html, /http-equiv="refresh"/);
  assert.match(izvjestajHtml({ ...x, web: { odlomaka: 1, nepretrazeno: 1, cijeliWeb: false, traje: true } }), /http-equiv="refresh"/);
  assert.equal(html.match(/<\/script>/g)!.length, 2);
  assert.doesNotMatch(html, /^(?:import|export) /m);
});
