import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { provjeriManifest } from "../src/veritas-manifest.ts";

const hash = (x: string | Buffer) => createHash("sha256").update(x).digest("hex");
const red = {source:"Hrčak",url:"https://hrcak.srce.hr/42",title:"Šuma",date:"2020"};
const ulaz = Buffer.from(JSON.stringify(red) + "\r\n");
const zapis = {source:red.source, source_id:"42", url:red.url, doi:null, date:red.date,
  date_precision:"year", status:"present", withdrawal:"unknown", rights:"unknown",
  full_text_indexing:false,
  metadata_sha256:hash('{"date":"2020","source":"Hrčak","title":"Šuma","url":"https://hrcak.srce.hr/42"}')};
const manifest = {schema:"veritas.inventory-manifest.v1", inventory_sha256:hash(ulaz), records:[zapis]};

test("manifest: izvorni ID i godina bez izmišljanja prava ili datuma", () => {
  const [m] = provjeriManifest(ulaz, manifest);
  assert.equal(m.datum, "2020");
  assert.equal(m.dopustenoIndeksiratiTekst, false);
  assert.throws(() => provjeriManifest(ulaz.subarray(0,-1), manifest), /usklađen/);
  assert.throws(() => provjeriManifest(Buffer.alloc(0), manifest), /Prazan/);
});
test("manifest: odbij promjenu sheme, prava, statusa, preciznosti ili identiteta", () => {
  for (const promjena of [{full_text_indexing:true},{rights:"yes"},{withdrawal:"removed"},
    {date_precision:"day"},{source_id:"43"},{metadata_sha256:"x"},{title:"novo"}])
    assert.throws(() => provjeriManifest(ulaz,{...manifest, records:[{...zapis,...promjena}]}), /usklađen/);
  assert.throws(() => provjeriManifest(ulaz,{...manifest, schema:"v2"}), /usklađen/);
});
