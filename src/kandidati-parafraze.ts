// Izoliran pokus za par rečenica. Ocjene su kosinusne sličnosti iz istog modela.
// Razlika u tvrdnjama ne isključuje moguće preuzimanje. Čuva se za ručni pregled.
import { korijenRijeci, STOP_RIJECI } from "./parafraza.ts";
import { normalizeWords } from "./plagijat.ts";

// Jednostavni hrvatski brojevi 0–100 te zapisi znamenkama. Složeni
// višeznamenkasti izrazi, mjerne jedinice i vezanje broja uz entitet nisu riješeni.
const mali = new Map("nula jedan dva tri četiri pet šest sedam osam devet deset jedanaest dvanaest trinaest četrnaest petnaest šesnaest sedamnaest osamnaest devetnaest".split(" ").map((x,i) => [x,i]));
for (const x of ["jedna","jedno","jednu"]) mali.set(x,1);
mali.set("dvije",2);
const desetice = new Map("dvadeset trideset četrdeset pedeset šezdeset sedamdeset osamdeset devedeset".split(" ").map((x,i) => [x,20+i*10]));
const nazivi = new Map([["polovicu",50],["polovinu",50],["četvrtinu",25],["petinu",20],["desetinu",10],["tisućinu",0.1]]);

function kolicine(t: string) {
  const r = t.normalize("NFC").toLowerCase().match(/[+−-]?\d+(?:[.,]\d+)?|\p{L}+|%|[^\s]/gu) ?? [];
  // Nepodržani redovi veličine ne smiju ostaviti samo zadnju deseticu.
  const slozen = r.some(x => /^(?:dvjesto|tristo|četiristo|petsto|šesto|sedamsto|osamsto|devetsto|stotin[aeiu]|tisuć[aeiu]|milijun[aieu]?|milijard[aeiu])$/.test(x));
  const brojevi: string[] = [];
  let udio: number | undefined;
  let nazivnik: number | undefined;
  for (let i=0; i<r.length; i++) {
    // „za stotinu” može značiti i +100. Ne izvodi se zaključak o udjelu.
    const dio = i + (r[i+1] === "jednu" ? 2 : 1);
    if (r[i] === "za" && nazivi.has(r[dio])) {
      i = dio;
      udio = nazivi.get(r[i])!;
      brojevi.push(String(udio) + "%");
      continue;
    }
    const pocetak = i;
    const d = desetice.get(r[i]);
    let n = d ?? mali.get(r[i]) ?? (r[i] === "sto" ? 100 : undefined);
    if (d !== undefined) {
      const j = i + (r[i+1] === "i" ? 2 : 1);
      const jedinica = mali.get(r[j]);
      if (jedinica && jedinica < 10) { n = d + jedinica; i = j; }
    }
    const zapis = n === undefined ? r[i].replace(",", ".").replace("−", "-") : String(n);
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(zapis)) continue;
    if (r[pocetak-2] === "od" && /^(svakih|svaka|svake)$/.test(r[pocetak-1])) nazivnik = brojevi.length;
    const posto = /^(posto|percent|%)$/.test(r[i+1]);
    if (posto) udio = Number(zapis);
    brojevi.push(zapis + (posto ? "%" : ""));
  }
  // „x od svakih y” ili „od svakih y ... x”. Uz treći broj ne pretpostavljaj omjer.
  if (!slozen && brojevi.length === 2 && nazivnik !== undefined && udio === undefined) {
    const od = Number(brojevi[nazivnik]), koliko = Number(brojevi[1-nazivnik]);
    if (od > 0 && koliko >= 0 && koliko <= od) {
      const p = 100 * koliko / od;
      return { brojevi: [String(p) + "%"], udio: p };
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

function obiljezja(t: string) {
  const rijeci = normalizeWords(t, true);
  const { brojevi, slozen } = kolicine(t);
  const negacija = rijeci.some(r => /^(?:ne|nije|nisam|nisi|nismo|niste|nisu|nikad|nikada|nema|nece|not|never|no)$/.test(r));
  const rast = rijeci.some(r => /^(?:povec|poras|rast|naras|vec[aiu]|vise$|increas|grew$)/.test(r));
  const pad = rijeci.some(r => /^(?:smanj|pad$|pada|pal[iao]|pao$|manje$|opad|sniz|decreas|fell$)/.test(r));
  const korijeni = new Set(rijeci.filter(r => /^[a-z]{4,}$/.test(r) && !STOP_RIJECI.has(r)).map(korijenRijeci));
  return { brojevi, slozen, uzrok: uzrok(rijeci), radnje: radnje(rijeci), negacija, smjer: Number(rast) - Number(pad), korijeni };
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
  if (a.smjer * b.smjer === -1) return "pregled-smjera";
  if (razliciti(a.uzrok,b.uzrok)) return "pregled-uzroka";
  if (prvi < prag && razliciti(a.radnje,b.radnje)) return "pregled-radnje";
  return prvi >= prag ? "kandidat" : "dodatni-kandidat";
}

export function pregledUdjela(upit: string, izvor: string, prvi: number, drugi: number): boolean {
  if (!(prvi >= 0.65 && prvi <= 1.00001 && drugi >= -1.00001 && prvi - drugi >= 0.10)) return false;
  const x = kolicine(upit).udio;
  if (x === undefined || x !== kolicine(izvor).udio) return false;
  const a = obiljezja(upit), b = obiljezja(izvor);
  return a.smjer !== 0 && a.smjer === b.smjer && a.negacija === b.negacija &&
    [...a.korijeni].some(k => b.korijeni.has(k));
}
