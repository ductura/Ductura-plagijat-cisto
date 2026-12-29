// Isključivo sintetički test evidencije, bez datoteka korisnika i mreže.
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { evidencija } from "../src/evidencija.ts";

const mapa=mkdtempSync(join(tmpdir(),"kapacitet-"));
const put=join(mapa,"pokus.sqlite");
const db=new DatabaseSync(put);
try {
  const e=evidencija(db), pocetak=performance.now();
  function* paket(k:number) {
    for(let i=k;i<k+5000;i++) {
      const otisak=createHash("sha256").update(String(i)).digest("hex");
      yield {izvor:"https://primjer.invalid/"+i, verzija:otisak, otisak,
        jezik:i<100000?"hr":"en", stranica:10, prava:["https://creativecommons.org/licenses/by/4.0/"],
        cjelovit:true, provjerenIzvor:true, provjerenJezik:true};
    }
  }
  for(let k=0;k<1000000;k+=5000) e.upisi(paket(k));
  const kraj=performance.now();
  const stanje=e.stanje();
  assert.equal(stanje.jedinstvenih,1000000);
  assert.equal(stanje.hrvatskih,100000);
  console.log({sinteticki:true,upisMs:Math.round(kraj-pocetak),brojanjeMs:Math.round(performance.now()-kraj),
    bajtova:statSync(put).size, ...stanje});
} finally { db.close(); rmSync(mapa,{recursive:true}); }
