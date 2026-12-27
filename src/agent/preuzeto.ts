// Radovi koje je osoba sama preuzela u pregledniku: iz mape preuzimanja uzima samo PDF za koji je Windows zapisao da
// dolazi s Hrcka ili iz repozitorija Dabra. Druge datoteke osobe ne otvara. Repozitoriju se ne salje nijedan zahtjev.
import { readdir, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { procitajRad } from "../citanje/index.ts";
import type { RedKataloga, Spremnik } from "./katalozi.ts";

const MIRNO_MS = 5_000, NAJVISE = 200_000_000;

/** Adresa punog teksta, ista kao u katalogu; prazno kad datoteka nije s Hrcka ili iz Dabra. */
export function adresaPreuzetog(oznaka: string): string | undefined {
  for (const kljuc of ["HostUrl", "ReferrerUrl"]) {
    const u = new RegExp(`^${kljuc}=(\\S+)`, "m").exec(oznaka)?.[1];
    if (!u || !URL.canParse(u)) continue;
    const { host, pathname } = new URL(u), hrcak = /^\/(?:en\/)?file\/(\d+)\/?$/.exec(pathname), rad = /\/object\/([a-z0-9]+)(?::|%3a)(\d+)(?:\/|$)/i.exec(pathname);
    if (host === "hrcak.srce.hr" && hrcak) return `https://hrcak.srce.hr/file/${hrcak[1]}`;
    if (rad && /^(?:(?:repozitorij|repository)\.[\w.-]+|zir\.nsk|dr\.nsk|dabar\.srce)\.hr$/.test(host)) return `https://${host}/object/${rad[1].toLowerCase()}:${rad[2]}/FILE0`;
  }
  return undefined;
}

export interface OpcijePreuzetog {
  mapa: string; red: RedKataloga; spremnik: Spremnik;
  /** Obrisi PDF nakon spremanja. Datoteka koja se ne moze procitati uvijek ostaje. */
  brisi?: boolean;
  /** Windowsova oznaka podrijetla; prazno kad je nema. */
  oznaka?: (put: string) => Promise<string>;
  sada?: () => number;
}
export interface IshodPreuzetog { spremljeno: number; obrisano: number; necitljivo: number }

/** Jedan prolaz kroz mapu. `videno` pamti datoteke koje se ne trebaju ponovno otvarati. */
export async function pokupiPreuzeto({ mapa, red, spremnik, brisi = false, oznaka = (p) => readFile(`${p}:Zone.Identifier`, "utf8").catch(() => ""), sada = Date.now }: OpcijePreuzetog, videno: Set<string>): Promise<IshodPreuzetog> {
  const n: IshodPreuzetog = { spremljeno: 0, obrisano: 0, necitljivo: 0 };
  for (const ime of await readdir(mapa).catch(() => [] as string[])) {
    if (!/\.pdf$/i.test(ime)) continue;
    const put = join(mapa, ime), s = await stat(put).catch(() => undefined);
    // Datoteka koju preglednik jos pise ceka iduci prolaz.
    if (!s?.isFile() || sada() - s.mtimeMs < MIRNO_MS) continue;
    const kljuc = `${ime}|${s.size}|${s.mtimeMs}`;
    if (videno.has(kljuc)) continue;
    const url = adresaPreuzetog(await oznaka(put));
    if (!url) { videno.add(kljuc); continue; }
    if (!red.imaTekst(url)) {
      // Preglednik pod imenom PDF-a zna spremiti i stranicu s provjerom ili prijavom; ona nije rad.
      const c = s.size > NAJVISE ? undefined : await readFile(put).then((b) => b.subarray(0, 1024).includes("%PDF-") ? procitajRad(b) : undefined).catch(() => undefined);
      if (!c?.ok) { videno.add(kljuc); n.necitljivo++; continue; }
      spremnik.zapamti(url, c.rad.tekst, ime.replace(/\.pdf$/i, ""));
      red.preuzeto(url);
      n.spremljeno++;
    }
    if (brisi) { if (await rm(put).then(() => true, () => false)) n.obrisano++; }
    else videno.add(kljuc);
  }
  return n;
}

interface StavkaPopisa { naslov?: unknown; licenca?: unknown; datoteka?: unknown; pdf?: unknown }
/** Radovi koje je preuzeo program Radovi.py: mapa "radovi" s popisom popis.json, najvise tri razine ispod zadane mape.
 *  PDF-ovi se ne brisu jer bi ih taj program preuzeo ponovno. */
export async function pokupiRadove({ mapa, red, spremnik }: Pick<OpcijePreuzetog, "mapa" | "red" | "spremnik">, videno: Set<string>, stani: () => boolean = () => false): Promise<IshodPreuzetog> {
  const n: IshodPreuzetog = { spremljeno: 0, obrisano: 0, necitljivo: 0 };
  const trazi = async (m: string, dubina: number): Promise<string[]> => {
    const mape = (await readdir(m, { withFileTypes: true }).catch(() => [])).filter((x) => x.isDirectory());
    return (await Promise.all(mape.map((x) => x.name === "radovi" ? [join(m, x.name)] : dubina > 1 ? trazi(join(m, x.name), dubina - 1) : []))).flat();
  };
  for (const radovi of await trazi(mapa, 3)) {
    const popis: unknown = await readFile(join(radovi, "popis.json"), "utf8").then(JSON.parse).catch(() => undefined);
    if (!Array.isArray(popis)) continue;
    for (const s of popis as StavkaPopisa[]) {
      if (stani()) return n;
      // Popis je tudja datoteka: ime ne smije voditi izvan mape, a adresa mora biti Hrcak ili repozitorij.
      if (typeof s?.datoteka !== "string" || !/^[a-f0-9]{64}\.pdf$/.test(s.datoteka) || typeof s.pdf !== "string") continue;
      const url = adresaPreuzetog(`HostUrl=${s.pdf}`), put = join(radovi, s.datoteka);
      if (!url || videno.has(put)) continue;
      videno.add(put);
      if (red.imaTekst(url)) continue;
      const c = await readFile(put).then((b) => b.subarray(0, 1024).includes("%PDF-") ? procitajRad(b) : undefined).catch(() => undefined);
      if (!c?.ok) { n.necitljivo++; continue; }
      spremnik.zapamti(url, c.rad.tekst, typeof s.naslov === "string" ? s.naslov.slice(0, 200) : undefined, typeof s.licenca === "string" ? s.licenca : undefined);
      red.preuzeto(url);
      n.spremljeno++;
    }
  }
  return n;
}
