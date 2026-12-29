// Jedna privatna zbirka po datoteci. Evidencija ne sadrži tekst ni ključ za dohvat.
// Izvor odobrenja mora biti pouzdani interni postupak, nikad HTTP zahtjev studenta.
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { provjeriManifest } from "./veritas-manifest.ts";
import { dozvolaIzvora } from "./uvoz/dozvola.ts";

export interface Izdanje {
  izvor:string; verzija:string; otisak:string; jezik:string; stranica:number;
  prava:string[]; cjelovit:boolean; provjerenJezik:boolean; provjerenIzvor:boolean;
}
const sha = (s:string) => /^[0-9a-f]{64}$/.test(s);
function adresa(s:string) {
  let u:URL;
  try { u=new URL(s); } catch { throw Error("Neispravna adresa izvora"); }
  if (u.protocol!=="https:" || u.username || u.password || u.href.includes("?") ||
    (u.hash && !/^#stranice=[1-9]\d*-[1-9]\d*$/.test(u.hash)))
    throw Error("Očekujem javni URL bez pristupnih parametara");
  return u.origin+u.pathname+u.hash;
}
export function evidencija(db:DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS katalog (
      url TEXT PRIMARY KEY, izvor TEXT NOT NULL, doi TEXT, datum TEXT NOT NULL,
      snimka TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS izdanja (
      izvor TEXT PRIMARY KEY, verzija TEXT NOT NULL, otisak TEXT NOT NULL,
      jezik TEXT NOT NULL, stranica INTEGER NOT NULL, licenca TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS po_otisku ON izdanja(otisak,jezik);
    CREATE TABLE IF NOT EXISTS opozvani (izvor TEXT PRIMARY KEY) STRICT;
    CREATE VIEW IF NOT EXISTS jedinstveni AS
      SELECT otisak, min(jezik) AS jezik FROM izdanja
      GROUP BY otisak HAVING min(jezik)=max(jezik);
  `);
  const upis = db.prepare("INSERT OR REPLACE INTO katalog VALUES(?,?,?,?,?)");
  const dodaj = db.prepare("INSERT INTO izdanja VALUES(?,?,?,?,?,?)");
  const blokiran = db.prepare("SELECT 1 FROM opozvani WHERE izvor=?");
  const postoji = db.prepare("SELECT * FROM izdanja WHERE izvor=?");
  function transakcija(f:()=>void) {
    db.exec("BEGIN IMMEDIATE");
    try { f(); db.exec("COMMIT"); }
    catch (e) { db.exec("ROLLBACK"); throw e; }
  }
  return {
    veritas(b:Uint8Array, manifest:unknown) {
      const redovi=provjeriManifest(b,manifest);
      const snimka=createHash("sha256").update(b).digest("hex");
      transakcija(()=> {
        db.exec("DELETE FROM katalog");
        for(const r of redovi) upis.run(r.url,r.izvor,r.doi,r.datum,snimka);
      });
    },
    upisi(redovi:Iterable<Izdanje>) {
      transakcija(()=> {
        for(const ulaz of redovi) {
          const r={...ulaz,izvor:adresa(ulaz.izvor)};
          if (!/^https:\/\/[^\s]+$/.test(r.izvor) || !sha(r.verzija) || !sha(r.otisak)
            || !/^[a-z]{2}$/.test(r.jezik) || !Number.isSafeInteger(r.stranica) || r.stranica<1
            || r.cjelovit!==true || r.provjerenIzvor!==true || r.provjerenJezik!==true
            || !Array.isArray(r.prava) || r.prava.length!==1
            || !/^https:\/\/creativecommons\.org\/(?:licenses\/by(?:-sa)?\/(?:[123]\.0|2\.5|4\.0)|publicdomain\/(?:zero|mark)\/1\.0)\/$/.test(r.prava[0])
            || !dozvolaIzvora(r.prava).ok || blokiran.get(r.izvor))
            throw Error("Izdanje nije odobreno");
          const p=postoji.get(r.izvor);
          if(p) {
            if(p.verzija!==r.verzija || p.otisak!==r.otisak || p.jezik!==r.jezik ||
              p.stranica!==r.stranica || p.licenca!==r.prava[0]) throw Error("Promjena zahtijeva pregled");
            continue;
          }
          dodaj.run(r.izvor,r.verzija,r.otisak,r.jezik,r.stranica,r.prava[0]);
        }
      });
    },
    opozovi(url:string) {
      const izvor=adresa(url);
      transakcija(()=>{
        db.prepare("INSERT OR IGNORE INTO opozvani VALUES(?)").run(izvor);
        db.prepare("DELETE FROM izdanja WHERE izvor=?").run(izvor);
      });
    },
    stanje() {
      const r=db.prepare(`SELECT (SELECT count(*) FROM katalog) AS zapisa,
        (SELECT count(*) FROM izdanja) AS izdanja, count(*) AS jedinstvenih,
        count(*) FILTER(WHERE jezik='hr') AS hrvatskih FROM jedinstveni`).get()!;
      return {...r,preostaloHr:Math.max(0,100000-Number(r.hrvatskih)),
        preostaloUkupno:Math.max(0,1000000-Number(r.jedinstvenih))};
    }
  };
}
