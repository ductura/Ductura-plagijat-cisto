// Izoliran pokus za par rečenica. Ocjene su kosinusne sličnosti iz istog modela.
// Razlika u tvrdnjama ne isključuje moguće preuzimanje. Čuva se za ručni pregled.
import { korijenRijeci, STOP_RIJECI } from "./parafraza.ts";
import { normalizeWords } from "./plagijat.ts";

function obiljezja(t: string) {
  const rijeci = normalizeWords(t, true);
  const brojevi = (t.match(/[+−-]?\d+(?:[.,]\d+)?/gu) ?? []).map(b => b.replace(",", ".").replace("−", "-"));
  const negacija = rijeci.some(r => /^(?:ne|nije|nisam|nisi|nismo|niste|nisu|nikad|nikada|nema|nece|not|never|no)$/.test(r));
  const rast = rijeci.some(r => /^(?:povec|poras|rast|naras|vec[aiu]|vise$|increas|grew$)/.test(r));
  const pad = rijeci.some(r => /^(?:smanj|pad$|pada|pal[iao]|pao$|manje$|opad|sniz|decreas|fell$)/.test(r));
  const korijeni = new Set(rijeci.filter(r => /^[a-z]{4,}$/.test(r) && !STOP_RIJECI.has(r)).map(korijenRijeci));
  return { brojevi, negacija, smjer: Number(rast) - Number(pad), korijeni };
}

export function kandidatParafraze(upit: string, izvor: string, prvi: number, drugi: number | null, prag: number) {
  if (![prvi, drugi ?? prvi, prag].every(v => Number.isFinite(v) && Math.abs(v) <= 1.00001)
    || (drugi !== null && drugi > prvi)) throw Error("Neispravan poredak ili sličnost");
  const a = obiljezja(upit), b = obiljezja(izvor);
  const brojke = a.brojevi.length > 0 && b.brojevi.length > 0;
  const istiBrojevi = brojke && a.brojevi.join("|") === b.brojevi.join("|");
  const zajednicki = [...a.korijeni].filter(r => b.korijeni.has(r)).length;
  // Dodatni kandidat samo uz odmak od drugog izvora i neovisnu tekstualnu potporu.
  const dodatni = drugi !== null && prvi >= 0.65 && prvi - drugi >= 0.20
    && (zajednicki >= 2 || (istiBrojevi && zajednicki >= 1));
  if (prvi < prag && !dodatni) return "bez-kandidata";
  if (brojke && !istiBrojevi) return "pregled-brojeva";
  if (a.negacija !== b.negacija) return "pregled-negacije";
  if (a.smjer * b.smjer === -1) return "pregled-smjera";
  return prvi >= prag ? "kandidat" : "dodatni-kandidat";
}

// Zasebna razvojna provjera nakon prvog mjerenja. Prepoznaje samo jednostavne
// hrvatske udjele. Bez pouzdanog nazivnika ili uz više iznosa nema zaključka.
function udio(t: string): number | undefined {
  const nazivi = new Map([
    ["polovic", 50], ["polovin", 50], ["četvrtin", 25],
    ["petin", 20], ["desetin", 10], ["stotin", 1],
  ]);
  const desetice = new Map([["deset",10],["dvadeset",20],["trideset",30],["četrdeset",40],
    ["pedeset",50],["šezdeset",60],["sedamdeset",70],["osamdeset",80],["devedeset",90]]);
  const s = t.normalize("NFC").toLowerCase();
  const vrijednosti: number[] = [];
  for (const m of s.matchAll(/(?:^|\s)za\s+(?:jednu\s+)?(polovic|polovin|četvrtin|petin|desetin|stotin)u(?=$|[\s.,;!?])/gu))
    vrijednosti.push(nazivi.get(m[1])!);
  for (const m of s.matchAll(/(?:^|\s)(\d{1,2}|\p{L}+)\s*(?:%|posto)(?=$|[\s.,;!?])/gu)) {
    const n = desetice.get(m[1]) ?? Number(m[1]);
    if (Number.isFinite(n)) vrijednosti.push(n);
  }
  return vrijednosti.length === 1 ? vrijednosti[0] : undefined;
}

export function pregledUdjela(upit: string, izvor: string, prvi: number, drugi: number): boolean {
  if (!(prvi >= 0.65 && prvi <= 1.00001 && drugi >= -1.00001 && prvi - drugi >= 0.10)) return false;
  const x = udio(upit);
  if (x === undefined || x !== udio(izvor)) return false;
  const a = obiljezja(upit), b = obiljezja(izvor);
  return a.smjer !== 0 && a.smjer === b.smjer && a.negacija === b.negacija &&
    [...a.korijeni].some(k => b.korijeni.has(k));
}
