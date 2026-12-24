import { normalizeWords, MemoryIndex, type Report } from "./plagijat.ts";

// Uobičajene hrvatske akademske fraze i predlošci koji se ne broje u sličnost.
// Popis se gradi iz pilot radova i ručno pregledava, vidi docs/02-stop-fraze.md.
export const STOP_FRAZE: string[] = [
  "u ovom radu",
  "cilj ovog rada je",
  "svrha ovog rada je",
  "u zaključku se može reći",
  "može se zaključiti da",
  "s druge strane",
  "s jedne strane",
  "u skladu s navedenim",
  "na temelju navedenog",
  "kao što je već navedeno",
  "važno je napomenuti da",
  "treba istaknuti da",
  "iz svega navedenog proizlazi",
  "predmet ovog istraživanja je",
  "rezultati istraživanja pokazuju da",
  "u nastavku rada prikazat će se",
  "ovaj rad bavi se",
  "teorijski okvir ovog rada",
  "izjavljujem da sam ovaj rad izradio samostalno",
  "izjavljujem da sam ovaj rad izradila samostalno",
  "zahvaljujem mentoru na pomoći",
  "sveučilište u zagrebu",
  "fakultet političkih znanosti",
  "završni rad",
  "diplomski rad",
  "seminarski rad",
  "popis literature",
  "popis slika",
  "popis tablica",
  "sažetak",
  "ključne riječi",
];

const NASLOVI_BIBLIOGRAFIJE = [
  "popis literature",
  "literatura",
  "bibliografija",
  "izvori",
  "reference",
  "popis izvora",
];

// Vraća tekst bez bibliografije: sve od naslova bibliografije nadalje se odreže.
// Naslov se traži kao zaseban redak, da se riječ "literatura" u tekstu ne odreže.
// Redak sadržaja ("Popis literature .... 10") nije naslov bibliografije:
// bez ovoga cijelo tijelo rada nestaje jer sadržaj dolazi prije tijela.
// Bibliografija je na kraju, pa se uzima zadnji pravi naslov.
export function ukloniBibliografiju(text: string): { tijelo: string; imaBibliografiju: boolean } {
  const lines = text.split(/\r?\n/);
  let naslov = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/\.{3,}/.test(lines[i])) continue; // redak sadržaja s točkicama
    const clean = lines[i].trim().toLowerCase().replace(/[:.0-9]/g, "").trim();
    if (NASLOVI_BIBLIOGRAFIJE.includes(clean)) naslov = i;
  }
  if (naslov >= 0) {
    return { tijelo: lines.slice(0, naslov).join("\n"), imaBibliografiju: true };
  }
  return { tijelo: text, imaBibliografiju: false };
}

// Položaji riječi koje pripadaju stop frazama u normaliziranom tekstu.
export function stopPolozaji(words: string[], fraze: string[] = STOP_FRAZE): Set<number> {
  const out = new Set<number>();
  const plain = words.map((w) => normalizeWords(w, true)[0] ?? w);
  for (const fraza of fraze) {
    const fw = normalizeWords(fraza, true);
    if (fw.length === 0) continue;
    for (let i = 0; i + fw.length <= plain.length; i++) {
      let ok = true;
      for (let j = 0; j < fw.length; j++) {
        if (plain[i + j] !== fw[j]) { ok = false; break; }
      }
      if (ok) for (let j = 0; j < fw.length; j++) out.add(i + j);
    }
  }
  return out;
}

export interface OcisceniReport extends Report {
  excludedWords: number; // bibliografija + stop fraze, ne broje se u postotak
  imaBibliografiju: boolean;
}

// Indeksiranje bez bibliografije: naslovi iz popisa literature ne smiju
// lažno pogađati tijelo tuđeg rada.
export function dodajOcisceno(index: MemoryIndex, docId: string, text: string): void {
  index.add(docId, ukloniBibliografiju(text).tijelo);
}

// Provjera s isključenjem bibliografije i stop fraza iz brojnika i nazivnika.
export function provjeriOcisceno(
  index: MemoryIndex,
  text: string,
  excludeDocId?: string,
): OcisceniReport {
  const { tijelo, imaBibliografiju } = ukloniBibliografiju(text);
  const report = index.check(tijelo, excludeDocId);
  const words = normalizeWords(tijelo);
  const stop = stopPolozaji(words);

  // Podudarane riječi izvan stop fraza.
  const matched = new Set<number>();
  for (const m of report.matches) {
    for (let i = m.startWord; i <= m.endWord; i++) {
      if (!stop.has(i)) matched.add(i);
    }
  }
  const nazivnik = Math.max(words.length - stop.size, 0);
  const sources = report.sources
    .map((s) => {
      const set = new Set<number>();
      for (const m of report.matches.filter((x) => x.sourceId === s.sourceId)) {
        for (let i = m.startWord; i <= m.endWord; i++) if (!stop.has(i)) set.add(i);
      }
      return { sourceId: s.sourceId, matchedWords: set.size };
    })
    .filter((s) => s.matchedWords > 0)
    .sort((a, b) => b.matchedWords - a.matchedWords);

  const biblioWords = normalizeWords(text).length - words.length;
  return {
    ...report,
    wordCount: nazivnik,
    matchedWords: matched.size,
    similarityPercent: nazivnik
      ? Math.round((matched.size / nazivnik) * 1000) / 10
      : 0,
    matches: report.matches.filter((m) => {
      for (let i = m.startWord; i <= m.endWord; i++) if (!stop.has(i)) return true;
      return false;
    }),
    sources,
    excludedWords: biblioWords + stop.size,
    imaBibliografiju,
  };
}
