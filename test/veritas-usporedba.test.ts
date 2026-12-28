import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { usporediManifeste } from "../src/veritas-usporedba.ts";

const sha = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
function izvoz(...stavke: [number, string, string?, string?][]) {
  const redci = stavke.map(([id, date, title = "Sintetički naslov", doi = null]) => ({
    date, doi, source: "OpenAlex", title, url: "https://openalex.org/W" + id,
  }));
  const snimka = Buffer.from(redci.map(x => JSON.stringify(x)).join("\n"));
  const records = redci.map(({ source, url, date, doi }, i) => ({
    source, source_id: "W" + stavke[i][0], url, doi, date, date_precision: date.length === 4 ? "year" : "day",
    metadata_sha256: sha(JSON.stringify(redci[i])), status: "present", withdrawal: "unknown",
    rights: "unknown", full_text_indexing: false,
  }));
  return { snimka, manifest: { schema: "veritas.inventory-manifest.v1", inventory_sha256: sha(snimka), records } };
}

test("provjereni manifesti vraćaju samo brojeve izmjena i ostavljaju izostanke za pregled", () => {
  const a = izvoz([1,"2022"], [2,"2023-02-02"], [3,"2024"], [4,"2019"], [5,"2018"]);
  const b = izvoz([1,"2022-01-03","Drugi naslov","https://doi.org/10.1200/test"], [2,"2023"], [3,"2025"], [4,"2019"], [6,"2018"]);
  assert.deepEqual(usporediManifeste(a, b), {
    dodani: 1, nedostajuZaPregled: 1, izmijenjeni: 3, nepromijenjeni: 1,
    promjenePolja: { naslovi: 1, doi: 1, datumi: { precizniji: 1, "manje-precizan": 1, proturjecan: 1 } },
    povlacenje: "nepoznato", dopustenoIndeksiratiTekst: false,
  });
});

test("obje strane moraju imati usklađen manifest, bez dodatnih podataka i dozvola", () => {
  const a = izvoz([1,"2020"]), b = izvoz([1,"2021"]);
  for (const dodatak of [{ rights: "yes" }, { withdrawal: "withdrawn" }, { privatno: "ne objaviti" }]) {
    const krivi = { snimka: a.snimka, manifest: { ...a.manifest, records: [{ ...a.manifest.records[0], ...dodatak }] } };
    assert.throws(() => usporediManifeste(krivi, b), { message: "Manifest nije usklađen s javnim katalogom" });
    assert.throws(() => usporediManifeste(b, krivi), { message: "Manifest nije usklađen s javnim katalogom" });
  }
  assert.throws(() => usporediManifeste(a, { ...b, manifest: a.manifest }), /usklađen/);
});

test("različit redoslijed i ponavljanje redaka ne mijenjaju identitet", () => {
  const a = izvoz([1,"2020"], [2,"2021"]), b = izvoz([2,"2021"], [1,"2020"]);
  b.snimka = Buffer.concat([b.snimka, Buffer.from("\n"), b.snimka]);
  b.manifest.inventory_sha256 = sha(b.snimka);
  assert.deepEqual(usporediManifeste(a, b), usporediManifeste(a, a));
  assert.equal(usporediManifeste(a, b).nepromijenjeni, 2);
});
