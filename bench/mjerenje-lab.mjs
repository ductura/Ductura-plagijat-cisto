// Mjerenje na zakljucanom mjernom skupu (skup nije u repozitoriju; mapa se zadaje s --lab).
//   node bench/mjerenje-lab.mjs [--lab <mapa skupa>] [--zapisi <datoteka.json>]
// Zadano mjeri samo dev. Test dio mjeri se jednom, na kraju:
//   node bench/mjerenje-lab.mjs --test-jednom
// Skup se samo cita. Ako mu otisak nije ocekivani, mjerenje staje.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { izmjeri } from "./mjere/pan.ts";
import { osnovniMotor } from "./mjere/osnovni-motor.ts";
import { provjeraMotor } from "./mjere/provjera-motor.ts";

const OTISAK = "bb4e223fe6789abe8ad81973c0a2ee1db13c0f20ce9d85279aa80f61944c4851";
const MOTORI = { osnovni: osnovniMotor, provjera: provjeraMotor };
const ovdje = fileURLToPath(new URL(".", import.meta.url));
const TEST_REZULTAT = resolve(ovdje, "rezultati-lab-test.json");

const opcija = (ime) => {
  const i = process.argv.indexOf(ime);
  return i < 0 ? undefined : process.argv[i + 1];
};
const stani = (poruka) => { console.error(poruka); process.exit(1); };

const lab = resolve(opcija("--lab") ?? process.env.LAB_SKUP
  ?? resolve(ovdje, "../mjerni-skup"));
if (!existsSync(resolve(lab, "skup.ts"))) stani(`Nema skupa u ${lab}; zadaj --lab.`);
const test = process.argv.includes("--test-jednom");
if (test && existsSync(TEST_REZULTAT)) stani("Test dio je vec izmjeren; ne mjeri se ponovno.");
const imeMotora = opcija("--motor") ?? "provjera";
const motor = MOTORI[imeMotora] ?? stani(`Nepoznat motor ${imeMotora}.`);

const { ucitaj } = await import(pathToFileURL(resolve(lab, "podaci.ts")).href);
const { izgradi, otisakSkupa, tekstIzvora, SASTAV } =
  await import(pathToFileURL(resolve(lab, "skup.ts")).href);
const { izvori, specs } = ucitaj();
const svi = izgradi(izvori, specs);
if (otisakSkupa(svi, izvori) !== OTISAK) stani("Skup nije onaj koji je zakljucan. Rezultat ne bi bio usporediv.");

const otkrij = motor(izvori.filter((i) => i.uIndeksu).map((i) => ({ id: i.id, tekst: tekstIzvora(i) })));
const dio = test ? "test" : "dev";
const slucajevi = svi.filter((s) => s.podjela === dio).map((s) => ({
  kategorija: s.kategorija,
  id: s.id,
  // Izvor izvan zbirke motor ne moze imenovati, pa ne ulazi u odziv (README skupa).
  stvarni: s.nalazi.filter((n) => n.uIndeksu).map((n) => ({ izvor: n.izvor, raspon: n.slucaj })),
  otkriveni: otkrij(s.tekst),
}));

const rezultat = { otisakSkupa: OTISAK, dio, motor: imeMotora, vrste: {}, ukupno: izmjeri(slucajevi) };
for (const k of Object.keys(SASTAV)) rezultat.vrste[k] = izmjeri(slucajevi.filter((s) => s.kategorija === k));

const f = (x) => (x === null ? "-" : x.toFixed(3));
console.log(`Mjerni skup, ${dio}, motor ${imeMotora}`);
console.table(Object.fromEntries([...Object.entries(rezultat.vrste), ["ukupno", rezultat.ukupno]].map(([k, m]) => [k, {
  slucajeva: m.slucajeva, preciznost: f(m.preciznost), odziv: f(m.odziv), granularnost: f(m.granularnost),
  plagdet: f(m.plagdet), izvori: `${m.nadenihIzvora}/${m.izvora}`, krivi: m.krivihIzvora,
  upozorenja: `${m.slucajevaSUpozorenjem}/${m.slucajeva}`,
}])));
const cilj = test ? TEST_REZULTAT : opcija("--zapisi");
if (cilj) writeFileSync(cilj, JSON.stringify(rezultat, null, 2) + "\n");
