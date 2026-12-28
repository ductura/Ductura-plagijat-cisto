// Mjerenje u memoriji na provjerenim radovima. Izlaz sadrži samo zbrojeve.
// Rad se dodjeljuje skupini prije izvlačenja upita. Kontrola uvijek
// izostavlja i sve ostale blokove tog rada. Nema učenja na ispitnim radovima.
import { createHash } from "node:crypto";
import { HrLeme } from "../src/hr-leme.ts";
import { IndeksLema } from "../src/indeks-lema.ts";
import { osamPoRedu } from "./radovi-otvoreni.ts";
import { dohvati } from "./hr-leme.ts";
import { sabor } from "./hr-sabor.ts";

export interface Ulaz { izvor: string; blokovi: string[] }
const sha = (s:string) => createHash("sha256").update(s).digest("hex");
export function provjeriSkup(radovi:Ulaz[], cilj = 100) {
  const izvori = new Set<string>(), tekstovi = new Set<string>();
  if (radovi.length < cilj) throw Error("Premalo cjelovitih radova");
  for (const {izvor,blokovi} of radovi) {
    const tekst = blokovi.join(" ").normalize("NFC").toLowerCase().replace(/\s+/gu," ").trim();
    const otisak = sha(tekst);
    if (!izvor.trim() || izvori.has(izvor) || tekstovi.has(otisak)) throw Error("Ponovljen rad");
    if (blokovi.filter(t => (t.match(/\p{L}+/gu) ?? []).length >= 64).length < 5)
      throw Error("Premalo blokova u radu");
    izvori.add(izvor);
    tekstovi.add(otisak);
  }
  return sha([...tekstovi].sort().join("\n"));
}

export function pretrazi(radovi:Ulaz[], model:HrLeme, cilj = 100) {
  const otisak = provjeriSkup(radovi, cilj);
  const poredak = radovi.map(({izvor},i) => ({i, k:sha(izvor)})).sort((a,b) => a.k.localeCompare(b.k));
  const skupine = new Map(poredak.map(({i},j) => [i,j%5]));
  // Izravni indeks i pet kontrolnih prolaza za svaku obradu.
  function pokus(leme:boolean, limit=5) {
    const nizovi = radovi.map(r => r.blokovi.map(t => {
      const m = t.normalize("NFC").toLowerCase().match(/\p{L}+/gu) ?? [];
      return leme ? m.map(x => model.lematiziraj(x).lema) : m;
    }));
    const broj = { upita:0, tocanRad:0, tocanBlok:0, kriviRad:0, viseRadova:0, bez:0,
      kontrole:0, kontroleSPogotkom:0, radovaSKontrolnimPogotkom:0, svaTriTocna:0 };
    for(let g=-1;g<5;g++){
      const indeks = new IndeksLema("pokus");
      nizovi.forEach((rad,d) => {
        if (skupine.get(d) === g) return;
        rad.forEach((niz,odlomak) => {
          if (!niz.length) return;
          let kraj = 0;
          const tokeni = niz.map(lema => {
            const pocetak = kraj+1;
            kraj = pocetak+lema.length;
            return {lema,pocetak,kraj};
          });
          indeks.dodaj({ustanova:"pokus",dokument:String(d),odlomak,tokeni});
        });
      });
      nizovi.forEach((rad,d) => {
        if (g !== -1 && skupine.get(d) !== g) return;
        const izbor = rad.map((niz,i)=>({niz,i})).filter(x=>x.niz.length >= 64);
        let pogodaka = 0;
        for (const dio of [0.25,0.5,0.75]) {
          const {niz,i} = izbor[Math.floor(izbor.length*dio)];
          const od = Math.floor((niz.length-12)/2);
          const q = niz.slice(od,od+12).filter((_,j)=>j%3 !== 2);
          const kandidati = indeks.trazi("pokus",q,limit)
            .filter(x=>osamPoRedu(q,nizovi[Number(x.dokument)][x.odlomak]));
          if (g !== -1) {
            broj.kontrole++;
            if (kandidati.length) { broj.kontroleSPogotkom++; pogodaka++; }
            continue;
          }
          broj.upita++;
          const dokumenti = new Set(kandidati.map(x=>Number(x.dokument)));
          if (dokumenti.size > 1) broj.viseRadova++;
          else if (!dokumenti.size) broj.bez++;
          else if (!dokumenti.has(d)) broj.kriviRad++;
          else {
            broj.tocanRad++;
            pogodaka++;
            if (kandidati.length === 1 && kandidati[0].odlomak === i) broj.tocanBlok++;
          }
        }
        if (g === -1 && pogodaka === 3) broj.svaTriTocna++;
        if (g !== -1 && pogodaka) broj.radovaSKontrolnimPogotkom++;
      });
    }
    return broj;
  }
  return { otisak, radova:radovi.length, blokova:radovi.reduce((n,r)=>n+r.blokovi.length,0),
    oblici:pokus(false), leme:pokus(true), oblici50:pokus(false,50), leme50:pokus(true,50) };
}

export async function izmjeri(radovi:Ulaz[]) {
  const model = new HrLeme((await dohvati("train")).recenice.flat());
  return pretrazi(radovi,model);
}

export function spoji(skup:Awaited<ReturnType<typeof sabor>>, clanci:Awaited<ReturnType<typeof import("./hr-ojs.ts").ojs>>) {
  if (clanci.odlomci.length !== clanci.metapodaci.length) throw Error("Nesklad popisa izvora");
  const otisak = sha(clanci.metapodaci.map(m=>[m.url,m.licenca,m.otisakPdf].join("|")).sort().join("\n"));
  if (otisak !== "1354fa681045d3ccf4b96a322275c298a73ddded7a056f810157e4cbe74b8400")
    throw Error("Promjena uzorka, verzije ili licence časopisnih članaka");
  const radovi = skup.map(r=>({izvor:"zssib-2025-"+r.prva,blokovi:r.blokovi}));
  const ostali = clanci.metapodaci.map((m,i)=>({izvor:m.url,blokovi:clanci.odlomci[i]}))
    .sort((a,b)=>a.izvor < b.izvor ? -1 : a.izvor > b.izvor ? 1 : 0);
  return [...radovi,...ostali];
}

export async function optereti(radovi:Ulaz[], radnika:number) {
  const { izmjeriIstodobno } = await import("./istodobno.ts");
  provjeriSkup(radovi);
  const zbirka = radovi.map(r=>r.blokovi.filter(x=>x.split(" ").length >= 64));
  return izmjeriIstodobno({radnika,dokumenata:radovi.length,upita:1000,zagrijavanje:100},zbirka);
}

if (import.meta.main) {
  const { ojs } = await import("./hr-ojs.ts");
  const radovi = spoji(await sabor(),await ojs(40));
  console.log(JSON.stringify(await izmjeri(radovi)));
  for (const n of [1,2,4]) console.log(JSON.stringify(await optereti(radovi,n)));
}
