// node bench/dijeljeni.ts [dokumenata]. Svako mjerenje u novom procesu.
// U vršni RSS ulazi i izgradnja. Propusnost obuhvaća samo pretrage.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Worker, workerData, parentPort } from "node:worker_threads";
import { izgradiDijeljeni, type SnimkaIndeksa } from "../src/dijeljeni-indeks.ts";
import { izmjeriIstodobno, odlomci, type Postavke } from "./istodobno.ts";

export async function izmjeriDijeljeni(p: Postavke) {
  if (!Number.isSafeInteger(p.dokumenata) || p.dokumenata < 1 || p.dokumenata > 50000)
    throw Error("Neispravan broj dokumenata");
  // Po objavi snimke gasi se graditelj i oslobađa privremene strukture.
  const w = new Worker(new URL(import.meta.url), {workerData:{ gradi:p.dokumenata }});
  const gotovo = once(w,"exit");
  const [s] = await once(w,"message") as [SnimkaIndeksa];
  await gotovo;
  return izmjeriIstodobno(p,undefined,s);
}

if (workerData?.gradi) {
  parentPort!.postMessage(izgradiDijeljeni("A", () => odlomci(workerData.gradi)));
} else if (import.meta.main) {
  const dokumenata = Number(process.argv[2] ?? 10000);
  if (process.argv[3] === "--jedan") {
    const p = { radnika:Number(process.argv[4]), dokumenata, upita:1000, zagrijavanje:100 };
    const dijeljeni = process.argv[5] === "da";
    console.log(JSON.stringify({dijeljeni,...await (dijeljeni ? izmjeriDijeljeni(p) : izmjeriIstodobno(p))}));
  } else {
    let referenca: string | undefined;
    for (const n of [1,2,4]) for (const vrsta of ["ne","da"]) {
      const r = JSON.parse(execFileSync(process.execPath, [fileURLToPath(import.meta.url),
        String(dokumenata),"--jedan",String(n),vrsta], {encoding:"utf8"}));
      referenca ??= r.referenca;
      assert.equal(r.referenca,referenca);
      console.log(JSON.stringify(r));
    }
  }
}
