import assert from "node:assert/strict";
import { test } from "node:test";
import { istrazi } from "../src/agent/istraga.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { osvjezi } from "../src/agent/pretraga-rada.ts";
import { clanak, uveziWikipediju } from "../src/agent/wikipedija.ts";

const T = "Izmišljeni grad Primorje Gornje leži uz rijeku Zelenku i poznat je po starom mlinu, tri kamena mosta te godišnjem sajmu meda na koji dolaze pčelari iz svih okolnih sela i nekoliko udaljenih otoka.";
const z = (title: string, text: string, namespace: number | string = 0) => JSON.stringify({ page_id: 1, namespace, title, text });
async function* redci(...r: string[]) { yield* r; }

test("iz kopije ulaze samo clanci s dovoljno teksta, s adresom kakvu daje preglednik", () => {
  assert.deepEqual(clanak(z("Primorje Gornje (grad)", T.replace(" leži", "\n leži"))), { url: "https://hr.wikipedia.org/wiki/Primorje_Gornje_(grad)", naslov: "Primorje Gornje (grad) (Wikipedija, CC BY-SA)", tekst: T });
  assert.equal(clanak(z("Što?/Čas", T))!.url, "https://hr.wikipedia.org/wiki/%C5%A0to%3F/%C4%8Cas");
  assert.deepEqual([clanak('{"index":{"_id":"1"}}'), clanak(z("Klica", "Kratko.")), clanak(z("Suradnik:X", T, 2))], [undefined, undefined, undefined]);
});

test("uvezeni clanak nadje se bez mreze, a ponovni uvoz nista ne mijenja", async () => {
  const p = new Pamcenje(":memory:", { sada: () => 7 });
  for (let i = 0; i < 2; i++) assert.equal(await uveziWikipediju(redci('{"index":{}}', z("Primorje", T)), p), 1);
  assert.deepEqual([p.stanje().stranica, p.stanje().promjena], [1, 0]);
  const r = await istrazi(`Uvod rada. ${T}`, { pamcenje: p, osvjezi, otvori: async () => { throw new Error("Wikipedija se ne obilazi"); } });
  assert.deepEqual([r.izvori.map((i) => i.spremljeno), r.trosak.otvoreno], [[{ procitano: 7, naslov: "Primorje (Wikipedija, CC BY-SA)" }], 0]);
});

test("skupni upis daje iste otiske kao pojedinacni", () => {
  const a = new Pamcenje(), b = new Pamcenje(), s = Array.from({ length: 5 }, (_, i) => [`https://a.example/${i}`, `${T} Dodatak broj ${i} razlikuje ovu stranicu od svih ostalih u istoj skupini.`] as const);
  for (const x of s) a.zapamti(...x);
  b.skupa(() => { for (const x of s) b.zapamti(...x); });
  assert.deepEqual([b.stanje().otisaka, b.kandidati(T)], [a.stanje().otisaka, a.kandidati(T)]);
});

test("pad usred skupnog upisa ne ostavlja pola skupine", () => {
  const p = new Pamcenje();
  assert.throws(() => p.skupa(() => { p.zapamti("https://a.example/", T); throw new Error("x"); }), /x/);
  assert.equal(p.stanje().stranica, 0);
  p.zapamti("https://a.example/", T);
  assert.equal(p.stanje().stranica, 1);
});
