import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { provjeriCcDokaz } from "../src/cc-dokaz.ts";

const ucitaj = (ime: string) => readFileSync(new URL("./primjeri/" + ime + ".pdf", import.meta.url));
const rad = ucitaj("rad");
const url = "https://primjer.invalid/članak.pdf";
const digest = "sha1:AYWRFMJKFSGMJAORFDCDUOLQGGMM5LXM";
const ref = { url, sha256: "9745e494a93164a68a5f8235009bb1a56bd6c10b98ac33b8dbb67535263d2934", stranica: 3 };

function zapis({ pdf = rad, verzija = "1.1", status = "200 OK", hash = digest, warc = "", http = "",
  duljina = String(pdf.length), pomak = 0 } = {}) {
  const h = Buffer.from("HTTP/1.1 " + status + "\r\n" + http +
    (duljina ? "Content-Length: " + duljina + "\r\n" : "") + "\r\n");
  const w = Buffer.from("WARC/" + verzija + "\r\nWARC-Type: response\r\nWARC-Target-URI: " + url +
    "\r\nWARC-Payload-Digest: " + hash + "\r\n" + warc + "Content-Length: " + (h.length + pdf.length + pomak) + "\r\n\r\n");
  return Buffer.concat([w, h, pdf, Buffer.from("\r\n\r\n")]);
}

test("WARC 1.0 i 1.1 s punim PDF-om vraćaju dokaz i upozorenje na nevidljivi tekst", async () => {
  for (const raw of [zapis(), zapis({ verzija: "1.0", duljina: "" })])
    assert.deepEqual(await provjeriCcDokaz(raw, ref), { ok: true, dopustenoIndeksiratiTekst:false, tekstBezPrikaza:true, ...ref, digest, bajtova: rad.length });
});

test("odbija skraćen, spojen, dvosmislen ili tuđi WARC zapis", async () => {
  for (const raw of [zapis({ pomak: 1 }), zapis({ pomak: -1 }), zapis().subarray(0, -1), Buffer.concat([zapis(), zapis()]),
    ...["WARC-Truncated: length", "warc-target-uri: " + url, "Content-Length: 1", "WARC-Payload-Digest: " + digest]
      .map(redak => zapis({ warc: redak + "\r\n" }))])
    assert.deepEqual(await provjeriCcDokaz(raw, ref), { ok: false, razlog: "warc" });
  assert.deepEqual(await provjeriCcDokaz(zapis(), { ...ref, url: url + "?x" }), { ok: false, razlog: "warc" });
});

test("HTTP mora sadržavati cijeli odgovor bez sukobljenih duljina", async () => {
  for (const raw of [zapis({ status: "206 Partial Content" }), zapis({ duljina: "1" }), zapis({ duljina: rad.length + "x" }),
    ...["Content-Range: bytes 0-5/10", "content-length: " + rad.length, "Transfer-Encoding: chunked"]
      .map(redak => zapis({ http: redak + "\r\n" }))])
    assert.deepEqual(await provjeriCcDokaz(raw, ref), { ok: false, razlog: "http" });
});

test("provjera oznaka PDF-a, arhivskog sažetka, neovisnog SHA-256 i broja stranica", async () => {
  for (const pdf of [rad.subarray(1), rad.subarray(0, -6)])
    assert.deepEqual(await provjeriCcDokaz(zapis({ pdf }), ref), { ok: false, razlog: "pdf" });
  const pdf = Buffer.from(rad);
  pdf[200] ^= 1;
  assert.deepEqual(await provjeriCcDokaz(zapis({ pdf }), ref), { ok: false, razlog: "digest" });
  assert.deepEqual(await provjeriCcDokaz(zapis(), { ...ref, sha256: "0".repeat(64) }), { ok: false, razlog: "sha256" });
  assert.deepEqual(await provjeriCcDokaz(zapis(), { ...ref, stranica: 2 }), { ok: false, razlog: "stranice" });
});

test("ni valjani sažeci ne odobravaju nečitljivu stranicu ili aktivnu skriptu", async () => {
  for (const [ime, hash, stranica, razlog] of [
    ["djelomicno", "sha1:WXDJ6VSEYRUQOF4NPQ432HRMLNYXGMU5", 5, "tekst"],
    ["skripta", "sha1:BK42FZFDKZWBLYN6KCMG5U765VB6J7TC", 2, "citanje"],
  ] as const) {
    const pdf = ucitaj(ime);
    const sha256 = createHash("sha256").update(pdf).digest("hex");
    assert.deepEqual(await provjeriCcDokaz(zapis({ pdf, hash }), { url, sha256, stranica }), { ok: false, razlog });
  }
});
