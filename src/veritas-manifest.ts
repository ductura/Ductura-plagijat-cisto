// Neobvezna provjera konzistentnosti javnog izvoza i zasebne datoteke
// Veritas/bridge_metadata.py. Ne potvrđuje autentičnost, prava ni povlačenje.
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { procitajVeritas } from "./veritas-metapodaci.ts";

const sha = (ulaz: Uint8Array | string) => createHash("sha256").update(ulaz).digest("hex");

export function provjeriManifest(snimka: Uint8Array, manifest: unknown) {
  const tekst = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(snimka);
  const zapisi = procitajVeritas(tekst.split(/\r\n|\n|\r/));
  if (!zapisi.length) throw Error("Prazan katalog");
  const records = zapisi.map(({izvor: source, url, naslov: title, datum: date, doi}) => {
    // Redoslijed polja kao json.dumps(sort_keys=True) za dvije podržane sheme.
    const red = source === "Hrčak" ? {date, source, title, url} : {date, doi, source, title, url};
    return {
      source, source_id: url.slice(url.lastIndexOf("/") + 1), url, doi, date,
      date_precision: date.length === 4 ? "year" : "day", status: "present",
      withdrawal: "unknown", rights: "unknown", full_text_indexing: false,
      metadata_sha256: sha(JSON.stringify(red)),
    };
  });
  const ocekuje = {schema: "veritas.inventory-manifest.v1", inventory_sha256: sha(snimka), records};
  if (!isDeepStrictEqual(manifest, ocekuje)) throw Error("Manifest nije usklađen s javnim katalogom");
  return zapisi;
}
