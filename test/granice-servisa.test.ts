import test from "node:test";
import assert from "node:assert/strict";
import { OgranicenjeZahtjeva, procitajTijelo } from "../src/servis/granice.ts";
import { znacenjeUkljuceno } from "../src/model-labse.ts";

test("tijelo zahtjeva cita se do granice, preko granice je null", async () => {
  const mali = new Request("http://x/", { method: "POST", body: "{\"radId\":\"a\"}" });
  assert.equal(await procitajTijelo(mali, 4096), "{\"radId\":\"a\"}");
  const veliki = new Request("http://x/", { method: "POST", body: "x".repeat(5000) });
  assert.equal(await procitajTijelo(veliki, 4096), null);
  // Deklarirana velicina preko granice odbija se bez citanja.
  const deklariran = new Request("http://x/", { method: "POST", body: "x", headers: { "content-length": "99999" } });
  assert.equal(await procitajTijelo(deklariran, 4096), null);
  // Granica je u bajtovima, ne znakovima.
  const nasa = new Request("http://x/", { method: "POST", body: "č".repeat(3000) });
  assert.equal(await procitajTijelo(nasa, 4096), null);
});

test("ogranicenje zahtjeva: prozor, kljuc i cekanje", () => {
  const o = new OgranicenjeZahtjeva(2, 60_000);
  assert.equal(o.provjeri("a", 0), 0);
  assert.equal(o.provjeri("a", 1000), 0);
  assert.equal(o.provjeri("a", 2000), 58);
  assert.equal(o.provjeri("b", 2000), 0, "druga osoba ima svoj prozor");
  assert.equal(o.provjeri("a", 60_000), 0, "novi prozor prolazi");
});

test("znacenje je zadano iskljuceno, ukljucuje se samo izricito", () => {
  assert.equal(znacenjeUkljuceno({}), false);
  assert.equal(znacenjeUkljuceno({ ZNACENJE: "0" }), false);
  assert.equal(znacenjeUkljuceno({ ZNACENJE: "da" }), false);
  assert.equal(znacenjeUkljuceno({ ZNACENJE: "1" }), true);
});
