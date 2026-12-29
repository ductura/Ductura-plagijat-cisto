// npm run model: preuzme LaBSE (1,9 GB) u mapu model/ i provjeri otisak svake
// datoteke. Salje se samo zahtjev za datoteku; nikakav tekst rada.
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { LABSE, MAPA_MODELA } from "../src/model-labse.ts";

async function otisak(put: string): Promise<string> {
  const h = createHash("sha256");
  await pipeline(createReadStream(put), h);
  return h.digest("hex");
}
for (const [ime, ocekivan] of Object.entries(LABSE.datoteke)) {
  const cilj = join(MAPA_MODELA, LABSE.ime, ime), dio = `${cilj}.dio`;
  if (existsSync(cilj) && await otisak(cilj) === ocekivan) { console.log(`${ime}: već postoji`); continue; }
  mkdirSync(dirname(cilj), { recursive: true });
  const r = await fetch(`https://huggingface.co/${LABSE.ime}/resolve/${LABSE.verzija}/${ime}`,
    { signal: AbortSignal.timeout(30 * 60_000) });
  if (!r.ok || !r.body) throw new Error(`${ime}: odgovor ${r.status}`);
  // Granica po datoteci: otisak na kraju provjerava sadrzaj, ali disk se ne
  // smije napuniti prije te provjere.
  let bajtova = 0;
  const ograniceno = async function* () {
    for await (const dioToka of Readable.fromWeb(r.body as import("node:stream/web").ReadableStream)) {
      bajtova += (dioToka as Buffer).length;
      if (bajtova > 2_500_000_000) throw new Error(`${ime}: datoteka je prevelika`);
      yield dioToka;
    }
  };
  try { await pipeline(ograniceno(), createWriteStream(dio)); }
  catch (g) { rmSync(dio, { force: true }); throw g; }
  if (await otisak(dio) !== ocekivan) { rmSync(dio); throw new Error(`${ime}: otisak se ne slaže`); }
  renameSync(dio, cilj);
  console.log(`${ime}: preuzeto`);
}
