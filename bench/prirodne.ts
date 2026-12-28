// Tekstovi ostaju izvan repozitorija. Ljudske oznake odnose se na
// značenje, ne na preuzimanje. Kanerva i sur. (2021), Finnish Paraphrase Corpus.
// https://github.com/TurkuNLP/Turku-paraphrase-corpus (CC BY-SA 4.0).
// node bench/prirodne.ts --preuzmi [--labse]
// node bench/prirodne.ts /put/izvan/repozitorija/dev.json [--labse]
import { auc, jaccard, nauci } from "./rangiranje-prirodnih.ts";
export { jaccard };
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { imaModel, ucitajLabse } from "../src/model-labse.ts";
import { kandidatParafraze } from "../src/kandidati-parafraze.ts";

const rev = "b9e27562a666559c3267d31a27de04d0f55336fe";
const url = "https://raw.githubusercontent.com/TurkuNLP/Turku-paraphrase-corpus/" + rev + "/data-fi/dev.json";
const sha256 = "6e2849df1383603227aa9fb32fefb41fe11c80bc3255f4ba04798099c091b0ff";
const hash = (x: string | Buffer) => createHash("sha256").update(x).digest("hex");
interface Par { txt1: string; txt2: string; label: string; goeswith: string | number | null }
const dovoljno = (s: string, najmanje: number) => {
  const n = s.trim().split(/\s+/u).length;
  return n >= najmanje && n <= 45 && s.length <= 320;
};

// Oznaka 3 traži kontekst, zastavice označavaju dodatna ograničenja.
// Bez dopisanih inačica, ponavljanja rečenica ili ponovnog izbora iste grupe.
const oblik = (s: string) => s.trim().normalize("NFC").toLowerCase();
export function odaberi(parovi: Par[], poOznaci = 40, izostavi: Par[] = [], najmanje = 8) {
  const red = parovi.map((p,i) => ({p, k: hash("turku-fi-dev-v1/" + i)}))
    .sort((a,b) => a.k < b.k ? -1 : a.k > b.k ? 1 : 0);
  const rezultat: Par[] = [], grupe = new Set(izostavi.map(p => p.goeswith));
  const recenice = new Set(izostavi.flatMap(p => [oblik(p.txt1),oblik(p.txt2)]));
  for (const oznaka of ["2","4"]) {
    let n = 0;
    for (const {p} of red) {
      if (p.label !== oznaka || p.goeswith == null || grupe.has(p.goeswith)) continue;
      const a = p.txt1.trim().normalize("NFC").toLowerCase(), b = p.txt2.trim().normalize("NFC").toLowerCase();
      if (a === b || !dovoljno(a,najmanje) || !dovoljno(b,najmanje) || recenice.has(a) || recenice.has(b)) continue;
      grupe.add(p.goeswith);
      recenice.add(a);
      recenice.add(b);
      rezultat.push(p);
      if (++n === poOznaci) break;
    }
    if (n !== poOznaci) throw Error("Premalo različitih grupa za oznaku " + oznaka);
  }
  return rezultat;
}

export function sazmi(parovi: Par[], odluke: ("da" | "ne" | "pregled")[]) {
  if (odluke.length !== parovi.length) throw Error("Nedostaju rezultati mjerenja");
  const rezultat = { parafraze: { da: 0, ne: 0, pregled: 0 }, srodni: { da: 0, ne: 0, pregled: 0 } };
  parovi.forEach(({label},i) => {
    if (label !== "4" && label !== "2") throw Error("Oznaka nije dio pilota");
    rezultat[label === "4" ? "parafraze" : "srodni"][odluke[i]]++;
  });
  return rezultat;
}

export function provjeriDatoteku(buf: Buffer) {
  if (hash(buf) !== sha256) throw Error("Datoteka ne odgovara izdanju Turku fi dev");
  return odaberi(JSON.parse(buf.toString("utf8")));
}

// Svaki interval između dviju različitih ocjena daje isti odabir unutar prve serije.
// Za isti broj pogodaka prednost ima manje lažnih oznaka. Vraća se sredina
// pripadnog intervala. Ako nijedna podjela ne prolazi, prag iznad svih ocjena ne daje nalaze.
export function odrediPrag(prvi: Par[], ocjene: number[], granica = 2) {
  if (ocjene.length !== prvi.length || !ocjene.length || !ocjene.every(Number.isFinite))
    throw Error("Neispravne ocjene");
  const sortirani = [...new Set(ocjene)].sort((a,b) => a-b);
  let prag = Math.max(1, sortirani.at(-1)!) + 1e-6, tp = 0, fp = 0;
  for (const [j,x] of sortirani.entries()) {
    const t = j ? (x + sortirani[j-1])/2 : x;
    const r = sazmi(prvi,ocjene.map(y => y >= t ? "da" : "ne"));
    if (r.srodni.da <= granica && (r.parafraze.da > tp || (r.parafraze.da === tp && r.srodni.da < fp))) {
      prag = t;
      tp = r.parafraze.da;
      fp = r.srodni.da;
    }
  }
  return prag;
}

async function pokreni() {
  const { values, positionals } = parseArgs({options: { preuzmi:{type:"boolean"}, labse:{type:"boolean"} }, allowPositionals:true});
  if (positionals.length !== (values.preuzmi ? 0 : 1)) throw Error("Odaberite --preuzmi ili jednu datoteku");
  const podaci = values.preuzmi ? await fetch(url).then(async r => {
    if (!r.ok) throw Error("Dohvat nije uspio, HTTP " + r.status);
    return Buffer.from(await r.arrayBuffer());
  }) : await readFile(positionals[0]);
  const parovi = provjeriDatoteku(podaci);
  const rijeci = sazmi(parovi,parovi.map(p => {
    const z = new ZbirkaUMemoriji([{id:"izvor",vrsta:"izvor",tekst:p.txt1}]);
    const r = provjeriPodudarnost(p.txt2,z);
    if (r.stanje !== "provjeren") throw Error("Nepotpuna provjera riječi");
    return r.podudaranja.length ? "da" : "ne";
  }));
  const sredina = (l:string) => {
    const x = parovi.filter(p => p.label === l);
    return x.reduce((s,p) => s + jaccard(p.txt1,p.txt2),0) / x.length;
  };
  const prosjekJaccard = { parafraze:sredina("4"), srodni:sredina("2") };
  let semantika = null;
  if (values.labse) {
    if (!imaModel()) throw Error("Nedostaje lokalni LaBSE");
    const model = await ucitajLabse(undefined, { manjaMemorija: true });
    const v = await model.vektori(parovi.flatMap(p => [p.txt1,p.txt2]));
    const s = parovi.map((_,i) => v[2*i].reduce((z,x,k) => z+x*v[2*i+1][k],0));
    const osnovni = sazmi(parovi,s.map(x => x >= model.prag ? "da" : "ne"));
    // Zadan je samo jedan par. Bez drugog izvora nema dodatnog kandidata.
    const pokus = sazmi(parovi,parovi.map((p,i) => {
      const o = kandidatParafraze(p.txt2,p.txt1,s[i],null,model.prag);
      return o.startsWith("pregled-") ? "pregled" : o === "kandidat" ? "da" : "ne";
    }));
    // Prag se definira prije izdvajanja drugog skupa. Samo razvojni dev.json.
    const prag = odrediPrag(parovi,s);
    const ocijeni = nauci(parovi,s);
    const h = parovi.map((p,i) => ocijeni(p,s[i]));
    const pragModela = odrediPrag(parovi,h);
    const izmjeri = (p:Par[], ocjene:number[], t:number) => sazmi(p,ocjene.map(x => x >= t ? "da" : "ne"));
    // U ostatku je nedovoljno grupa oznake 2 s osam ili više riječi.
    const drugi = odaberi(JSON.parse(podaci.toString("utf8")),40,parovi,3);
    const v2 = await model.vektori(drugi.flatMap(p => [p.txt1,p.txt2]));
    const s2 = drugi.map((_,i) => v2[2*i].reduce((z,x,k) => z+x*v2[2*i+1][k],0));
    if (!s2.every(Number.isFinite)) throw Error("Neispravna ocjena druge serije");
    const h2 = drugi.map((p,i) => ocijeni(p,s2[i]));
    const poredak = (p:Par[], osnovne:number[], kombinirane:number[]) => ({
      aucKosinus:auc(p,osnovne),aucKombinacija:auc(p,kombinirane),
      kombinacija:izmjeri(p,kombinirane,pragModela),
    });
    semantika = { model:model.oznaka, prag:model.prag, osnovni, pokus,
      rangiranje: { pragModela, prvi:poredak(parovi,s,h), drugi:poredak(drugi,s2,h2),
        postupak:"Logistička regresija na prvoj seriji, uz kosinus, preklapanje riječi i četvorki znakova te razlike u brojkama i negaciji. Druga serija već se koristila za procjenu samog kosinusa." },
      kalibracija: { prag, najviseLaznih:2, prvi:izmjeri(parovi,s,prag),
        drugi:{ parovi:drugi.length, osnovni:izmjeri(drugi,s2,model.prag), zamrznuti:izmjeri(drugi,s2,prag) },
        napomena:"Samo osnovni kosinus. Prva serija 8–45 riječi, druga 3–45. Nema zajedničkih grupa ni normaliziranih rečenica. Nije korišten službeni test." } };

  }
  console.log(JSON.stringify({
    izvor:"Kanerva i sur. (2021), Finnish Paraphrase Corpus", licenca:"https://creativecommons.org/licenses/by-sa/4.0/",
    url,sha256,parovi:parovi.length,rijeci,prosjekJaccard,semantika,
    ogranicenja:"Razvojni finski parovi bez pretrage zbirke. Oznaka 4 znači parafrazu, 2 srodne tvrdnje. Leksički pogodak može biti stvarno preklapanje teksta i kod oznake 2. Hrvatska pravila nisu prilagođena finskom. Ne mjeri plagiranje."
  },null,2));
}
if (import.meta.main) await pokreni();
