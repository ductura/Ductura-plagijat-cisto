// Servis provjere podudarnosti za lokalnu Ducturu: npm run ugradnja -- --primjeri --web
// Baza je privremena i nestaje gasenjem. Pretraga interneta je iskljucena bez --web, a usporedba po znacenju uvijek.
// Literatura se usporedjuje s popisom Hrcka i Dabra: s LEKTA_URL i LEKTA_KLJUC iz Lektine baze, inace iz datoteke --popis.
// Uz --web strani se radovi traze i u Crossrefu: salju se samo naslov, prezime, godina i DOI iz literature.
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { DemoDomacin, napuni } from "../demo/domacin.ts";
import { HaikuPretraga } from "../src/agent/haiku.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { napraviPretragu, type WebPretraga } from "../src/agent/pretraga-rada.ts";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { Crossref } from "../src/crossref.ts";
import { GRANICE } from "../src/citanje/rad.ts";
import { LektinPopis, LokalniPopis } from "../src/popis-radova.ts";
import { pokreniRadnika } from "../src/servis/radnik.ts";
import { napraviUgradnju, UgradjeniDomacin } from "../src/servis/ugradnja.ts";
import { lokalniPostgres } from "../test-baza/lokalni-postgres.ts";

const { web, pamcenje, primjeri, popis: datotekaPopisa } = parseArgs({ options: { web: { type: "boolean", default: false }, pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" }, primjeri: { type: "boolean", default: false }, popis: { type: "string", default: "podaci/popis-radova.sqlite" } } }).values;
const VRATA = Number(process.env.PORT ?? 4180), tajna = process.env.PODUDARNOST_TAJNA ?? "";
if (tajna.length < 32) { console.error("Postavite PODUDARNOST_TAJNA (barem 32 znaka), istu kao DUCTURA_SIMILARITY_SECRET u Ducturi."); process.exit(1); }
const { pool, ugasi } = await lokalniPostgres(), kljucevi = new Kljucevi(randomBytes(32), 1);
const izvori = primjeri ? new DemoDomacin() : null;
if (izvori) await napuni(pool, kljucevi, izvori);
const { LEKTA_URL, LEKTA_KLJUC } = process.env, popis = LEKTA_URL && LEKTA_KLJUC ? new LektinPopis(LEKTA_URL, LEKTA_KLJUC) : existsSync(datotekaPopisa) ? new LokalniPopis(datotekaPopisa) : null;
console.log(popis ? "Navedena literatura uspoređuje se s popisom Hrčka i Dabra." : "Popisa radova nema, pa se literatura ne provjerava.");
const domacin = new UgradjeniDomacin(izvori), ugradnja = napraviUgradnju(pool, kljucevi, domacin, tajna, popis, web ? new Crossref() : null);
let pretraga: WebPretraga | null = null;
if (web) {
  mkdirSync(dirname(pamcenje), { recursive: true });
  const trazi = napraviPretragu({ pamcenje: new Pamcenje(pamcenje), opca: process.env.ANTHROPIC_API_KEY ? new HaikuPretraga() : undefined, rokMs: 8 * 60_000 });
  pretraga = async (...x) => (await trazi(...x)).web;
}
console.log(web ? "Pretraga interneta je uključena: dijelovi rada šalju se tražilicama." : "Pretraga interneta je isključena.");
const zaustavi = pokreniRadnika(pool, kljucevi, domacin, (g) => console.error(g.message), 200, null, pretraga);

const server = createServer(async (q, r) => {
  try {
    const dijelovi: Buffer[] = [];
    let n = 0;
    for await (const d of q) {
      if ((n += d.length) > GRANICE.bajtova * 1.4) { r.writeHead(413, { connection: "close" }).end(); return; }
      dijelovi.push(d);
    }
    const prekid = new AbortController();
    r.once("close", () => prekid.abort());
    const o = await ugradnja(new Request(`http://ugradnja${q.url}`, { signal: prekid.signal, method: q.method,
      headers: { authorization: q.headers.authorization ?? "" }, body: n > 0 ? Buffer.concat(dijelovi) : undefined }));
    r.writeHead(o.status, Object.fromEntries(o.headers)).end(Buffer.from(await o.arrayBuffer()));
  } catch (g) {
    console.error((g as Error).message);
    if (!r.headersSent) r.writeHead(500);
    r.end();
  }
}).listen(VRATA, "127.0.0.1", () => console.log(`Servis radi na http://127.0.0.1:${VRATA}`));

let gasi = false;
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, async () => {
  if (gasi) return;
  gasi = true;
  server.close(); server.closeAllConnections();
  await zaustavi(); await ugasi();
  process.exit(0);
});
