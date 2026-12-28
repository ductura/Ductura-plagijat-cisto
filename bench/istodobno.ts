// Za usporediv vršni RSS pokrenuti svaku veličinu u zasebnom procesu:
// for n in 1 2 4; do node bench/istodobno.ts "$n" 10000; done
// Svaka radna dretva gradi vlastiti indeks iste sintetičke ili priložene zbirke.
// Ne mjeri red zahtjeva, HTTP, obradu datoteka ni lematizaciju.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { IndeksLema, type KandidatLema } from "../src/indeks-lema.ts";

import { DijeljeniIndeks, type SnimkaIndeksa } from "../src/dijeljeni-indeks.ts";
import type { OdlomakLema } from "../src/indeks-lema.ts";

export type Postavke = { radnika: number; dokumenata: number; upita: number; zagrijavanje: number };
type Posao = Postavke & { snimka?: SnimkaIndeksa; brana: Int32Array; redni: number; zbirka?: string[][] };
type Mjerenje = { pocetak: number; kraj: number; vremena: number[]; referenca: string | null; otisak: string };
const topK = 20;
const par = (d: number) => ["gr" + Math.floor(d / 1000), "broj" + (d % 1000)];
const rijec = (d: number, j: number) => "lema" + ((d * 73 + j) % 10_000);
const otisak = (nalazi: KandidatLema[][]) => {
  const h = createHash("sha256");
  for (const x of nalazi) h.update(JSON.stringify(x)).update("\n");
  return h.digest("hex");
};

export function* odlomci(dokumenata: number, zbirka?: string[][]): Generator<OdlomakLema> {
  for (let d = 0; d < dokumenata; d++) {
    if (zbirka) {
      for (const [odlomak,tekst] of zbirka[d].entries()) {
        const tokeni = Array.from(tekst.matchAll(/\p{L}+/gu), m =>
          ({lema:m[0],pocetak:m.index,kraj:m.index+m[0].length}));
        if (tokeni.length) yield {ustanova:"A",dokument:String(d),odlomak,tokeni};
      }
      continue;
    }
    const kraj = par(d);
    const tokeni = Array.from({ length: 50 }, (_, j) => {
      const lema = j >= 48 ? kraj[j-48] : j === 0 ? (d % 5 ? "često" : "drugo") : rijec(d,j);
      return { lema, pocetak: 10 * j, kraj: 10 * j + lema.length };
    });
    yield {ustanova: "A", dokument: String(d), odlomak: 0, tokeni};
  }
}

function radi({ brana, redni, dokumenata, upita, zagrijavanje, zbirka, snimka }: Posao) {
  const indeks = snimka ? new DijeljeniIndeks(snimka) : new IndeksLema("A");
  if (indeks instanceof IndeksLema)
    for (const r of odlomci(dokumenata, zbirka)) indeks.dodaj(r);
  const upiti = Array.from({ length: upita }, (_,i) => {
    const d = (i * 7919) % dokumenata;
    if (zbirka) {
      const odlomak = zbirka[d][(i*17)%zbirka[d].length];
      const rijeci = odlomak.match(/\p{L}+/gu) ?? [];
      const od = Math.max(0, Math.floor((rijeci.length-12)/2));
      if (rijeci.length < 12) throw Error("Prekratak upit");
      return { dokument:String(d), leme:rijeci.slice(od,od+12) };
    }
    const leme = [...par(d), rijec(d,1), rijec(d,2), rijec(d,3)];
    if (i % 2 && d % 5) leme.unshift("često");
    return { dokument: String(d), leme };
  });
  const trazi = (i: number) => indeks.trazi("A", upiti[i].leme, topK);
  for (let i = 0; i < zagrijavanje; i++) trazi(i % upita);

  function cekaj(faza: number) {
    parentPort!.postMessage(null);
    if (Atomics.wait(brana, 0, faza, 120_000) === "timed-out") throw Error("Istek vremena na brani");
  }
  cekaj(0);
  const odgovori: KandidatLema[][] = new Array(upita), vremena = new Array<number>(upita);
  const pocetak = performance.now();
  for (let i = 0; i < upita; i++) {
    const t = performance.now();
    odgovori[i] = trazi(i);
    vremena[i] = performance.now() - t;
  }
  const kraj = performance.now();
  cekaj(1); // Provjere i računanje otisaka čekaju završetak svih upita.
  if (!zbirka) odgovori.forEach(([prvi],i) => assert.equal(prvi?.dokument, upiti[i].dokument));
  // Prvi indeks sekvencijski ponavlja sve pretrage tek poslije mjerenja.
  const referenca = redni === 0 ? otisak(upiti.map((_,i) => trazi(i))) : null;
  parentPort!.postMessage({ pocetak, kraj, vremena, referenca, otisak: otisak(odgovori) });
}

export async function izmjeriIstodobno(p: Postavke, zbirka?: string[][], snimka?: SnimkaIndeksa) {
  if (zbirka && (zbirka.length !== p.dokumenata || zbirka.some(r=>!r.length)))
    throw Error("Neispravna zbirka");
  for (const [k,v,max] of [["radnika",p.radnika,4],["dokumenata",p.dokumenata,50000],
    ["upita",p.upita,5000],["zagrijavanje",p.zagrijavanje,1000]] as const) {
    if (!Number.isSafeInteger(v) || v < 1 || v > max) throw Error("Neispravan broj: " + k);
  }
  const brana = new Int32Array(new SharedArrayBuffer(4));
  const radnici: Worker[] = [];
  try {
    for (let redni = 0; redni < p.radnika; redni++) {
      radnici.push(new Worker(new URL(import.meta.url), {workerData: {...p, brana, redni, zbirka, snimka}}));
    }
    function poruke<T>() {
      return Promise.all(radnici.map(async w => (await once(w,"message"))[0] as T));
    }
    function pusti(faza: number) {
      Atomics.store(brana, 0, faza);
      Atomics.notify(brana, 0);
    }
    await poruke<null>();
    const kraj = poruke<null>();
    pusti(1);
    await kraj;
    const rezultat = poruke<Mjerenje>();
    pusti(2);
    const r = await rezultat;
    const referenca = r[0].referenca;
    assert.ok(referenca);
    for (const x of r) assert.equal(x.otisak, referenca);
    const od = r.map(x => x.pocetak), doKraja = r.map(x => x.kraj);
    const ms = Math.max(...doKraja) - Math.min(...od);
    const preklapanjeMs = Math.max(0, Math.min(...doKraja) - Math.max(...od));
    const vremena = r.flatMap(x => x.vremena).sort((a,b) => a-b);
    const q = (udio: number) => +vremena[Math.ceil(udio * vremena.length)-1].toFixed(4);
    return { ...p, topK, ukupno: vremena.length, node: process.version, referenca,
      trajanjeMs: +ms.toFixed(3), preklapanjeMs: +preklapanjeMs.toFixed(3),
      upitaUSekundi: Math.round(vremena.length * 1000 / ms),
      p50Ms: q(0.5), p95Ms: q(0.95), p99Ms: q(0.99),
      vrsniRssMiB: +(process.resourceUsage().maxRSS / 1024).toFixed(2) };
  } finally { await Promise.all(radnici.map(w => w.terminate())); }
}

if (!isMainThread && workerData?.brana instanceof Int32Array) radi(workerData);
else if (import.meta.main) {
  console.log(JSON.stringify(await izmjeriIstodobno({
    radnika: Number(process.argv[2] ?? 2), dokumenata: Number(process.argv[3] ?? 10000),
    upita: 1000, zagrijavanje: 100,
  })));
}
