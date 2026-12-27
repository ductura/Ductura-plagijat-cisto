// Puni pamcenje agenta cijelom hrvatskom Wikipedijom iz sluzbene kopije.
//   npm run wikipedija [-- --datoteka podaci/hrwiki.json.bz2] [--pamcenje podaci/pamcenje.sqlite]
// Bez datoteke preuzima najnoviju kopiju (oko 560 MB). Raspakirava Python, jer Node ne cita bzip2.
import { spawn } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { uveziWikipediju } from "../src/agent/wikipedija.ts";

const { values: v } = parseArgs({ options: { datoteka: { type: "string" }, pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" } } });
const OSNOVA = "https://dumps.wikimedia.org/other/cirrus_search_index/", ZAGLAVLJE = { headers: { "user-agent": "podudarnost-uvoz/0.1" } };
const dohvati = async (u: string) => { const r = await fetch(u, ZAGLAVLJE); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r; };

async function preuzmi(): Promise<string> {
  const dani = [...(await (await dohvati(OSNOVA)).text()).matchAll(/href="(\d{8})\/"/g)].map((m) => m[1]).sort().reverse();
  for (const dan of dani) {
    const mapa = `${OSNOVA}${dan}/index_name=hrwiki_content/`, popis = await dohvati(mapa).then((r) => r.text()).catch(() => ""), ime = /href="(hrwiki_content-\d{8}-00000\.json\.bz2)"/.exec(popis)?.[1];
    // Bez oznake _SUCCESS kopija se jos zapisuje.
    if (!ime || !popis.includes("_SUCCESS")) continue;
    const cilj = `podaci/${ime}`;
    if (existsSync(cilj)) return cilj;
    console.log(`Preuzimam ${ime}`);
    await mkdir("podaci", { recursive: true });
    await pipeline(Readable.fromWeb((await dohvati(mapa + ime)).body!), createWriteStream(`${cilj}.dio`));
    await rename(`${cilj}.dio`, cilj);
    return cilj;
  }
  throw new Error("nema gotove kopije");
}

const datoteka = v.datoteka ?? await preuzmi(), dan = /(\d{4})(\d\d)(\d\d)/.exec(datoteka);
// Uz izvor pise datum kopije, a ne datum uvoza.
const kopija = dan ? Date.UTC(Number(dan[1]), Number(dan[2]) - 1, Number(dan[3])) : Date.now();
await mkdir(dirname(v.pamcenje), { recursive: true });
const pamcenje = new Pamcenje(v.pamcenje, { sada: () => kopija });
const py = spawn(process.platform === "win32" ? "python" : "python3", ["-I", "-c", "import bz2,shutil,sys; shutil.copyfileobj(bz2.open(sys.argv[1]), sys.stdout.buffer, 1<<20)", datoteka], { stdio: ["ignore", "pipe", "inherit"] });
const kraj = new Promise<void>((da, ne) => { py.on("error", ne); py.on("close", (k) => k === 0 ? da() : ne(new Error(`raspakiravanje nije uspjelo (${k})`))); });
const pocetak = Date.now(), n = await uveziWikipediju(createInterface({ input: py.stdout, crlfDelay: Infinity }), pamcenje, (x) => { if (x % 20_000 === 0) console.log(`${x} članaka, ${Math.round((Date.now() - pocetak) / 1000)} s`); });
await kraj;
console.log({ clanaka: n, sekundi: Math.round((Date.now() - pocetak) / 1000), pamcenje: pamcenje.stanje() });
pamcenje.zatvori();
