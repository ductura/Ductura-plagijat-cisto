// Jedan lokalni, već raspakirani zapis. Provjera cjelovitosti ne utvrđuje licenciju.
import { createHash } from "node:crypto";
import { procitajRad } from "./citanje/index.ts";
import { GRANICE } from "./citanje/rad.ts";

export type CcReferenca = { url: string; sha256: string; stranica: number };
export type CcDokaz = (CcReferenca & { ok: true; dopustenoIndeksiratiTekst: false; tekstBezPrikaza: boolean; bajtova: number; digest: string })
  | { ok: false; razlog: "referenca" | "warc" | "http" | "pdf" | "digest" | "sha256" | "citanje" | "stranice" | "tekst" };

const limit = 64 * 1024;
const kraj = Buffer.from("\r\n\r\n");
const jedinstvena = new Set(["content-length", "content-encoding", "warc-type", "warc-target-uri", "warc-payload-digest"]);

function zaglavlje(b: Buffer) {
  const i = b.subarray(0, limit).indexOf(kraj);
  if (i < 0) return;
  const [prvi, ...redci] = b.toString("latin1", 0, i).split("\r\n");
  if (/[\x00-\x1f\x7f]/.test(prvi)) return;
  const polja = new Map<string, string>();
  for (const redak of redci) {
    const m = /^([!#$%&'*+.^_\x60|~0-9A-Za-z-]+):([^\x00-\x08\x0a-\x1f\x7f]*)$/.exec(redak);
    if (!m) return;
    const kljuc = m[1].toLowerCase();
    if (polja.has(kljuc) && jedinstvena.has(kljuc)) return;
    polja.set(kljuc, m[2].replace(/^[ \t]+|[ \t]+$/g, ""));
  }
  return { prvi, polja, tijelo: b.subarray(i + kraj.length) };
}

function duljina(s: string | undefined, n: number) {
  return s !== undefined && /^\d+$/.test(s) && Number(s) === n;
}

// WARC-Payload-Digest iz Veritas warc11 koristi SHA-1 u Base32. Zasebno tražimo SHA-256.
function warcDigest(pdf: Buffer) {
  let s = "sha1:", bitova = 0, z = 0;
  for (const b of createHash("sha1").update(pdf).digest()) {
    z = (z << 8) | b;
    bitova += 8;
    while (bitova >= 5) {
      bitova -= 5;
      s += "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[(z >>> bitova) & 31];
    }
  }
  return s;
}

/** URL, SHA-256 bajtova PDF-a i broj stranica dolaze iz neovisne evidencije. */
export async function provjeriCcDokaz(raw: Uint8Array, { url, sha256, stranica }: CcReferenca): Promise<CcDokaz> {
  if (typeof url !== "string" || !/^https?:\/\/[^\s]+$/i.test(url) || !URL.canParse(url)
      || typeof sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(sha256)
      || !Number.isSafeInteger(stranica) || stranica < 1 || stranica > GRANICE.stranica)
    return { ok: false, razlog: "referenca" };
  if (raw.length > GRANICE.bajtova + 2 * limit + kraj.length) return { ok: false, razlog: "warc" };
  const w = zaglavlje(Buffer.from(raw));
  if (!w || !/^WARC\/1\.[01]$/.test(w.prvi) || w.polja.get("warc-type") !== "response"
      || w.polja.has("warc-truncated") || w.polja.get("warc-target-uri") !== Buffer.from(url).toString("latin1")
      || !duljina(w.polja.get("content-length"), w.tijelo.length - kraj.length)
      || !w.tijelo.subarray(-kraj.length).equals(kraj)) return { ok: false, razlog: "warc" };

  const h = zaglavlje(w.tijelo.subarray(0, -kraj.length));
  if (!h || !/^HTTP\/(?:1\.[01]|2(?:\.0)?) 200(?: |$)/.test(h.prvi)
      || h.polja.has("content-range") || h.polja.has("transfer-encoding")
      || (h.polja.get("content-encoding") ?? "identity").toLowerCase() !== "identity"
      || (h.polja.has("content-length") && !duljina(h.polja.get("content-length"), h.tijelo.length)))
    return { ok: false, razlog: "http" };
  const pdf = h.tijelo;
  let krajPdf = pdf.length;
  while (krajPdf && [9, 10, 12, 13, 32].includes(pdf[krajPdf - 1])) krajPdf--;
  if (pdf.length > GRANICE.bajtova || pdf.toString("latin1", 0, 5) !== "%PDF-"
      || pdf.toString("latin1", krajPdf - 5, krajPdf) !== "%%EOF") return { ok: false, razlog: "pdf" };
  const digest = warcDigest(pdf);
  if (digest !== w.polja.get("warc-payload-digest")) return { ok: false, razlog: "digest" };
  sha256 = sha256.toLowerCase();
  if (createHash("sha256").update(pdf).digest("hex") !== sha256) return { ok: false, razlog: "sha256" };

  const r = await procitajRad(pdf);
  if (!r.ok || r.rad.format !== "pdf" || r.rad.skripta) return { ok: false, razlog: "citanje" };
  if (r.rad.stranica !== stranica) return { ok: false, razlog: "stranice" };
  const znakova = new Uint32Array(stranica);
  for (const d of r.rad.dijelovi) if (d.mjesto.vrsta === "stranica")
    znakova[d.mjesto.stranica - 1] += r.rad.tekst.slice(d.pocetak, d.kraj).trim().length;
  const tekstBezPrikaza = r.rad.zapazanja.some(x => x.vrsta === "tekst-bez-prikaza");
  if (r.rad.neprocitaneStranice.length || znakova.filter(n => n > 100).length < 0.8 * stranica)
    return { ok: false, razlog: "tekst" };
  return { ok: true, dopustenoIndeksiratiTekst:false, tekstBezPrikaza, url, sha256, stranica, bajtova: pdf.length, digest };
}
