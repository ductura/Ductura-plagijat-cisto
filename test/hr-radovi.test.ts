import test from "node:test";
import assert from "node:assert/strict";
import { provjeriClanak, ulomci } from "../bench/hr-radovi.ts";

test("izdavač mora uz odgovarajući DOI i vlastiti PDF imati jasnu licencu CC BY 4.0", () => {
  const put = "/wp-content/uploads/2026/06/AEC-2025-2-1.pdf";
  const primjer = `https://doi.org/10.69680/ac.15.2.1 CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ <a href="https://haed.hr${put}">`;
  assert.equal(provjeriClanak(primjer, 1), put);
  for (const [iz, u] of [["haed.hr", "nepoznato.hr"], ["CC BY 4.0", "CC BY-NC 4.0"],
    ["licenses/by/", "licenses/by-nc/"], ["ac.15.2.1", "ac.15.2.3"]])
    assert.throws(() => provjeriClanak(primjer.replace(iz, u), 1));
});

test("izdvajanje blokova ne uzima naslovnicu, strani tekst ni literaturu", () => {
  const hrvatski = "na južnoj strani polja je pšenica i trava ".repeat(72);
  const x = ulomci("Naslovnica Uvod " + hrvatski + "foreign ".repeat(96) + "Literatura " + hrvatski);
  assert.equal(x.length, 6);
  assert.ok(x.every(t => t.split(" ").length === 96 && !t.includes("naslovnica")));
  assert.throws(() => ulomci(hrvatski), /početak/);
  assert.throws(() => ulomci("uvod suho"), /Premalo/);
});
