import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryIndex } from "../src/plagijat.ts";

function rad(seed: number, rijeci = 1500): string {
  let s = (seed * 2654435761) % 4294967296;
  const out: string[] = [];
  for (let i = 0; i < rijeci; i++) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    out.push("rijec" + (s % 5000));
  }
  return out.join(" ");
}

test("provjera nad indeksom od 200 radova je brza i točna", () => {
  const index = new MemoryIndex();
  for (let i = 0; i < 200; i++) index.add("doc" + i, rad(i + 1));
  const t0 = performance.now();
  const cist = index.check(rad(999999));
  const trajanje = performance.now() - t0;
  assert.equal(cist.similarityPercent, 0);
  assert.ok(trajanje < 2000, `provjera ${trajanje} ms`);
  const prepisan = rad(7).split(" ").slice(0, 300).join(" ") + " " + rad(888888, 1200);
  const report = index.check(prepisan);
  assert.ok(report.similarityPercent > 10, `postotak ${report.similarityPercent}`);
  assert.equal(report.sources[0].sourceId, "doc6");
});
