import { obrati } from "./hr-obrati.ts";
// Izoliran pokus za par rečenica. Ocjene su kosinusne sličnosti iz istog modela.
// Razlika u tvrdnjama ne isključuje moguće preuzimanje. Čuva se za ručni pregled.
import { korijenRijeci, STOP_RIJECI } from "./parafraza.ts";
import { normalizeWords } from "./plagijat.ts";

// Podržani su hrvatski brojevi do 999, jednostavna umnažanja i neke
// mjerne jedinice. Više iznosa po rečenici uspoređuje se po redoslijedu.
// Ne utvrđuje se kojem entitetu pripada pojedina količina.
const mali = new Map("nula jedan dva tri četiri pet šest sedam osam devet deset jedanaest dvanaest trinaest četrnaest petnaest šesnaest sedamnaest osamnaest devetnaest".split(" ").map((x,i) => [x,i]));
for (const x of ["jedna","jedno","jednu"]) mali.set(x,1);
mali.set("dvije",2);
const desetice = new Map("dvadeset trideset četrdeset pedeset šezdeset sedamdeset osamdeset devedeset".split(" ").map((x,i) => [x,20+i*10]));
const nazivi = new Map([["polovicu",50],["polovinu",50],["četvrtinu",25],["petinu",20],["desetinu",10],["tisućinu",0.1]]);

const stotice = new Map("sto dvjesto tristo četiristo petsto šesto sedamsto osamsto devetsto".split(" ").map((x,i) => [x,100+i*100]));
for (const x of ["stotina","stotinu"]) stotice.set(x,100);
const redovi = new Map<string,number>();
for (const [red, oblici] of [[3, "tisuća tisuće tisuću thousand"], [6, "milijun milijuna milijune million"],
  [9, "milijarda milijarde milijardi milijardu billion"]] as const)
  for (const x of oblici.split(" ")) redovi.set(x,red);

// Faktor je potencija desetke. Simbole energije i snage ne spajamo.
// Neodređene složene jedinice poput m/s ne pretvaramo u metre.
const mjere = new Map<string, [string,number]>();
for (const [velicina, red, imena] of [
  ["m",0,"m metar metra metara"], ["m",3,"km kilometar kilometra kilometara"],
  ["m",-2,"cm centimetar centimetra centimetara"], ["m",-3,"mm milimetar milimetra milimetara"],
  ["g",0,"g gram grama"], ["g",3,"kg kilogram kilograma"], ["g",-3,"mg miligram miligrama"],
  ["l",0,"l litra litre litara"], ["l",-3,"ml mililitar mililitra mililitara"],
  ["W",0,"W"], ["W",3,"kW"], ["W",6,"MW"], ["W",-3,"mW"],
  ["Wh",0,"Wh"], ["Wh",3,"kWh"], ["Wh",6,"MWh"], ["Wh",-3,"mWh"],
  ["EUR",0,"€ eur eura euro"], ["USD",0,"$ usd dolara dolar"],
] as const) for (const x of imena.split(" ")) mjere.set(x,[velicina,red]);

// Kanonski decimalni zapis bez gubitka znamenki iznad Number.MAX_SAFE_INTEGER.
function iznos(zapis: string, red: number, jedinica: string) {
  const [cijeli, dio = ""] = zapis.replace(/^[+-]/,"").split(".");
  const znamenke = (cijeli + dio).replace(/^0+/, "");
  if (!znamenke) return "0" + jedinica;
  const baza = znamenke.replace(/0+$/, "");
  const e = red - dio.length + znamenke.length - baza.length;
  return (zapis.startsWith("-") ? "-" : "") + baza + (e ? "e" + e : "") + jedinica;
}

function kolicine(t: string) {
  const tokeni = t.normalize("NFC").match(/[+−-]?\d+(?:[.,]\d+)?|\p{L}+|%|[^\s]/gu) ?? [];
  const r = tokeni.map(x => x.toLowerCase());
  let slozen = false;
  const brojevi: string[] = [];
  let udio: number | undefined;
  let nazivnik: number | undefined;
  for (let i=0; i<r.length; i++) {
    // „za stotinu” može značiti i +100. Ne izvodi se zaključak o udjelu.
    const dio = i + (r[i+1] === "jednu" ? 2 : 1);
    if (r[i] === "za" && nazivi.has(r[dio])) {
      i = dio;
      udio = nazivi.get(r[i])!;
      brojevi.push(iznos(String(udio),0,"%"));
      continue;
    }
    const pocetak = i;
    const stotica = stotice.get(r[i]);
    if (stotica) {
      const j = i + (r[i+1] === "i" ? 2 : 1);
      if (mali.has(r[j]) || desetice.has(r[j])) i = j;
    }
    const d = desetice.get(r[i]);
    let n = d ?? mali.get(r[i]);
    if (d !== undefined) {
      const j = i + (r[i+1] === "i" ? 2 : 1);
      const jedinica = mali.get(r[j]);
      if (jedinica && jedinica < 10) { n = d + jedinica; i = j; }
    }
    if (stotica) n = stotica + (n ?? 0);
    const samostalniRed = redovi.get(r[i]);
    const zapis = samostalniRed ? "1" : n === undefined ? r[i].replace(",", ".").replace("−", "-") : String(n);
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(zapis)) continue;
    if (r[pocetak-2] === "od" && /^(svakih|svaka|svake)$/.test(r[pocetak-1])) nazivnik = brojevi.length;
    const red = samostalniRed ?? redovi.get(r[i+1]) ?? 0;
    if (!samostalniRed && red) i++;
    if (red && (stotice.has(r[i+1]) || mali.has(r[i+1]) || desetice.has(r[i+1]))) slozen = true;
    const posto = /^(posto|percent|%)$/.test(r[i+1]);
    if (posto) {
      udio = Number(zapis) * 10**red;
      if (!Number.isFinite(udio) || Math.abs(udio) > Number.MAX_SAFE_INTEGER) slozen = true;
    }
    const iza = mjere.get(tokeni[i+1]) ?? mjere.get(r[i+1]);
    const prije = /^(€|\$|eur|usd)$/.test(r[pocetak-1]) ? mjere.get(r[pocetak-1]) : undefined;
    const mjera = iza ?? prije;
    if (prije && (posto || (iza && iza[0] !== prije[0]))) slozen = true;
    // Tisućice i decimale mogu imati isti separator u različitim jezicima.
    if (/^[+-]?[1-9]\d{0,2}\.\d{3}$/.test(zapis)) slozen = true;
    if (mjera && ["/","²","³","^"].includes(r[i+2])) slozen = true;
    brojevi.push(iznos(zapis, red + (mjera?.[1] ?? 0), posto ? "%" : (mjera?.[0] ?? "")));
  }
  // „x od svakih y” ili „od svakih y ... x”. Uz treći broj ne pretpostavljaj omjer.
  if (!slozen && brojevi.length === 2 && nazivnik !== undefined && udio === undefined) {
    const od = Number(brojevi[nazivnik]), koliko = Number(brojevi[1-nazivnik]);
    if (od > 0 && koliko >= 0 && koliko <= od) {
      const p = 100 * koliko / od;
      if (Number.isFinite(p)) return { brojevi: [iznos(String(p),0,"%")], udio: p };
    }
  }
  return { brojevi, slozen, udio: !slozen && brojevi.length === 1 ? udio : undefined };
}

// Različite eksplicitne uzroke čuvamo za pregled. Uspoređujemo početak
// obrazloženja, tako da udaljena zajednička vremenska oznaka ne bude dovoljna.
function uzrok(r: string[]) {
  const i = r.findIndex(x => /^(jer|zbog|zahvaljujuci|uslijed|buduci|because)$/.test(x));
  if (i === -1) return [];
  return r.slice(i+1).filter(x => x.length >= 4 && !STOP_RIJECI.has(x)).slice(0,3).map(korijenRijeci);
}

// Za slabije kandidate na engleskom tražimo i slaganje radnje ako obje
// rečenice sadrže prepoznatljive glagolske oblike. Ovo nije sintaktički parser.
function radnje(r: string[]) {
  if (!r.some(x => /^(the|an|were|was|with|from|they|their|and)$/.test(x))) return [];
  return r.filter(x => /^[a-z]{3,}(?:ed|ing)$/.test(x)).map(x => x.replace(/(?:ed|ing)$/, ""));
}
function razliciti(a: string[], b: string[]) {
  return a.length > 0 && b.length > 0 && !a.some(x => b.includes(x));
}

// Vremenski odnos uspoređujemo uz zajednički događaj, primjerice
// „prije isplate” i „poslije isplate”. Dvije različite vremenske točke nisu sukob.
function vrijeme(r: string[]) {
  const dogadjaji = new Map<string, number>();
  for (let i=0; i<r.length; i++) {
    const smjer = /^(prije|before)$/.test(r[i]) ? -1 : /^(poslije|nakon|after)$/.test(r[i]) ? 1 : 0;
    if (!smjer) continue;
    const j = i + (/^(the|a|an|samog|same)$/.test(r[i+1]) ? 2 : 1);
    if (!r[j] || r[j].length < 3 || STOP_RIJECI.has(r[j])) continue;
    const k = korijenRijeci(r[j]);
    dogadjaji.set(k, dogadjaji.has(k) && dogadjaji.get(k) !== smjer ? 0 : smjer);
  }
  return dogadjaji;
}
function suprotnoVrijeme(a: Map<string,number>, b: Map<string,number>) {
  return [...a].some(([k,v]) => v * (b.get(k) ?? 0) === -1);
}

function obiljezja(t: string) {
  const rijeci = normalizeWords(t, true);
  const { brojevi, slozen } = kolicine(t);
  const negacija = rijeci.some(r => /^(?:ne|nije|nisam|nisi|nismo|niste|nisu|nikad|nikada|nema|nece|not|never|no)$/.test(r));
  const usporedba = (i: number) => !/^(often|frequently)$/.test(rijeci[i+1]);
  const rast = rijeci.some((r,i) => /^(?:povec|poras|rast|naras|vec[aiu]|vise$|increas|grew$|higher$|rose$)/.test(r)
    || (r === "more" && usporedba(i)));
  const pad = rijeci.some((r,i) => /^(?:smanj|pad$|pada|pal[iao]|pao$|manje$|opad|sniz|decreas|fell$|lower$|fewer$|declin)/.test(r)
    || (r === "less" && usporedba(i)));
  // Usporedba učestalosti može imati suprotan znak od promjene količine.
  const cesce = rijeci.some((r,i) => r === "cesce" || r === "more" && /^(often|frequently)$/.test(rijeci[i+1]));
  const rjedje = rijeci.some((r,i) => r === "rjede" || r === "less" && /^(often|frequently)$/.test(rijeci[i+1]));
  const korijeni = new Set(rijeci.filter(r => /^[a-z]{4,}$/.test(r) && !STOP_RIJECI.has(r)).map(korijenRijeci));
  return { brojevi, slozen, vrijeme: vrijeme(rijeci), ucestalost: Number(cesce) - Number(rjedje), uzrok: uzrok(rijeci), radnje: radnje(rijeci), negacija, smjer: Number(rast) - Number(pad), korijeni };
}

export function kandidatParafraze(upit: string, izvor: string, prvi: number, drugi: number | null, prag: number) {
  if (![prvi, drugi ?? prvi, prag].every(v => Number.isFinite(v) && Math.abs(v) <= 1.00001)
    || (drugi !== null && drugi > prvi)) throw Error("Neispravan poredak ili sličnost");
  const a = obiljezja(upit), b = obiljezja(izvor);
  const brojke = a.brojevi.length > 0 && b.brojevi.length > 0;
  const istiBrojevi = brojke && !a.slozen && !b.slozen && a.brojevi.join("|") === b.brojevi.join("|");
  const zajednicki = [...a.korijeni].filter(r => b.korijeni.has(r)).length;
  // Dodatni kandidat samo uz odmak od drugog izvora i neovisnu tekstualnu potporu.
  const dodatni = drugi !== null && prvi >= 0.65 && prvi - drugi >= 0.20
    && (zajednicki >= 2 || (istiBrojevi && zajednicki >= 1));
  if (prvi < prag && !dodatni) return "bez-kandidata";
  if (brojke && !istiBrojevi) return "pregled-brojeva";
  if (a.negacija !== b.negacija) return "pregled-negacije";
  const obrat = obrati(upit, izvor).pregled;
  if (obrat === "uloge") return "pregled-uloga";
  if (obrat === "uvjet") return "pregled-uvjeta";
  if (obrat === "uzrok") return "pregled-uzroka";
  if (suprotnoVrijeme(a.vrijeme,b.vrijeme)) return "pregled-vremena";
  if (a.smjer * b.smjer === -1 || a.ucestalost * b.ucestalost === -1) return "pregled-smjera";
  if (razliciti(a.uzrok,b.uzrok)) return "pregled-uzroka";
  if (prvi < prag && razliciti(a.radnje,b.radnje)) return "pregled-radnje";
  return prvi >= prag ? "kandidat" : "dodatni-kandidat";
}

export function pregledUdjela(upit: string, izvor: string, prvi: number, drugi: number): boolean {
  if (!(prvi >= 0.65 && prvi <= 1.00001 && drugi >= -1.00001 && prvi - drugi >= 0.10)) return false;
  const x = kolicine(upit).udio;
  if (x === undefined || x !== kolicine(izvor).udio) return false;
  const a = obiljezja(upit), b = obiljezja(izvor);
  return !suprotnoVrijeme(a.vrijeme,b.vrijeme) && a.ucestalost * b.ucestalost !== -1 && a.smjer !== 0 && a.smjer === b.smjer && a.negacija === b.negacija &&
    [...a.korijeni].some(k => b.korijeni.has(k));
}
