// Lokalni demo: npm run demo, zatim http://127.0.0.1:4173. Baza je privremena i
// brise se pri gasenju, a ucitani rad postoji samo u memoriji. Uz `-- --web` rad se trazi i na
// internetu; dijelovi rada tada idu trazilicama, a s ANTHROPIC_API_KEY i Haiku, koji se placa.
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { HaikuPretraga } from "../src/agent/haiku.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { otvoriOrmar } from "../src/zbirke/ormar.ts";
import { napraviPretragu, type WebPretraga } from "../src/agent/pretraga-rada.ts";
import { Kljucevi } from "../src/baza/kljuc.ts";
import { GRANICE } from "../src/citanje/rad.ts";
import { imaModel, ucitajLabse } from "../src/model-labse.ts";
import { napraviApi } from "../src/servis/api.ts";
import { pokreniRadnika } from "../src/servis/radnik.ts";
import { lokalniPostgres } from "../test-baza/lokalni-postgres.ts";
import { DemoDomacin, napuni, napuniIzMape } from "./domacin.ts";
import { PRIMJER } from "./podaci.ts";

const VRATA = Number(process.env.PORT ?? 4173);
const PRIKAZ = ["izvjestaj.html", "izvjestaj.css", "izvjestaj.js", "dijelovi.js", "tekstovi.js", "objasni.js", "postavke.js", "stranica.js", "pisma/Literata-latin.woff2", "pisma/Literata-latin-ext.woff2"];
const DATOTEKE = new Map([["/", "../demo/index.html"], ...PRIKAZ.map((x): [string, string] => [`/prikaz/${x}`, `../prikaz/${x}`])]);
const VRSTE: Record<string, string> = { html: "text/html; charset=utf-8", css: "text/css; charset=utf-8", js: "text/javascript; charset=utf-8", woff2: "font/woff2" };

const { radovi, web, pamcenje, zbirke } = parseArgs({ options: { zbirke: { type: "string" }, radovi: { type: "string" }, web: { type: "boolean", default: false }, pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" } } }).values;
const { pool, ugasi } = await lokalniPostgres();
const kljucevi = new Kljucevi(randomBytes(32), 1), domacin = new DemoDomacin();
const model = imaModel() ? await ucitajLabse() : null;
if (!model) console.log("Usporedba po značenju je isključena. Model se preuzima naredbom: npm run model");
await napuni(pool, kljucevi, domacin, model);
const api = napraviApi(pool, kljucevi, domacin);
const ucitani: string[] = [];
let pretraga: WebPretraga | null = null;
if (web) {
  mkdirSync(dirname(pamcenje), { recursive: true });
  const opca = process.env.ANTHROPIC_API_KEY ? new HaikuPretraga() : undefined, trazi = napraviPretragu({ pamcenje: new Pamcenje(pamcenje), zbirke: zbirke ? otvoriOrmar(zbirke) : undefined, opca, rokMs: 8 * 60_000 });
  pretraga = async (t) => (await trazi(t)).web;
  console.log(opca ? "Internet se pretražuje i preko Haikua." : "Od interneta se pretražuju samo Narodne novine i već pročitane stranice (nema ANTHROPIC_API_KEY).");
}
const zaustavi = pokreniRadnika(pool, kljucevi, domacin, (g) => console.error(g.message), 200, model, pretraga);

async function obradi(z: Request): Promise<Response> {
  const put = new URL(z.url).pathname;
  if (put.startsWith("/api/")) return api(z);
  const datoteka = DATOTEKE.get(put);
  if (z.method === "GET" && datoteka) {
    const b = readFileSync(new URL(datoteka, import.meta.url));
    return new Response(web && put === "/" ? b.toString().replace("Rad ostaje na ovom računalu", "Dijelovi rada šalju se tražilicama na internetu. Datoteka rada ostaje na ovom računalu") : b, { headers: { "content-type": VRSTE[datoteka.split(".").at(-1)!] } });
  }
  const akter = await domacin.akter(z);
  if (akter && z.method === "POST" && put === "/demo/radovi") {
    const b = new Uint8Array(await z.arrayBuffer());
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
const server = createServer(async (q, r) => {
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
