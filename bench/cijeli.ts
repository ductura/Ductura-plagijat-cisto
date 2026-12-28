// Ulaz je lokalni JSONL s jednim provjerenim radom po retku, bez metapodataka.
// Prije pokretanja odvojeno potvrditi prava, jezik i cjelovitost svake jedinice.
import { createHash } from "node:crypto";
import { createInterface } from "node:readline";
import { DijeljeniIndeks, izgradiDijeljeni } from "../src/dijeljeni-indeks.ts";

export function izmjeriCijele(tekstovi:string[], cilj=1000) {
  if (!Number.isSafeInteger(cilj) || cilj < 2 || tekstovi.length !== cilj)
    throw Error("Pogrešan broj radova");
  const otisci = new Set<string>();
  const radovi = tekstovi.map(t => {
    const niz = t.normalize("NFC").toLowerCase().match(/\p{L}+/gu) ?? [];
    const id = createHash("sha256").update(niz.join(" ")).digest("hex");
    if (niz.length < 1000 || otisci.has(id)) throw Error("Kratak ili ponovljen tekst");
    otisci.add(id);
    return niz;
  });
  const ustanova = "pokus";
  function* izvor() {
    for (const [i,niz] of radovi.entries()) {
      let pocetak = 0;
      for (let k=0;k<niz.length;k+=96) {
        const tokeni = niz.slice(k,k+96).map(lema => {
          const kraj = pocetak+lema.length;
          const token = {lema,pocetak,kraj};
          pocetak = kraj+1;
          return token;
        });
        yield {ustanova,dokument:String(i),odlomak:k/96,tokeni};
      }
    }
  }
  const t = performance.now();
  const indeks = new DijeljeniIndeks(izgradiDijeljeni(ustanova,izvor));
  const gradnjaMs = Math.round(performance.now()-t);
  let tocanRad=0,tocanBlok=0,svaTri=0;
  const ms:number[] = [];
  for (const [i,niz] of radovi.entries()) {
    let tocni = 0;
    for (const dio of [0.2,0.5,0.8]) {
      const odlomak = Math.floor(dio*Math.floor(niz.length/96));
      const k = odlomak*96+24;
      // Svaka treća riječ izostavljena iz 24 uzastopne riječi.
      const upit = niz.slice(k,k+24).filter((_,j)=>j%3!==2);
      const prije = performance.now();
      const prvi = indeks.trazi(ustanova,upit,5)[0];
      ms.push(performance.now()-prije);
      if (prvi?.dokument!==String(i)) continue;
      tocanRad++;
      if (prvi.odlomak===odlomak) { tocanBlok++; tocni++; }
    }
    if (tocni===3) svaTri++;
  }
  ms.sort((a,b)=>a-b);
  return {radova:cilj,rijeci:radovi.reduce((z,n)=>z+n.length,0),gradnjaMs,
    upita:ms.length,tocanRad,tocanBlok,svaTri,p95Ms:ms[Math.ceil(ms.length*.95)-1]};
}

if (import.meta.main) {
  const radovi:string[]=[];
  for await (const red of createInterface({input:process.stdin})) {
    try {
      const t=JSON.parse(red);
      if (typeof t!=="string") throw Error();
      radovi.push(t);
    } catch { throw Error("Nevaljan redak zbirke"); }
  }
  console.log(izmjeriCijele(radovi,Number(process.argv[2]??1000)));
}
