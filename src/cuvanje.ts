import { MemoryIndex } from "./plagijat.ts";

// Rok čuvanja otisaka. Otisci bez teksta i dalje su osobni podatak jer se
// mogu povezati s autorom, pa rok mora biti u ugovoru s fakultetom.
export interface ZapisCuvanja {
  docId: string;
  ustanova: string;
  predano: Date;
  rokCuvanjaDana: number;
}

export function istjece(z: ZapisCuvanja): Date {
  return new Date(z.predano.getTime() + z.rokCuvanjaDana * 86400000);
}

export function isteklo(z: ZapisCuvanja, sada: Date): boolean {
  return sada.getTime() >= istjece(z).getTime();
}

export interface RevizijskiZapis {
  docId: string;
  ustanova: string;
  radnja: "brisanje-istek-roka" | "brisanje-zahtjev-fakulteta";
  uklonjenihOtisaka: number;
  vrijeme: Date;
}

// Briše istekle zapise iz indeksa i vraća revizijske zapise za evidenciju.
// U produkciji isto radi noćni worker nad Postgres tablicama.
export function obrisiIstekle(
  index: MemoryIndex,
  zapisi: ZapisCuvanja[],
  sada: Date,
): { revizija: RevizijskiZapis[]; preostali: ZapisCuvanja[] } {
  const revizija: RevizijskiZapis[] = [];
  const preostali: ZapisCuvanja[] = [];
  for (const z of zapisi) {
    if (isteklo(z, sada)) {
      revizija.push({
        docId: z.docId,
        ustanova: z.ustanova,
        radnja: "brisanje-istek-roka",
        uklonjenihOtisaka: index.remove(z.docId),
        vrijeme: sada,
      });
    } else {
      preostali.push(z);
    }
  }
  return { revizija, preostali };
}

export function obrisiNaZahtjev(
  index: MemoryIndex,
  z: ZapisCuvanja,
  sada: Date,
): RevizijskiZapis {
  return {
    docId: z.docId,
    ustanova: z.ustanova,
    radnja: "brisanje-zahtjev-fakulteta",
    uklonjenihOtisaka: index.remove(z.docId),
    vrijeme: sada,
  };
}
