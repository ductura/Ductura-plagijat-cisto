import test from "node:test";
import assert from "node:assert/strict";
import { izmjeriIstodobno } from "../bench/istodobno.ts";

const p = { radnika: 1, dokumenata: 200, upita: 40, zagrijavanje: 5 };
test("odvojeni indeksi vraćaju iste rezultate s bodovima, redoslijedom i položajima", async () => {
  const jedan = await izmjeriIstodobno(p);
  const dva = await izmjeriIstodobno({ ...p, radnika: 2 });
  assert.match(jedan.referenca, /^[a-f0-9]{64}$/);
  assert.equal(dva.referenca, jedan.referenca);
  for (const x of [jedan, dva]) {
    assert.equal(x.ukupno, x.radnika * p.upita);
    assert.ok(x.p50Ms <= x.p95Ms && x.p95Ms <= x.p99Ms);
    assert.ok(x.upitaUSekundi > 0 && x.vrsniRssMiB > 0);
    assert.ok(x.preklapanjeMs >= 0 && x.preklapanjeMs <= x.trajanjeMs);
  }
});

test("neispravni parametri odbijaju se prije izgradnje indeksa", async () => {
  for (const x of [{radnika: 0}, {radnika: 5}, {dokumenata: Infinity}, {upita: 1.5}, {zagrijavanje: -1}])
    await assert.rejects(izmjeriIstodobno({...p, ...x}), /Neispravan broj/);
});

test("pretraga stvarnih oblika ne vraća tijelo upita u izvještaju", async () => {
  const zbirka = [["Naša škola ima mnogo razreda čiji učenici sudjeluju u natjecanjima iz znanja."]];
  const x = await izmjeriIstodobno({...p, radnika:2, dokumenata:1},zbirka);
  assert.equal(x.ukupno,80);
  assert.ok(!JSON.stringify(x).includes("škola"));
  await assert.rejects(izmjeriIstodobno(p,zbirka),/zbirka/);
});
