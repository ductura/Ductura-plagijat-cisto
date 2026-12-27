import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { citajPaket, Paketi, popisPaketa } from "../src/agent/paketi.ts";

function mape(t: { after(f: () => void): void }) {
  const d = mkdtempSync(join(tmpdir(), "paketi-"));
  t.after(() => rmSync(d, { recursive: true }));
  mkdirSync(join(d, "cilj"));
  return { ovdje: join(d, "ovdje"), cilj: join(d, "cilj") };
}
const procitaj = async (mapa: string) => { const r = []; for (const p of popisPaketa(mapa)) for await (const z of citajPaket(p)) r.push(z); return r; };

test("pun paket seli se na odrediste i nestaje s racunala", async (t) => {
  const { ovdje, cilj } = mape(t), p = new Paketi(ovdje, { odrediste: cilj, najvise: 150, sada: () => 7 });
  p.zapamti("https://a.hr/1", "Čokolada i žaba ".repeat(10), "Prva");
  p.zapamti("https://a.hr/2", "kratko");
  await p.zatvori();
  assert.deepEqual(await procitaj(cilj), [{ url: "https://a.hr/1", tekst: "Čokolada i žaba ".repeat(10), naslov: "Prva", procitano: 7 }]);
  assert.deepEqual([readdirSync(ovdje), p.poslano, p.zapreka], [["tekuci.jsonl"], 1, undefined]);
});

test("bez odredista ili mjesta paket ostaje ovdje i salje se kasnije", async (t) => {
  const { ovdje, cilj } = mape(t);
  rmSync(cilj, { recursive: true });
  let mjesta = 0;
  const p = new Paketi(ovdje, { odrediste: cilj, najvise: 1, slobodno: () => mjesta });
  p.zapamti("https://a.hr/1", "tekst");
  await p.posalji();
  assert.match(p.zapreka!, /nije dostupno/);
  mkdirSync(cilj); await p.posalji();
  assert.match(p.zapreka!, /nema mjesta/);
  assert.equal(popisPaketa(ovdje).length, 1);
  mjesta = 1e12; await p.zatvori();
  assert.deepEqual([popisPaketa(ovdje).length, (await procitaj(cilj)).length, p.zapreka], [0, 1, undefined]);
});

test("prekid usred upisa gubi samo nedovrsen redak", async (t) => {
  const { ovdje, cilj } = mape(t), p = new Paketi(ovdje);
  p.zapamti("https://a.hr/1", "x".repeat(70_000)); await p.zatvori();
  appendFileSync(join(ovdje, "tekuci.jsonl"), `{"url":"https://a.hr/pola","tekst":"${"y".repeat(100_000)}`);
  const d = new Paketi(ovdje, { odrediste: cilj });
  d.zapamti("https://a.hr/2", "dva"); d.zakljuci(); await d.zatvori();
  assert.deepEqual((await procitaj(cilj)).map((z) => z.url), ["https://a.hr/1", "https://a.hr/2"]);
  assert.ok(!existsSync(join(ovdje, "paket")));
});

test("zip za preuzimanje nosi istu datoteku za Windows, s CRLF redcima", async () => {
  const { readFileSync } = await import("node:fs"), cmd = readFileSync(new URL("../alati/Ductura-skupljac.cmd", import.meta.url)), zip = readFileSync(new URL("../alati/Ductura-skupljac.zip", import.meta.url));
  assert.ok(zip.includes(cmd), "nakon izmjene .cmd datoteke ponovno slozi zip bez sazimanja");
  assert.ok(!/(?<!\r)\n/.test(cmd.toString("latin1")));
});
