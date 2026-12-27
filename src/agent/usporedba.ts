// Usporedba rada s dokumentima iz velike zbirke na vise jezgri. Jedan dokument je jedan posao.
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { provjeriPodudarnost, ZbirkaUMemoriji, type Podudaranje } from "../provjera.ts";
import { prilagoditelj } from "../srodni.ts";
import { skupNizova, zajednickiDijelovi } from "../zbirke/indeks.ts";

export type Usporedi = (tekst: string) => Promise<Podudaranje[]> | Podudaranje[];
/** Usporeduju se samo dijelovi koji s radom dijele niz rijeci; mjesta u nalazu vrijede za rad, ne za cijeli izvor. */
export function usporedivac(rad: string): (tekst: string) => Podudaranje[] {
  const nizoviRada = skupNizova(rad), prilagodi = prilagoditelj(rad);
  return (tekst) => {
    const dijelovi = zajednickiDijelovi(nizoviRada, prilagodi(tekst));
    return dijelovi ? provjeriPodudarnost(rad, new ZbirkaUMemoriji([{ id: "x", vrsta: "izvor", tekst: dijelovi }])).podudaranja : [];
  };
}

/** Jedna jezgra ostaje posluzitelju. Radnik koji padne prijavi gresku za svoj dokument, a ostali nastavljaju. */
export function naViseJezgri(rad: string, jezgri = Math.min(8, availableParallelism() - 1)): { usporedi: Usporedi; zatvori(): void } {
  if (jezgri < 2) return { usporedi: usporedivac(rad), zatvori: () => {} };
  type Posao = { tekst: string; da(p: Podudaranje[]): void; ne(g: Error): void };
  const red: Posao[] = [], radnici = new Set<Worker>(), slobodni: Worker[] = [], uTijeku = new Map<Worker, Posao>();
  let zatvoreno = false;
  const daj = (w: Worker): void => {
    const p = red.shift();
    if (p) { uTijeku.set(w, p); w.postMessage(p.tekst); } else slobodni.push(w);
  };
  const novi = (): Worker => {
    const w = new Worker(new URL(import.meta.url), { workerData: { rad } });
    const pao = (g: Error): void => {
      if (!radnici.delete(w)) return;
      const i = slobodni.indexOf(w); if (i >= 0) slobodni.splice(i, 1);
      uTijeku.get(w)?.ne(g); uTijeku.delete(w);
      if (!zatvoreno && red.length) daj(novi());
    };
    w.on("message", (o: { p?: Podudaranje[]; g?: string }) => {
      const x = uTijeku.get(w);
      if (!x) return; // stiglo nakon zatvaranja
      uTijeku.delete(w);
      if (o.p) x.da(o.p); else x.ne(new Error(o.g));
      daj(w);
    });
    w.on("error", pao).on("exit", () => pao(new Error("usporedba je prekinuta")));
    radnici.add(w);
    return w;
  };
  return {
    usporedi: (tekst) => new Promise((da, ne) => {
      if (zatvoreno) { ne(new Error("usporedba je zatvorena")); return; }
      red.push({ tekst, da, ne });
      const w = slobodni.pop() ?? (radnici.size < jezgri ? novi() : undefined);
      if (w) daj(w);
    }),
    // Na gasenje se ne ceka: dretva ugasena usred pokretanja ne javi uvijek kraj, pa bi provjera ostala visjeti.
    zatvori: () => {
      zatvoreno = true;
      for (const p of [...red.splice(0), ...uTijeku.values()]) p.ne(new Error("usporedba je zatvorena"));
      uTijeku.clear();
      for (const w of radnici) void w.terminate();
      radnici.clear();
    },
  };
}

if (!isMainThread && parentPort && typeof workerData?.rad === "string") {
  const usporedi = usporedivac(workerData.rad), vrata = parentPort;
  vrata.on("message", (tekst: string) => {
    try { vrata.postMessage({ p: usporedi(tekst) }); } catch (g) { vrata.postMessage({ g: (g as Error).message }); }
  });
}
