// Obilazi hrvatske web-stranice i puni pamcenje agenta. Prekid (Ctrl+C) je siguran: iduci put nastavlja.
//   npm run skupi-web [-- --minuta 60] [--hostova 100] [--po-hostu 200] [--pamcenje podaci/pamcenje.sqlite] [--red podaci/skupljac.sqlite]
//   [--paketi mapa [--odrediste mapa]]   Umjesto u bazu sprema stisnute pakete i seli ih na odrediste (npr. Google Drive).
//   [--katalozi]   Uz web skuplja naslove i sazetke iz Hrcka i Dabra te puni tekst s Hrcka. Podaci o radovima idu u popis-radova.sqlite uz red.
//                  Uz njih idu i ostali otvoreni hrvatski radovi, po popisima Europe PMC-a i OpenAlexa.
//   [--preuzimanja mapa [--brisi-preuzeto]]   Uz --katalozi: sprema i radove s Hrcka i iz Dabra koje je osoba sama preuzela (Windows).
//   [--radovi mapa]   Uz --katalozi: sprema i radove koje je preuzeo program Radovi.py; moze se navesti vise puta.
//   [--domene popis.txt.gz]   Polazni popis hostova. [--poznato datoteka]   Adrese koje vec imamo ne skidaju se.
//   [--adrese popis.gz]   Adrese pojedinih stranica, npr. iz alati/adrese-iz-arhive.ts.
//   [--dio 0/3]   Vise procesa dijeli hostove; svaki ima svoj --red i svoju mapu --paketi.
//   [--ponovi-kvar] [--slobodno-gb 5]   Kad na disku ostane manje, staje s izlaznim kodom 3.
import { existsSync, readFileSync, statfsSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { RedKataloga, skupiKatalog } from "../src/agent/katalozi.ts";
import { RedOtvorenih, skupiOtvorene } from "../src/agent/otvoreni.ts";
import { Paketi } from "../src/agent/paketi.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { pokupiPreuzeto, pokupiRadove } from "../src/agent/preuzeto.ts";
import { zajednickeMreze } from "../src/agent/pretraga-rada.ts";
import { LokalniPopis } from "../src/popis-radova.ts";
import { Red, skupi, type Dio } from "../src/agent/skupljac.ts";
import { Poznato } from "../src/agent/poznato.ts";
import { gunzipSync } from "node:zlib";

const { values: v } = parseArgs({ options: { adrese: { type: "string" }, domene: { type: "string" }, poznato: { type: "string" }, dio: { type: "string" }, minuta: { type: "string", default: "60" }, hostova: { type: "string", default: "100" }, "po-hostu": { type: "string", default: "200" }, pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" }, red: { type: "string", default: "podaci/skupljac.sqlite" }, paketi: { type: "string" }, odrediste: { type: "string" }, katalozi: { type: "boolean", default: false }, preuzimanja: { type: "string" }, radovi: { type: "string", multiple: true }, "brisi-preuzeto": { type: "boolean", default: false }, "ponovi-kvar": { type: "boolean", default: false }, "slobodno-gb": { type: "string", default: "5" } } });
const d = v.dio?.match(/^(\d+)\/(\d+)$/), dio: Dio | undefined = d ? { redni: Number(d[1]), od: Number(d[2]) } : undefined;
if (v.dio && !(dio && dio.redni < dio.od)) throw new Error("--dio je npr. 0/3");
const [minuta, hostova, poHostu, slobodnoGb] = [v.minuta, v.hostova, v["po-hostu"], v["slobodno-gb"]].map(Number);
if (![minuta, hostova, poHostu, slobodnoGb].every((x) => x > 0)) throw new Error("--minuta, --hostova, --po-hostu i --slobodno-gb su pozitivni brojevi");
for (const p of [v.red, ...(v.paketi ? [] : [v.pamcenje])]) await mkdir(dirname(p), { recursive: true });
const red = new Red(v.red, { dio, poznato: v.poznato ? Poznato.procitaj(v.poznato) : undefined }), baza = v.paketi ? undefined : new Pamcenje(v.pamcenje), paketi = v.paketi ? new Paketi(v.paketi, { odrediste: v.odrediste }) : undefined, pocetak = Date.now();
red.dodajPopis(await readFile(new URL("hr-domene.txt", import.meta.url), "utf8"));
if (v.domene) red.dodajPopis((v.domene.endsWith(".gz") ? gunzipSync(await readFile(v.domene)) : await readFile(v.domene)).toString("utf8"));
if (v.adrese) console.log(`Novih adresa iz popisa: ${red.dodajAdrese(gunzipSync(await readFile(v.adrese)).toString("utf8").split("\n"))}`);
if (v["ponovi-kvar"]) red.ponoviKvar();
const redKataloga = v.katalozi ? new RedKataloga(v.red) : undefined, popis = redKataloga && new LokalniPopis(join(dirname(v.red), "popis-radova.sqlite"));
// Besplatan kljuc stoji samo na racunalu osobe, u datoteci uz red.
const putKljuca = join(dirname(v.red), "openalex-kljuc.txt"), kljucOpenAlexa = existsSync(putKljuca) ? readFileSync(putKljuca, "utf8").trim() || undefined : undefined;
const redOtvorenih = v.katalozi ? new RedOtvorenih(v.red) : undefined;
if (popis?.broj() === 0) redKataloga!.ispocetka();
let punDisk = false;
const provjeriDisk = () => { const d = statfsSync(dirname(v.red)); punDisk ||= d.bavail * d.bsize < slobodnoGb * 1e9; };
provjeriDisk();
const sat = setInterval(() => { provjeriDisk(); void paketi?.posalji();
  if (redKataloga) { const k = redKataloga.brojke(); console.log(`          Hrčak ${k.hrcak} sažetaka i ${k.tekstova} cijelih članaka (čeka ${k.ceka}), Dabar ${k.dabar} sažetaka`); }
  if (redOtvorenih) { const k = redOtvorenih.brojke(); console.log(`          Ostali otvoreni radovi: pregledano ${k.radova}, cijelih ${k.tekstova}, čeka ${k.ceka}, izdavač ne pušta ${k.odbijeno}`); }
  if (paketi) { const s = red.stanje(); console.log(`${new Date().toLocaleTimeString("hr-HR")}  skupljeno ${s["adresa spremljeno"] ?? 0}, čeka ${s["adresa ceka"] ?? 0}, poslano paketa ${paketi.poslano}${paketi.zapreka ? `  (slanje čeka: ${paketi.zapreka})` : ""}`); return; }
  console.log(Math.round((Date.now() - pocetak) / 1000), "s", JSON.stringify(red.stanje())); }, 60_000);
const mreza = zajednickeMreze(), spremnik = (paketi ?? baza)!, kraj = pocetak + minuta * 60_000, stani = () => punDisk || Date.now() >= kraj;
const kataloga = (["hrcak", "dabar"] as const).map((k) => redKataloga && skupiKatalog(k, { red: redKataloga, spremnik, mreza, stani, popis }).catch((g: Error) => console.error(`${k}: ${g.message}`)));
if (redOtvorenih) kataloga.push(skupiOtvorene({ red: redOtvorenih, spremnik, mreza, stani, popis, kljuc: kljucOpenAlexa }).catch((g: Error) => console.error(`otvoreni radovi: ${g.message}`)));
if (redKataloga && v.preuzimanja) kataloga.push((async () => {
  const videno = new Set<string>();
  for (; !stani(); await new Promise((r) => setTimeout(r, 15_000))) {
    const p = await pokupiPreuzeto({ mapa: v.preuzimanja!, red: redKataloga, spremnik, brisi: v["brisi-preuzeto"] }, videno);
    if (p.spremljeno + p.obrisano + p.necitljivo) console.log(`          Iz Preuzimanja: spremljeno ${p.spremljeno}, obrisano ${p.obrisano}, nečitljivo ${p.necitljivo} (ostaje)`);
  }
})().catch((g: Error) => console.error(`preuzimanja: ${g.message}`)));
if (redKataloga && v.radovi) kataloga.push((async () => {
  const videno = new Set<string>();
  for (; !stani(); await new Promise((r) => setTimeout(r, 60_000))) for (const mapa of v.radovi!) {
    const p = await pokupiRadove({ mapa, red: redKataloga, spremnik }, videno, stani);
    if (p.spremljeno + p.necitljivo) console.log(`          Iz programa Radovi: spremljeno ${p.spremljeno}, nečitljivo ${p.necitljivo}`);
  }
})().catch((g: Error) => console.error(`radovi: ${g.message}`)));
const n = await skupi({ red, pamcenje: spremnik, mreza, hostova, poHostu, rokMs: minuta * 60_000, stani: () => punDisk });
// Zahtjev Dabru ceka 30 sekundi, pa se na njega ne ceka u nedogled.
await Promise.race([Promise.all(kataloga), new Promise((r) => setTimeout(r, Math.max(0, kraj - Date.now()) + 45_000).unref())]);
clearInterval(sat);
console.log({ ...n, sekundi: Math.round((Date.now() - pocetak) / 1000), red: red.stanje(), ...(baza ? { pamcenje: baza.stanje() } : { poslanoPaketa: paketi!.poslano }) });
if (!paketi) for (const x of red.razlozi().slice(0, 40)) console.log(`preskočen ${x.host}: ${x.razlog}`);
await paketi?.zatvori();
redOtvorenih?.zatvori(); popis?.zatvori(); redKataloga?.zatvori(); red.zatvori(); baza?.zatvori();
// Zahtjev na sporom hostu mogao bi jos cekati; red ga pamti za iduci put.
if (punDisk) console.error(`Skupljanje je stalo: na disku je manje od ${slobodnoGb} GB.`);
process.exit(punDisk ? 3 : 0);
