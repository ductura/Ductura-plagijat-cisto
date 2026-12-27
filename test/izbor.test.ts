import assert from "node:assert/strict";
import { test } from "node:test";
import { odaberiIzvore } from "../src/agent/izbor.ts";

test("od mnogo izvora istog odlomka ostaju tri, a izvor drugog mjesta ostaje uvijek", () => {
  const zakon = Array.from({ length: 50 }, (_, i) => ({ url: `z${i}`, pocetak: 0, kraj: 900 + (i % 5) }));
  const o = odaberiIzvore([...zakon, { url: "izvor", pocetak: 2000, kraj: 2300 }, { url: "z0", pocetak: 5000, kraj: 5100 }], 6000);
  assert.equal(o.size, 4);
  assert.ok(o.has("izvor") && o.has("z0"));
});

test("izbor ne smanjuje podudarni dio rada", () => {
  let s = 17; const sl = (n: number) => (s = (s * 1_103_515_245 + 12_345) % 2_147_483_648) % n;
  for (let krug = 0; krug < 50; krug++) {
    const nalazi = Array.from({ length: 120 }, () => { const pocetak = sl(3000); return { url: `u${sl(40)}`, pocetak, kraj: pocetak + 50 + sl(500) }; });
    const o = odaberiIzvore(nalazi, 4000), ima = new Uint8Array(4000);
    for (const n of nalazi) if (o.has(n.url)) ima.fill(1, n.pocetak, n.kraj);
    for (const n of nalazi) assert.ok(ima.subarray(n.pocetak, n.kraj).filter((x) => x === 0).length <= 20);
  }
});
