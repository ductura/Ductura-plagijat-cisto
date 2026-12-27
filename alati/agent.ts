// Istraga jednog rada na internetu.
//   npm run agent -- rad.docx [--agenata 8] [--pamcenje podaci/pamcenje.sqlite] [--opcih 30] [--zbirke podaci/zbirke] [--izvjestaj podaci/izvjestaj.html] [--popis podaci/popis-radova.sqlite] [--prilozi mapa] [--bez-dohvata] [--najdulje 5]
// Pretraga interneta staje nakon --najdulje minuta, a izvjestaj kaze koliko mogucih izvora nije otvoreno.
// Navedenu literaturu agent trazi na internetu, preuzima otvorene tekstove i pamti ih za kasnije radove. U mapu --prilozi idu
// vlastiti PDF, DOCX ili TXT izvora kojih na internetu nema.
// Literatura se usporedjuje s popisom Hrcka i Dabra: s LEKTA_URL i LEKTA_KLJUC iz Lektine baze, inace iz datoteke --popis.
// Bez kljuca radi pamcenje i izravna pretraga. S ANTHROPIC_API_KEY ukljucuje se i Haiku, koji se placa.
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { Arhiva } from "../src/agent/arhiva.ts";
import { Citac } from "../src/agent/citac.ts";
import { HaikuPretraga } from "../src/agent/haiku.ts";
import { izvjestajHtml, podaciIzvjestaja, type StanjePretrage, type ZnacenjeRada } from "../src/agent/izvjestaj.ts";
import { spremiKopije } from "../src/agent/kopije.ts";
import { istrazi, type Istraga } from "../src/agent/istraga.ts";
import { dohvatiLiteraturu, type StavkaLiterature } from "../src/agent/literatura.ts";
import { dohvaceniZaZnacenje, izvoriZaZnacenje, poZnacenju } from "../src/agent/prijevodi.ts";
import { imaModel, ucitajLabse } from "../src/model-labse.ts";
import { zapamti, type ModelZnacenja } from "../src/znacenje.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { opisOpsega, otvoriOrmar } from "../src/zbirke/ormar.ts";
import { procitajRad } from "../src/citanje/index.ts";
import { Crossref, dopuniCrossrefom } from "../src/crossref.ts";
import { LektinPopis, LokalniPopis, provjeriLiteraturu, type ProvjeraLiterature } from "../src/popis-radova.ts";
import { izravne, jednom, osvjezi, PRVI_KORAK } from "../src/agent/pretraga-rada.ts";

const { values: v, positionals: [put] } = parseArgs({ allowPositionals: true, options: { zbirke: { type: "string" }, agenata: { type: "string", default: "8" }, pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" }, opcih: { type: "string", default: "30" }, izvjestaj: { type: "string", default: "podaci/izvjestaj.html" }, popis: { type: "string", default: "podaci/popis-radova.sqlite" }, prilozi: { type: "string" }, "bez-dohvata": { type: "boolean", default: false }, najdulje: { type: "string", default: "5" } } });
if (!put) throw new Error("navedi datoteku rada (PDF, DOCX ili TXT)");
const agenata = Number(v.agenata), najviseOpcih = Number(v.opcih), najdulje = Number(v.najdulje);
if (!(agenata >= 1) || !(najviseOpcih >= 0)) throw new Error("--agenata i --opcih su brojevi");
if (!(najdulje > 0)) throw new Error("--najdulje je broj minuta");
const bajtovi = await readFile(put), procitan = put.endsWith(".txt") ? { ok: true as const, rad: { tekst: bajtovi.toString("utf8") } } : await procitajRad(bajtovi);
if (!procitan.ok) throw new Error(procitan.razlog);
const rad = procitan;
await mkdir(dirname(v.pamcenje), { recursive: true });
const pamcenje = new Pamcenje(v.pamcenje), citac = new Citac(undefined, new Arhiva()), haiku = process.env.ANTHROPIC_API_KEY ? new HaikuPretraga() : undefined;
const dan = (d: Date) => d.toLocaleDateString("hr-HR", { timeZone: "Europe/Zagreb" }), datum = dan(new Date()), pocetak = Date.now(), proslo = () => `${((Date.now() - pocetak) / 1000).toFixed(1)} s`;
await mkdir(dirname(v.izvjestaj), { recursive: true });
const prilozeno: { url: string; tekst: string }[] = [];
for (const d of v.prilozi ? (await readdir(v.prilozi)).filter((x) => /\.(?:pdf|docx|txt)$/i.test(x)).sort() : []) {
  const b = await readFile(join(v.prilozi!, d)), c = /\.txt$/i.test(d) ? { ok: true as const, rad: { tekst: b.toString("utf8") } } : await procitajRad(b), url = pathToFileURL(resolve(v.prilozi!, d)).href;
  if (!c.ok) { console.error(`Prilog nije pročitan: ${d}: ${c.razlog}`); continue; }
  prilozeno.push({ url, tekst: c.rad.tekst }); citac.naslovi.set(url, d.replace(/\.\w+$/, ""));
}
const otvori = jednom((url) => { const p = prilozeno.find((x) => x.url === url); return p ? Promise.resolve(p.tekst) : citac.tekst(url); });
let dohvat: StavkaLiterature[] | undefined, unaprijed: Promise<void> | undefined, ucitan: Promise<ModelZnacenja> | undefined;
const model = () => (ucitan ??= ucitajLabse().then(zapamti));
/** Prvi rezultat i konacni izvjestaj idu u istu datoteku; prva se otvorena sama osvjezava. */
async function zapisi(i: Istraga, web: StanjePretrage, znacenje?: ZnacenjeRada) {
  const izvori = i.izvori.map(({ url, tekst, spremljeno: s }) => s ? { url, tekst, naslov: s.naslov, procitano: dan(new Date(s.procitano)) }
    : { url, tekst, naslov: citac.naslovi.get(url), pdf: citac.pdf.get(url), html: citac.html.get(url) });
  const podaci = podaciIzvjestaja(rad.rad.tekst, izvori, datum, web, await (web.traje ? literatura : saStranima).then((l) => dohvat && !web.traje ? { ...(l ?? { stavki: dohvat.length, nadeno: [] }), dohvat } : l), [...(zbirke ? opisOpsega(zbirke.opseg()) : []), `Stranice koje je sustav već čitao: ${pamcenje.stanje().stranica}`], znacenje, i.izdvojeno, "format" in rad.rad ? rad.rad : undefined);
  await spremiKopije(v.izvjestaj, izvori, podaci, datum);
  await writeFile(v.izvjestaj, izvjestajHtml(podaci));
  return podaci;
}
const { LEKTA_URL, LEKTA_KLJUC } = process.env, lokalni = !(LEKTA_URL && LEKTA_KLJUC) && existsSync(v.popis) ? new LokalniPopis(v.popis) : undefined;
const popis = LEKTA_URL && LEKTA_KLJUC ? new LektinPopis(LEKTA_URL, LEKTA_KLJUC) : lokalni;
// Kvar popisa ne smije srusiti provjeru; dio o literaturi se tada ne prikazuje.
const literatura: Promise<ProvjeraLiterature | undefined> = popis ? provjeriLiteraturu(rad.rad.tekst, popis).catch((g: Error) => { console.error(`Literatura nije provjerena: ${g.message}`); return undefined; }) : Promise.resolve(undefined);
// Crossref dopusta jedan upit u sekundi, pa strani radovi ulaze tek u konacni izvjestaj.
const saStranima = literatura.then((l) => dopuniCrossrefom(rad.rad.tekst, l ?? null, new Crossref())).catch(() => literatura);
const zbirke = v.zbirke ? otvoriOrmar(v.zbirke) : undefined;
const osnovno = { pamcenje, zbirke, otvori, naslov: (url: string) => citac.naslovi.get(url), pusti: citac.pusti, agenata };
const brzo = await istrazi(rad.rad.tekst, { ...osnovno, ...PRVI_KORAK });
await zapisi(brzo, { odlomaka: brzo.odlomaka, nepretrazeno: brzo.odlomaka, cijeliWeb: false, traje: true });
console.log(`Prvi rezultat nakon ${proslo()}, izvora: ${brzo.izvori.length}. Pretraga interneta još traje: ${v.izvjestaj}`);
const r = await istrazi(rad.rad.tekst, { ...osnovno, rokMs: najdulje * 60_000, osvjezi, najviseOpcih, opca: haiku, trazilice: izravne(citac.bajtovi),
  literatura: v["bez-dohvata"] ? undefined : async (pogledaj) => { dohvat = await dohvatiLiteraturu(rad.rad.tekst, { pamcenje, dohvati: citac.bajtovi, otvori, pogledaj, prije: literatura, prilozeno }); console.log(`Literatura dohvaćena nakon ${proslo()}.`); unaprijed = poZnacenjuUnaprijed().catch(() => {}); } });
console.log(`Pretraga gotova nakon ${proslo()}.`);
for (const n of r.nalazi) console.log(`${n.rijeci} riječi (${n.kategorija})${n.izPamcenja ? ", iz pamćenja" : ""}: ${n.url}\n   ${rad.rad.tekst.slice(n.pocetak, n.kraj).replace(/\s+/g, " ").slice(0, 160)}`);
console.log({ odlomaka: r.odlomaka, sIzvorom: r.rijeseno, nepretrazeno: r.nepretrazeno, neprocitano: r.neprocitano, ...r.trosak, usd: haiku?.usd ?? 0, greske: r.greske, pamcenje: pamcenje.stanje() });
/** Dok pretraga jos ceka mrezu, procesor vec usporeduje rad s dohvacenom literaturom. Zavrsna usporedba uzima te vektore. */
async function poZnacenjuUnaprijed(): Promise<void> {
  const izvori = dohvaceniZaZnacenje(dohvat ?? [], (u) => pamcenje.spremljena(u));
  if (imaModel() && izvori.length) await poZnacenju(rad.rad.tekst, izvori, await model(), []);
}
/** Prevedeni odlomci traze lokalni model (npm run model); bez njega izvjestaj kaze da ta usporedba nije provedena. */
async function prevedeno(): Promise<ZnacenjeRada | undefined> {
  if (!imaModel()) return undefined;
  await unaprijed;
  const dohvaceni = dohvaceniZaZnacenje(dohvat ?? [], (u) => pamcenje.spremljena(u)), imamo = new Set(dohvaceni.map((i) => i.url));
  const izvori = [...dohvaceni, ...(await izvoriZaZnacenje(rad.rad.tekst, citac.bajtovi, otvori, (g) => console.error(`Engleski izvor nije pročitan: ${(g as Error).message}`))).filter((i) => !imamo.has(i.url))];
  const z = izvori.length ? await poZnacenju(rad.rad.tekst, izvori, await model(), r.nalazi.map((n) => [n.pocetak, n.kraj])) : undefined;
  console.log(`Usporedba po značenju gotova nakon ${proslo()}.`);
  return z && { ...z, izvori };
}
const podaci = await zapisi(r, { odlomaka: r.odlomaka, nepretrazeno: r.nepretrazeno, ...(r.neprocitano && { neprocitano: r.neprocitano }), cijeliWeb: Boolean(haiku) }, await prevedeno().catch((g: Error) => { console.error(`Usporedba po značenju nije provedena: ${g.message}`); return undefined; }));
if (podaci.izvjestaj.pokrivenih) console.log(`Izostavljeno kratkih podudaranja koja pokriva dulji nalaz: ${podaci.izvjestaj.pokrivenih}.`);
console.log(`Izvještaj nakon ${proslo()}: ${v.izvjestaj}`);
const l = await saStranima;
console.log(l ? `Literatura: u Hrčku, Dabru ili Crossrefu je ${l.nadeno.length} od ${l.stavki} stavki${l.strani === "nepotpuno" ? " (Crossref nije odgovorio za sve)" : ""}, povučenih ili s upozorenjem: ${l.nadeno.filter((n) => n.povlacenje).length}.` : "Literatura nije uspoređena.");
if (dohvat) console.log("Dohvat literature:", Object.fromEntries(["tekst", "sazetak", "bez-teksta", "nije-nadeno", "nije-stiglo"].map((s) => [s, dohvat!.filter((x) => x.stanje === s).length])));
lokalni?.zatvori();
if (!haiku) console.log("Pretraga cijelog weba nije uključena (nema ANTHROPIC_API_KEY): provjereni su pamćenje, znanstveni radovi (OpenAIRE, OpenAlex) i Narodne novine.");
pamcenje.zatvori();
