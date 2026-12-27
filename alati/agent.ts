// Istraga jednog rada na internetu.
//   npm run agent -- rad.docx [--agenata 8] [--pamcenje podaci/pamcenje.sqlite] [--opcih 30] [--izvjestaj podaci/izvjestaj.html]
// Bez kljuca radi pamcenje i izravna pretraga. S ANTHROPIC_API_KEY ukljucuje se i Haiku, koji se placa.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { Arhiva } from "../src/agent/arhiva.ts";
import { Citac } from "../src/agent/citac.ts";
import { HaikuPretraga } from "../src/agent/haiku.ts";
import { izvjestajHtml, podaciIzvjestaja } from "../src/agent/izvjestaj.ts";
import { spremiKopije } from "../src/agent/kopije.ts";
import { istrazi } from "../src/agent/istraga.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { procitajRad } from "../src/citanje/index.ts";
import { izravne } from "../src/agent/pretraga-rada.ts";

const { values: v, positionals: [put] } = parseArgs({ allowPositionals: true, options: { agenata: { type: "string", default: "8" }, pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" }, opcih: { type: "string", default: "30" }, izvjestaj: { type: "string", default: "podaci/izvjestaj.html" } } });
if (!put) throw new Error("navedi datoteku rada (PDF, DOCX ili TXT)");
const agenata = Number(v.agenata), najviseOpcih = Number(v.opcih);
if (!(agenata >= 1) || !(najviseOpcih >= 0)) throw new Error("--agenata i --opcih su brojevi");
const bajtovi = await readFile(put), rad = put.endsWith(".txt") ? { ok: true as const, rad: { tekst: bajtovi.toString("utf8") } } : await procitajRad(bajtovi);
if (!rad.ok) throw new Error(rad.razlog);
await mkdir(dirname(v.pamcenje), { recursive: true });
const pamcenje = new Pamcenje(v.pamcenje), citac = new Citac(undefined, new Arhiva()), haiku = process.env.ANTHROPIC_API_KEY ? new HaikuPretraga() : undefined;
const r = await istrazi(rad.rad.tekst, { pamcenje, otvori: citac.tekst, pusti: citac.pusti, agenata, najviseOpcih, opca: haiku, trazilice: izravne(citac.bajtovi) });
for (const n of r.nalazi) console.log(`${n.rijeci} riječi (${n.kategorija})${n.izPamcenja ? ", iz pamćenja" : ""}: ${n.url}\n   ${rad.rad.tekst.slice(n.pocetak, n.kraj).replace(/\s+/g, " ").slice(0, 160)}`);
console.log({ odlomaka: r.odlomaka, sIzvorom: r.rijeseno, nepretrazeno: r.nepretrazeno, ...r.trosak, usd: haiku?.usd ?? 0, greske: r.greske, pamcenje: pamcenje.stanje() });
await mkdir(dirname(v.izvjestaj), { recursive: true });
const datum = new Date().toLocaleDateString("hr-HR", { timeZone: "Europe/Zagreb" }), izvori = r.izvori.map((i) => ({ ...i, naslov: citac.naslovi.get(i.url), pdf: citac.pdf.get(i.url), html: citac.html.get(i.url) }));
const podaci = podaciIzvjestaja(rad.rad.tekst, izvori, datum);
if (podaci.izvjestaj.pokrivenih) console.log(`Izostavljeno kratkih podudaranja koja pokriva dulji nalaz: ${podaci.izvjestaj.pokrivenih}.`);
await spremiKopije(v.izvjestaj, izvori, podaci, datum);
await writeFile(v.izvjestaj, izvjestajHtml(podaci));
console.log(`Izvještaj: ${v.izvjestaj}`);
if (!haiku) console.log("Pretraga cijelog weba nije uključena (nema ANTHROPIC_API_KEY): provjereni su pamćenje, znanstveni radovi (OpenAIRE, OpenAlex) i Narodne novine.");
pamcenje.zatvori();
