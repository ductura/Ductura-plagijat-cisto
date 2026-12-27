// Obilazi hrvatske web-stranice i puni pamcenje agenta. Prekid (Ctrl+C) je siguran: iduci put nastavlja.
//   npm run skupi-web [-- --minuta 60] [--hostova 100] [--po-hostu 200] [--pamcenje podaci/pamcenje.sqlite] [--red podaci/skupljac.sqlite]
import { mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { Pamcenje } from "../src/agent/pamcenje.ts";
import { zajednickeMreze } from "../src/agent/pretraga-rada.ts";
import { Red, skupi } from "../src/agent/skupljac.ts";

const { values: v } = parseArgs({ options: { minuta: { type: "string", default: "60" }, hostova: { type: "string", default: "100" }, "po-hostu": { type: "string", default: "200" }, pamcenje: { type: "string", default: "podaci/pamcenje.sqlite" }, red: { type: "string", default: "podaci/skupljac.sqlite" } } });
const [minuta, hostova, poHostu] = [v.minuta, v.hostova, v["po-hostu"]].map(Number);
if (![minuta, hostova, poHostu].every((x) => x > 0)) throw new Error("--minuta, --hostova i --po-hostu su pozitivni brojevi");
for (const p of [v.pamcenje, v.red]) await mkdir(dirname(p), { recursive: true });
const red = new Red(v.red), pamcenje = new Pamcenje(v.pamcenje), pocetak = Date.now();
for (const h of (await readFile(new URL("hr-domene.txt", import.meta.url), "utf8")).split("\n").map((x) => x.trim()).filter((x) => x && !x.startsWith("#"))) red.dodajHost(h);
const sat = setInterval(() => console.log(Math.round((Date.now() - pocetak) / 1000), "s", JSON.stringify(red.stanje())), 60_000);
const n = await skupi({ red, pamcenje, mreza: zajednickeMreze(), hostova, poHostu, rokMs: minuta * 60_000 });
clearInterval(sat);
console.log({ ...n, sekundi: Math.round((Date.now() - pocetak) / 1000), red: red.stanje(), pamcenje: pamcenje.stanje() });
for (const x of red.razlozi().slice(0, 40)) console.log(`preskočen ${x.host}: ${x.razlog}`);
red.zatvori(); pamcenje.zatvori();
// Zahtjev na sporom hostu mogao bi jos cekati; red ga pamti za iduci put.
process.exit(0);
