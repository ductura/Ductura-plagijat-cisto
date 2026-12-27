import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { pocetak, prenesi, type Biljeg, type RadKnjiznice } from "../src/agent/knjiznica.ts";

const rad = (i: number, stamp: string): RadKnjiznice => { const body = `Izmišljeni rad broj ${i}.`; return { hash: createHash("sha256").update(body).digest("hex"), url: `https://hrcak.srce.hr/${i}`, title: `Rad ${i}`, body, stamp }; };
const baza = [rad(1, "2026-12-27T01:00:00Z"), rad(2, "2026-12-27T01:05:00Z"), rad(3, "2026-12-27T02:00:00Z")];
const posluzitelj = (radovi: RadKnjiznice[]) => async (_: string, b: unknown) => { const { stamp, hash } = b as Biljeg; return radovi.filter((r) => Date.parse(r.stamp) > Date.parse(stamp) || (Date.parse(r.stamp) === Date.parse(stamp) && r.hash > hash)).slice(0, 2); };

test("prenosi sve stranice, a idući put samo novo uz preklop", async () => {
  const spremljeno: string[] = []; let b: Biljeg | undefined;
  const o = { spremi: (r: readonly RadKnjiznice[]) => { spremljeno.push(...r.map((x) => x.title)); }, zabiljezi: (x: Biljeg) => { b = x; } };
  assert.deepEqual(await prenesi({ ...o, dohvati: posluzitelj(baza) }), { procitano: 3, odbijeno: 0, kraj: true });
  spremljeno.length = 0;
  // Rad 4 ima raniji biljeg od zadnjeg procitanog jer je njegov upis kasnije zavrsio.
  await prenesi({ ...o, od: b, dohvati: posluzitelj([...baza.slice(0, 2), rad(4, "2026-12-27T01:55:00Z"), baza[2]]) });
  assert.deepEqual(spremljeno, ["Rad 4", "Rad 3"]);
});

test("tekst s krivim otiskom se ne sprema, a prekid i kvar ne gube mjesto", async () => {
  const spremljeno: string[] = [], biljezi: Biljeg[] = [], o = { spremi: (r: readonly RadKnjiznice[]) => { spremljeno.push(...r.map((x) => x.title)); }, zabiljezi: (x: Biljeg) => { biljezi.push(x); } };
  assert.equal((await prenesi({ ...o, dohvati: posluzitelj([{ ...baza[0], body: "izmijenjeno" }, baza[1]]) })).odbijeno, 1);
  assert.deepEqual(spremljeno, ["Rad 2"]);
  let n = 0;
  await assert.rejects(prenesi({ ...o, dohvati: async (p, b) => { if (n++) throw new Error("503"); return posluzitelj(baza)(p, b); } }), /503/);
  assert.equal(biljezi.at(-1)!.hash, baza[1].hash);
  await assert.rejects(prenesi({ ...o, dohvati: async () => ({}) }), /neočekivan/);
  await assert.rejects(prenesi({ ...o, dohvati: async () => [baza[0]] }), /ne napreduje/);
  assert.equal(pocetak({ stamp: "x", hash: "" }).stamp.slice(0, 4), "1970");
});
