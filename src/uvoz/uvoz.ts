// Uvoz javnih izvora iz Hrcka i Dabra (OAI-PMH). U bazu idu otisci, metapodaci,
// poveznica i licenca. PDF i pocetke stranica dobiva aplikacija, za prikaz izvornika.
import { izvornikPdf, procitajRad, type Izvornik } from "../citanje/index.ts";
import type { JavniIzvor as OaiZapis } from "../javni.ts";
import type { JavniIzvor } from "../baza/pg-zbirka.ts";
import { dozvolaIzvora } from "./dozvola.ts";
import { citajKatalog, KatalogGreska, type Katalog, type Mreza } from "./katalog.ts";
import { HostOdbio, RobotsZabranjuje } from "./mreza.ts";

export interface OpcijeUvoza {
  /** Najranija promjena zapisa, GGGG-MM-DD. */
  od: string;
  najviseIzvora: number;
  najviseStranica?: number;
  imaVec?: (id: string) => Promise<boolean>;
  zapis?: (r: string) => void;
}
export interface IshodUvoza { pregledano: number; uvezeno: number; povuceno: number; preskoceno: Record<string, number>; prekinuto?: string;
  /** Zasto prolaz nije stigao do kraja kataloga, a nije greska. */
  nepotpuno?: "granica-stranica" | "granica-izvora" }

export const zabrojiPreskoceno = (i: IshodUvoza) => (razlog: string): void => { i.preskoceno[razlog] = (i.preskoceno[razlog] ?? 0) + 1; };

/** Adrese punog teksta. Hrcak ih navodi, a u Dabru se slazu iz oznake objekta. */
export function adreseTeksta(z: OaiZapis): string[] {
  const hrcak = (z.identifikatori ?? []).filter((x) => /^https:\/\/hrcak\.srce\.hr\/file\/\d+$/.test(x));
  if (hrcak.length > 0) return [...new Set(hrcak)];
  const m = /^oai:[\w.-]+:([a-z0-9]+)_(\d+)$/i.exec(z.identifikator);
  const host = z.izvornaBaza && URL.canParse(z.izvornaBaza) ? new URL(z.izvornaBaza).host : "";
  return m && /^[\w-]+(?:\.[\w-]+)*\.hr$/.test(host) ? [`https://${host}/object/${m[1]}:${m[2]}/FILE0`] : [];
}

export async function uvezi(
  katalog: Katalog,
  mreza: Mreza,
  baza: { upisi: (i: JavniIzvor, tekst: string, izvornik?: Izvornik) => Promise<void>; obrisi: (id: string) => Promise<boolean> },
  o: OpcijeUvoza,
): Promise<IshodUvoza> {
  const ishod: IshodUvoza = { pregledano: 0, uvezeno: 0, povuceno: 0, preskoceno: {} };
  const preskoci = zabrojiPreskoceno(ishod);
  let nastavak: string | undefined;
  try {
    for await (const odgovor of citajKatalog(katalog, mreza, { od: o.od, najviseStranica: o.najviseStranica ?? 10 })) {
      nastavak = odgovor.nastavak;
      for (const id of odgovor.obrisani) if (await baza.obrisi(id)) ishod.povuceno++;
      for (const [i, z] of odgovor.zapisi.entries()) {
        ishod.pregledano++;
        const d = dozvolaIzvora(z.prava ?? []);
        if (!d.ok) {
          // Izvor koji je izgubio dozvolu ne ostaje u bazi.
          if (await baza.obrisi(z.identifikator)) ishod.povuceno++;
          preskoci(d.razlog);
          continue;
        }
        if (await o.imaVec?.(z.identifikator)) { preskoci("vec-u-bazi"); continue; }
        const adrese = adreseTeksta(z);
        if (adrese.length === 0) { preskoci("bez-punog-teksta"); continue; }
        try {
          const b = await mreza.dohvati(adrese[0]), c = await procitajRad(b);
          if (!c.ok) { preskoci(c.razlog); continue; }
          if (c.rad.neprocitaneStranice.length > 0) { preskoci("djelomicno-citljiv"); continue; }
          await baza.upisi({
            id: z.identifikator, naslov: z.naslov, autori: z.autori.join("; ") || undefined, godina: z.godina,
            poveznica: katalog === "hrcak" ? z.identifikatori!.find((x) => /hrcak\.srce\.hr\/\d+$/.test(x)) ?? adrese[0] : adrese[0], licenca: d.licenca,
          }, c.rad.tekst.slice(0, c.rad.tijeloDo), izvornikPdf(c.rad, b));
          ishod.uvezeno++;
          o.zapis?.(`${z.identifikator} ${d.licenca}`);
        } catch (g) {
          if (g instanceof HostOdbio) { preskoci("host-odbio"); throw g; } // Repozitoriji Dabra dijele istu zastitu, pa se ne pokusava sljedeci.
          else if (g instanceof RobotsZabranjuje) preskoci("robots-zabranjuje");
          else preskoci("nije-dohvaceno");
        }
        if (ishod.uvezeno >= o.najviseIzvora && (nastavak || i + 1 < odgovor.zapisi.length)) return { ...ishod, nepotpuno: "granica-izvora" };
      }
    }
    if (nastavak) ishod.nepotpuno = "granica-stranica";
  } catch (g) {
    ishod.prekinuto = g instanceof HostOdbio ? "host je odbio zahtjev" : g instanceof KatalogGreska ? `katalog: ${g.message}` : (g as Error).message;
  }
  return ishod;
}
