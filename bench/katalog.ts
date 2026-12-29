// Jedna nova datoteka, bez mrežnog dohvata Veritasa. Jedini izravan izvor je zbornik.
import { DatabaseSync } from "node:sqlite";
import { chmodSync, readFileSync, mkdtempSync, linkSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { evidencija } from "../src/evidencija.ts";
import { sabor } from "./hr-sabor.ts";

export function zbornik(radovi:Iterable<{prva:number;zadnja:number;otisak:string}>) {
  return Array.from(radovi,r=>({
    izvor:"https://zssib.hr/images/zbornik_zssib.pdf#stranice="+r.prva+"-"+r.zadnja,
    verzija:"e257d4ae7806aee255a0d5dacdd183de2295a3249416452cbf7d6b1ae2eb4ec6",
    otisak:r.otisak,jezik:"hr",stranica:r.zadnja-r.prva+1,
    prava:["https://creativecommons.org/licenses/by/4.0/"],
    cjelovit:true,provjerenJezik:true,provjerenIzvor:true,
  }));
}
if (import.meta.main) {
  const [ulaz,manifest,izlaz]=process.argv.slice(2);
  if (!izlaz) throw Error("Očekujem inventory.jsonl, manifest.json i novu privatnu SQLite datoteku");
  const mapa=mkdtempSync(join(dirname(izlaz),".priprema-"));
  const put=join(mapa,"katalog.sqlite");
  try {
    const db=new DatabaseSync(put);
    try {
      const e=evidencija(db);
      e.veritas(readFileSync(ulaz),JSON.parse(readFileSync(manifest,"utf8")));
      e.upisi(zbornik(await sabor()));
      db.exec("PRAGMA optimize");
    } finally { db.close(); }
    chmodSync(put,0o600);
    linkSync(put,izlaz);
  } finally { rmSync(mapa,{recursive:true}); }
}
