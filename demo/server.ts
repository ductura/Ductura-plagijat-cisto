// Lokalni demo: npm run demo, zatim http://127.0.0.1:4173. Baza je privremena i
// brise se pri gasenju, a ucitani rad postoji samo u memoriji.
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { GRANICE } from "../src/citanje/rad.ts";
import { imaModel, ucitajLabse, znacenjeUkljuceno } from "../src/model-labse.ts";
import { OgranicenjeZahtjeva } from "../src/servis/granice.ts";
import { napraviApi } from "../src/servis/api.ts";
import { pokreniRadnika } from "../src/servis/radnik.ts";
import { lokalniPostgres } from "../test-baza/lokalni-postgres.ts";
import { DemoDomacin, napuni, napuniIzMape } from "./domacin.ts";
import { PRIMJER } from "./podaci.ts";

const VRATA = Number(process.env.PORT ?? 4173);
const PRIKAZ = ["izvjestaj.html", "izvjestaj.css", "izvjestaj.js", "dijelovi.js", "tekstovi.js", "stranica.js", "pisma/Literata-latin.woff2", "pisma/Literata-latin-ext.woff2"];
const DATOTEKE = new Map([["/", "../demo/index.html"], ...PRIKAZ.map((x): [string, string] => [`/prikaz/${x}`, `../prikaz/${x}`])]);
const VRSTE: Record<string, string> = { html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", woff2: "font/woff2" };

const { radovi } = parseArgs({ options: { radovi: { type: "string" } } }).values;
const { pool, ugasi } = await lokalniPostgres();
const kljucevi = new Kljucevi(randomBytes(32), 1), domacin = new DemoDomacin();
const model = znacenjeUkljuceno() && imaModel() ? await ucitajLabse() : null;
if (!model) console.log("Usporedba po značenju je isključena (zadano). Uključuje se s ZNACENJE=1 nakon preuzimanja modela: npm run model");
await napuni(pool, kljucevi, domacin, model);
const api = napraviApi(pool, kljucevi, domacin);
const ucitani: string[] = [];
/** Demo drzi ucitane radove u memoriji, pa broj i ukupna velicina imaju granicu. */
const NAJVISE_UCITANIH = 50, NAJVISE_UCITANIH_BAJTOVA = 200_000_000;
let ucitanihBajtova = 0;
const ucitavanja = new OgranicenjeZahtjeva(20, 60_000);
const zaustavi = pokreniRadnika(pool, kljucevi, domacin, (g) => console.error(g.message), 200, model);

async function obradi(z: Request): Promise<Response> {
  const put = new URL(z.url).pathname;
  if (put.startsWith("/api/")) return api(z);
  const datoteka = DATOTEKE.get(put);
  if (z.method === "GET" && datoteka) {
    return new Response(readFileSync(new URL(datoteka, import.meta.url)), { headers: { "content-type": VRSTE[datoteka.split(".").at(-1)!], "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "cache-control": "no-store" } });
  }
  const akter = await domacin.akter(z);
  if (akter && z.method === "POST" && put === "/demo/radovi") {
    const cekaj = ucitavanja.provjeri(akter.osobaId);
    if (cekaj > 0) return Response.json({ greska: "previse-ucitavanja", cekaj }, { status: 429, headers: { "retry-after": String(cekaj) } });
    const b = new Uint8Array(await z.arrayBuffer());
    if (ucitani.length >= NAJVISE_UCITANIH || ucitanihBajtova + b.length > NAJVISE_UCITANIH_BAJTOVA)
      return Response.json({ greska: "demo-je-pun" }, { status: 413 });
    ucitanihBajtova += b.length;
    const radId = domacin.dodaj("student", b.length > 0 ? b : Buffer.from(PRIMJER));
    // U demou je svako ucitavanje nova verzija istog rada.
    domacin.radovi.get(radId)!.ostaleVerzije = [...ucitani];
    ucitani.push(radId);
    return Response.json({ radId }, { status: 201 });
  }
  const m = /^\/demo\/radovi\/([0-9a-f-]{36})\/predaj$/.exec(put);
  const rad = m && domacin.radovi.get(m[1]);
  if (akter && rad && z.method === "POST" && akter.osobaId === rad.studentId) {
    rad.predano ??= new Date();
    return Response.json({ radId: m[1] });
  }
  return new Response("Nije pronađeno", { status: 404 });
}

let gasi = false;
const server = createServer({ headersTimeout: 10_000, requestTimeout: 120_000 }, async (q, r) => {
  try {
    // Samo ovaj stroj: zahtjev s drugim imenom hosta ne prolazi.
    if (q.headers.host !== `127.0.0.1:${VRATA}` && q.headers.host !== `localhost:${VRATA}`) { r.writeHead(403).end(); return; }
    const dijelovi: Buffer[] = [];
    let n = 0;
    for await (const d of q) {
      if ((n += d.length) > GRANICE.bajtova) { r.writeHead(413, { connection: "close" }).end(); return; }
      dijelovi.push(d);
    }
    const prekid = new AbortController();
    r.once("close", () => prekid.abort());
    const o = await obradi(new Request(`http://${q.headers.host}${q.url}`, {
      signal: prekid.signal,
      method: q.method, headers: Object.entries(q.headers).filter((h): h is [string, string] => typeof h[1] === "string"),
      body: n > 0 ? Buffer.concat(dijelovi) : undefined,
    }));
    r.writeHead(o.status, Object.fromEntries(o.headers)).end(Buffer.from(await o.arrayBuffer()));
  } catch (g) {
    console.error(g);
    if (!r.headersSent) r.writeHead(500);
    r.end();
  }
}).listen(VRATA, "127.0.0.1", () => console.log(`Demo radi na http://127.0.0.1:${VRATA}`));
server.maxConnections = 64;

// Uz model dug rad traje i do pola minute, pa demo radi vec tijekom uvoza.
if (radovi) napuniIzMape(radovi, pool, kljucevi, domacin, model, (n) => console.log(`U zbirci: ${n}`)).then(
  (r) => console.log(`Uvezeno radova: ${r.uvezeno} od ${r.pregledano}. Preskočeno: ${JSON.stringify(r.preskoceno)}`),
  (g) => { if (!gasi) console.error(`Uvoz iz mape nije uspio: ${g.message}`); });

for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, async () => {
  if (gasi) return;
  gasi = true;
  server.close();
  server.closeAllConnections();
  await zaustavi();
  await ugasi();
  process.exit(0);
});
