import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import { RedKataloga } from "../src/agent/katalozi.ts";
import { adresaPreuzetog, pokupiPreuzeto, pokupiRadove } from "../src/agent/preuzeto.ts";

const RAD = new URL("primjeri/rad.pdf", import.meta.url), zona = (u: string) => `[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=${u}\r\n`;
const DABAR = zona("https://repozitorij.primjer.hr/islandora/object/ufzg:12/datastream/PDF/download");

test("adresa se prepoznaje samo za Hrcak i repozitorije", () => {
  assert.equal(adresaPreuzetog(DABAR), "https://repozitorij.primjer.hr/object/ufzg:12/FILE0");
  assert.equal(adresaPreuzetog(zona("https://hrcak.srce.hr/en/file/77")), "https://hrcak.srce.hr/file/77");
  assert.equal(adresaPreuzetog("ReferrerUrl=https://zir.nsk.hr/object/ferit%3A9\r\nHostUrl=about:internet"), "https://zir.nsk.hr/object/ferit:9/FILE0");
  for (const u of ["https://banka.hr/object/racun:1/", "https://hrcak.srce.hr/77", "https://repozitorij.primjer.hr.zlo.com/object/a:1/"]) assert.equal(adresaPreuzetog(zona(u)), undefined);
  assert.equal(adresaPreuzetog(""), undefined);
});

test("sprema prepoznat rad i brise samo njega, a tudje i necitljive datoteke ostaju", async (t) => {
  const mapa = mkdtempSync(join(tmpdir(), "preuzeto-"));
  t.after(() => rmSync(mapa, { recursive: true }));
  for (const f of ["rad.pdf", "rad (1).pdf", "racun.pdf"]) copyFileSync(RAD, join(mapa, f));
  writeFileSync(join(mapa, "sken.pdf"), "<html><p>Potvrdite da niste robot prije preuzimanja ove datoteke.</p></html>"); writeFileSync(join(mapa, "slika.jpg"), "x");
  const oznake: Record<string, string> = { "rad.pdf": DABAR, "rad (1).pdf": DABAR, "sken.pdf": zona("https://hrcak.srce.hr/file/5"), "slika.jpg": DABAR };
  const otvoreno: string[] = [], spremljeno: [string, number][] = [], videno = new Set<string>();
  const o = { mapa, red: new RedKataloga(), oznaka: async (p: string) => { otvoreno.push(basename(p)); return oznake[basename(p)] ?? ""; }, spremnik: { zapamti: (u: string, x: string) => { spremljeno.push([u, x.length]); } } };
  assert.deepEqual(await pokupiPreuzeto({ ...o, brisi: true }, videno), { spremljeno: 0, obrisano: 0, necitljivo: 0 }, "svjeza datoteka ceka");
  const sada = () => Date.now() + 60_000;
  assert.deepEqual(await pokupiPreuzeto({ ...o, sada }, new Set()), { spremljeno: 1, obrisano: 0, necitljivo: 1 });
  assert.equal(readdirSync(mapa).length, 5, "bez dopustenja se nista ne brise");
  assert.deepEqual(await pokupiPreuzeto({ ...o, sada, brisi: true }, videno), { spremljeno: 0, obrisano: 2, necitljivo: 1 });
  assert.deepEqual(readdirSync(mapa).sort(), ["racun.pdf", "sken.pdf", "slika.jpg"]);
  assert.equal(spremljeno.length, 1); assert.ok(spremljeno[0][1] > 100);
  otvoreno.length = 0;
  await pokupiPreuzeto({ ...o, sada, brisi: true }, videno);
  assert.deepEqual(otvoreno, []);
});

test("radovi programa Radovi.py spremaju se s naslovom i licencom, a popis ne moze voditi izvan mape", async (t) => {
  const mapa = mkdtempSync(join(tmpdir(), "radovi-")), radovi = join(mapa, "Radovi (1)", "radovi"), ime = (z: string) => `${z.repeat(64)}.pdf`;
  t.after(() => rmSync(mapa, { recursive: true }));
  mkdirSync(radovi, { recursive: true });
  for (const p of [join(radovi, ime("a")), join(radovi, ime("b")), join(mapa, "tajna.pdf")]) copyFileSync(RAD, p);
  writeFileSync(join(radovi, ime("c")), "nije PDF");
  const s = (datoteka: string, pdf: string) => ({ naslov: "Izmišljeni rad", licenca: "https://creativecommons.org/licenses/by/4.0/", datoteka, pdf });
  writeFileSync(join(radovi, "popis.json"), JSON.stringify([s(ime("a"), "https://hrcak.srce.hr/file/7"), s(ime("b"), "https://primjer.com/file/8"), s("../../tajna.pdf", "https://hrcak.srce.hr/file/9"), s(ime("c"), "https://hrcak.srce.hr/file/10"), null]));
  const spremljeno: unknown[][] = [], o = { mapa, red: new RedKataloga(), spremnik: { zapamti: (...x: unknown[]) => { spremljeno.push(x); } } }, videno = new Set<string>();
  assert.deepEqual(await pokupiRadove(o, videno), { spremljeno: 1, obrisano: 0, necitljivo: 1 });
  assert.deepEqual([spremljeno[0][0], spremljeno[0][2], spremljeno[0][3]], ["https://hrcak.srce.hr/file/7", "Izmišljeni rad", "https://creativecommons.org/licenses/by/4.0/"]);
  assert.equal((await pokupiRadove(o, videno)).spremljeno + (await pokupiRadove(o, new Set())).spremljeno, 0);
  assert.equal(readdirSync(radovi).length, 4, "nista se ne brise");
});
