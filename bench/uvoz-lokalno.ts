// Probni uvoz u privremenu lokalnu bazu, koja se na kraju brise:
//   node bench/uvoz-lokalno.ts hrcak 2023-06-07 5
import { Kljucevi } from "../src/baza/kljuc.ts";
import { obrisiJavniIzvor, upisiJavniIzvor, zbirkaZaRad } from "../src/baza/pg-zbirka.ts";
import { provjeriPodudarnost } from "../src/provjera.ts";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";
import { KATALOZI, type Katalog } from "../src/uvoz/katalog.ts";
import { uvezi } from "../src/uvoz/uvoz.ts";
import { lokalniPostgres } from "../test-baza/lokalni-postgres.ts";

const [, , katalog, od, broj] = process.argv;
if (!(katalog in KATALOZI)) throw new Error("katalog je hrcak ili dabar");
const kljucevi = new Kljucevi(crypto.getRandomValues(new Uint8Array(32)), 1);
const { pool, ugasi } = await lokalniPostgres();
try {
  const uzorci: string[] = [];
  const ishod = await uvezi(katalog as Katalog, new PristojnaMreza(), {
    upisi: async (i, t) => { await upisiJavniIzvor(pool, kljucevi, i, t); uzorci.push(t.split(/\s+/).slice(300, 340).join(" ")); },
    obrisi: (id) => obrisiJavniIzvor(pool, id),
  }, { od, najviseIzvora: Number(broj ?? 5), najviseStranica: 3 });
  console.log(JSON.stringify(ishod));
  let nadeno = 0;
  for (const u of uzorci) {
    const r = provjeriPodudarnost(u, await zbirkaZaRad(pool, kljucevi, "aaaaaaaa-0000-4000-8000-000000000001", { id: "x", studentId: "11111111-0000-4000-8000-000000000001" }, u));
    if (r.podudarneRijeci > 0) nadeno++;
  }
  console.log(`doslovni odlomak od 40 rijeci pronadjen: ${nadeno}/${uzorci.length}`);
} finally { await ugasi(); }
