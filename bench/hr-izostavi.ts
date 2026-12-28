// Po jedan stvarni rad izvan indeksa u svakom krugu. Vraća samo zbrojeve.
// node bench/hr-izostavi.ts. Izvori i licence u hr-leme.ts i hr-radovi.ts.
import { osamPoRedu } from "./radovi-otvoreni.ts";
import { HrLeme } from "../src/hr-leme.ts";
import { IndeksLema } from "../src/indeks-lema.ts";
import { dohvati } from "./hr-leme.ts";
import { duljinaLcs } from "./hr-dohvat.ts";

export function izostavi(radovi: string[][], model: HrLeme) {
  if (radovi.length < 2) throw Error("Potrebna su barem dva rada");
  const podaci = radovi.map(rad => rad.map(t => model.analiziraj(t)).filter(t => t.length >= 12));
  if (podaci.some(rad => !rad.length)) throw Error("Nedostaje odlomak za upit");
  function izmjeri(lema: boolean, strogo = false) {
    const nizovi = podaci.map(rad => rad.map(t => t.map(x => ({
      pocetak:x.pocetak, kraj:x.kraj, lema:lema ? x.lema : x.oblik.normalize("NFC").toLowerCase(),
    }))));
    function izgradi(izostavljen: number) {
      const indeks = new IndeksLema("pokus");
      nizovi.forEach((rad, d) => {
        if (d === izostavljen) return;
        rad.forEach((tokeni, odlomak) => indeks.dodaj({ustanova:"pokus", dokument:String(d), odlomak, tokeni}));
      });
      return indeks;
    }
    const puni = izgradi(-1);
    let upita = 0, tocanOdlomak = 0, drugiOdlomak = 0, drugiRad = 0, oznaceneKontrole = 0;
    let neodredeno = 0;
    for (const [d, rad] of nizovi.entries()) {
      const bez = izgradi(d);
      for (const [i, t] of rad.entries()) {
        const od = Math.floor((t.length - 12) / 2);
        const q = t.slice(od, od+12).filter((_, j) => j % 3 !== 2).map(x => x.lema);
        // Stroži pokus traži svih osam riječi s najviše jednim preskokom
        // po koraku. Ako ih ima više, ne biramo proizvoljno jedan izvor.
        const kandidati = (indeks: IndeksLema) => indeks.trazi("pokus", q, 5).filter(k => {
          const niz = nizovi[Number(k.dokument)][k.odlomak].map(x => x.lema);
          return strogo ? osamPoRedu(q, niz) : duljinaLcs(q, niz) >= 6;
        });
        upita++;
        const dobiveni = kandidati(puni);
        if (strogo && dobiveni.length > 1) neodredeno++;
        const x = strogo && dobiveni.length > 1 ? undefined : dobiveni[0];
        if (x && Number(x.dokument) !== d) drugiRad++;
        else if (x && x.odlomak === i) tocanOdlomak++;
        else if (x) drugiOdlomak++;
        if (kandidati(bez).length) oznaceneKontrole++;
      }
    }
    return { upita, tocanOdlomak, drugiOdlomak, drugiRad, oznaceneKontrole, neodredeno };
  }
  return { radova: radovi.length, oblici: izmjeri(false), leme: izmjeri(true), strogiOblici: izmjeri(false,true), strogeLeme: izmjeri(true,true) };
}

if (import.meta.main) {
  if (process.argv.length > 2)
    throw Error("Pokrenite bez argumenata");
  const { hrvatskiRadovi } = await import("./hr-radovi.ts");
  const model = new HrLeme((await dohvati("train")).recenice.flat());
  const { odlomci } = await hrvatskiRadovi();
  console.log(JSON.stringify(izostavi(odlomci, model)));
}
