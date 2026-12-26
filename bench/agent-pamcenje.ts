// Koliko mjesta uzima pamćenje i koliko traje upit kad naraste. Bez mreže.
//   node bench/agent-pamcenje.ts [broj stranica, zadano 2000]
// Stvarne stranice daju veličinu, a umjetne (iste riječi, izmiješane) glasnoću baze za brzinu.
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliCompressSync } from "node:zlib";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import type { Izvor } from "./mjere/web.ts";

const broj = Number(process.argv[2] ?? 2_000), izvori: Izvor[] = JSON.parse(await readFile("podaci/web-tocnost/izvori.json", "utf8"));
const mapa = await mkdtemp(join(tmpdir(), "pamcenje-"));
let x = 1;
const slucajno = (n: number) => (x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0, (x >>> 0) % n);
try {
  const samo = new Pamcenje(join(mapa, "a.sqlite"), { smijeTekst: () => false });
  for (const i of izvori) samo.zapamti(i.id, i.tekst);
  const s = samo.stanje();
  const stvarne = { stranica: s.stranica, prosjekRijeci: Math.round(s.rijeci / s.stranica), tekstKB: izvori.reduce((z, i) => z + Buffer.byteLength(i.tekst), 0) / 1024 / izvori.length, brotliKB: izvori.reduce((z, i) => z + brotliCompressSync(i.tekst).length, 0) / 1024 / izvori.length, otisciKB: s.otisaka * 8 / 1024 / s.stranica, bajtovaPoRijeci: s.bajtova / s.rijeci };
  samo.zatvori();
  const put = join(mapa, "b.sqlite"), p = new Pamcenje(put, { smijeTekst: () => false }), rjecnik = izvori.flatMap((i) => i.tekst.split(/\s+/)), t0 = performance.now();
  for (const i of izvori) p.zapamti(i.id, i.tekst);
  for (let i = 0; i < broj; i++) p.zapamti(`https://umjetno.example/${i}`, Array.from({ length: 2000 }, () => rjecnik[slucajno(rjecnik.length)]).join(" "));
  const upis = performance.now() - t0, rad = Array.from({ length: 10_000 }, () => rjecnik[slucajno(rjecnik.length)]).join(" ") + " " + izvori[0].tekst.split(/\s+/).slice(20, 60).join(" ");
  p.kandidati(rad);
  const t1 = performance.now(), k = p.kandidati(rad), upit = performance.now() - t1, st = p.stanje();
  p.zatvori();
  const ishod = { datum: new Date().toISOString().slice(0, 10), stvarne, velika: { stranica: st.stranica, rijeci: st.rijeci, MB: (await stat(put)).size / 2 ** 20, bajtovaPoRijeci: st.bajtova / st.rijeci, upisMsPoStranici: upis / st.stranica, upitZaRadOd10000RijeciMs: upit, pravaStranicaNadjena: k.some((q) => q.url === izvori[0].id) } };
  await writeFile("bench/rezultati-agent-pamcenje.json", JSON.stringify(ishod, (_, q) => typeof q === "number" ? Math.round(q * 100) / 100 : q, 1) + "\n");
  console.log(ishod);
} finally { await rm(mapa, { recursive: true }); }
