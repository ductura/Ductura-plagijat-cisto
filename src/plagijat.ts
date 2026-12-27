import { createHash } from "node:crypto";
import { pripremiTekst } from "./tekst.ts";

export interface Fingerprint { hash: string; position: number; }
export interface Match { sourceId: string; startWord: number; endWord: number; lengthWords: number; }
export interface Report {
  wordCount: number;
  matchedWords: number;
  similarityPercent: number;
  matches: Match[];
  sources: { sourceId: string; matchedWords: number }[];
  note: string;
}

const DIACRITICS: Record<string, string> = {
  č: "c", ć: "c", ž: "z", š: "s", đ: "d",
};

export function normalizeWords(text: string, stripDiacritics = false): string[] {
  const words = pripremiTekst(text).rijeci.map((r) => r.rijec);
  return stripDiacritics ? bezKvacica(words) : words;
}
export const bezKvacica = (rijeci: string[]): string[] => rijeci.map((w) => w.replace(/[čćžšđ]/g, (c) => DIACRITICS[c] ?? c));

export function ngramHashes(words: string[], n = 8): Fingerprint[] {
  const out: Fingerprint[] = [];
  for (let i = 0; i + n <= words.length; i++) {
    const gram = words.slice(i, i + n).join(" ");
    const hash = createHash("sha256").update(gram).digest("hex").slice(0, 32);
    out.push({ hash, position: i });
  }
  return out;
}

// Winnowing: smallest hash in each window of w consecutive n-grams.
// Guarantees a shared run of n + w - 1 words is always detected.
export function winnow(fps: Fingerprint[], w = 4): Fingerprint[] {
  if (fps.length === 0) return [];
  if (fps.length <= w) {
    let min = fps[0];
    for (const f of fps) if (f.hash < min.hash) min = f;
    return [min];
  }
  const selected = new Map<number, Fingerprint>();
  for (let i = 0; i + w <= fps.length; i++) {
    let min = fps[i];
    for (let j = i + 1; j < i + w; j++) {
      if (fps[j].hash <= min.hash) min = fps[j];
    }
    selected.set(min.position, min);
  }
  return [...selected.values()].sort((a, b) => a.position - b.position);
}

export function fingerprints(text: string, n = 8, w = 4): Fingerprint[] {
  const words = normalizeWords(text);
  const plain = normalizeWords(text, true);
  const a = winnow(ngramHashes(words, n), w);
  const b = winnow(ngramHashes(plain, n), w);
  const seen = new Set<string>();
  const out: Fingerprint[] = [];
  for (const f of [...a, ...b]) {
    const key = f.hash + "@" + f.position;
    if (!seen.has(key)) { seen.add(key); out.push(f); }
  }
  return out.sort((x, y) => x.position - y.position);
}

export class MemoryIndex {
  private byHash = new Map<string, { docId: string; position: number }[]>();
  private docs = new Map<string, number>(); // docId -> wordCount

  add(docId: string, text: string): void {
    this.docs.set(docId, normalizeWords(text).length);
    for (const f of fingerprints(text)) {
      const list = this.byHash.get(f.hash) ?? [];
      list.push({ docId, position: f.position });
      this.byHash.set(f.hash, list);
    }
  }

  // Brisanje rada iz indeksa, za rok čuvanja i zahtjev fakulteta.
  // Vraća broj uklonjenih otisaka. Revizijski zapis vodi pozivatelj.
  remove(docId: string): number {
    if (!this.docs.has(docId)) return 0;
    this.docs.delete(docId);
    let removed = 0;
    for (const [hash, list] of this.byHash) {
      const kept = list.filter((h) => h.docId !== docId);
      removed += list.length - kept.length;
      if (kept.length === 0) this.byHash.delete(hash);
      else if (kept.length !== list.length) this.byHash.set(hash, kept);
    }
    return removed;
  }

  has(docId: string): boolean {
    return this.docs.has(docId);
  }

  check(text: string, excludeDocId?: string): Report {
    const words = normalizeWords(text);
    const fps = fingerprints(text);
    const matched = new Set<number>();
    const perSource = new Map<string, Set<number>>();
    const rawMatches: Match[] = [];
    const N = 8;
    for (const f of fps) {
      for (const hit of this.byHash.get(f.hash) ?? []) {
        if (hit.docId === excludeDocId) continue;
        rawMatches.push({
          sourceId: hit.docId,
          startWord: f.position,
          endWord: f.position + N - 1,
          lengthWords: N,
        });
        const set = perSource.get(hit.docId) ?? new Set<number>();
        for (let i = f.position; i < f.position + N; i++) {
          matched.add(i);
          set.add(i);
        }
        perSource.set(hit.docId, set);
      }
    }
    // Merge overlapping matches per source.
    const matches: Match[] = [];
    const bySource = new Map<string, Match[]>();
    for (const m of rawMatches) {
      const list = bySource.get(m.sourceId) ?? [];
      list.push(m);
      bySource.set(m.sourceId, list);
    }
    for (const [sourceId, list] of bySource) {
      list.sort((a, b) => a.startWord - b.startWord);
      let cur = { ...list[0] };
      for (const m of list.slice(1)) {
        if (m.startWord <= cur.endWord + 1) {
          cur.endWord = Math.max(cur.endWord, m.endWord);
        } else {
          cur.lengthWords = cur.endWord - cur.startWord + 1;
          matches.push(cur);
          cur = { ...m };
        }
      }
      cur.lengthWords = cur.endWord - cur.startWord + 1;
      matches.push(cur);
    }
    matches.sort((a, b) => b.lengthWords - a.lengthWords);
    const sources = [...perSource.entries()]
      .map(([sourceId, set]) => ({ sourceId, matchedWords: set.size }))
      .sort((a, b) => b.matchedWords - a.matchedWords);
    return {
      wordCount: words.length,
      matchedWords: matched.size,
      similarityPercent: words.length
        ? Math.round((matched.size / words.length) * 1000) / 10
        : 0,
      matches,
      sources,
      note: "Sličnost nije plagijat. Nastavnik odlučuje.",
    };
  }
}

export function compare(a: string, b: string): Report {
  const index = new MemoryIndex();
  index.add("izvor", b);
  return index.check(a);
}
