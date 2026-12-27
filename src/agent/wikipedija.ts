// Hrvatska Wikipedija iz sluzbene kopije (dumps.wikimedia.org), bez obilaska stranica.
// Kopija za pretragu vec ima cisti tekst clanka: u jednom retku stoji oznaka zapisa, a u iducem clanak.
import type { Pamcenje } from "./pamcenje.ts";

export interface Clanak { url: string; naslov: string; tekst: string }
/** Kraci clanci su klice, popisi godina i razdvojbe, pa ne sluze kao izvor. */
const NAJMANJE_RIJECI = 30, SKUPINA = 5_000;

export function clanak(redak: string, jezik = "hr"): Clanak | undefined {
  if (!redak.includes('"text"')) return undefined;
  const z = JSON.parse(redak) as { title?: string; text?: string; namespace?: number | string };
  if (!z.title || !z.text || Number(z.namespace) !== 0) return undefined;
  const tekst = z.text.replace(/\s+/g, " ").trim();
  if (tekst.split(" ").length < NAJMANJE_RIJECI) return undefined;
  // Isti zapis adrese kakav daje preglednik, da se clanak iz kopije i iz pretrage prepozna kao isti.
  return { url: new URL(`https://${jezik}.wikipedia.org/wiki/${encodeURIComponent(z.title.replaceAll(" ", "_")).replace(/%(?:2F|3A|2C|3B|40|24)/g, decodeURIComponent)}`).href, naslov: `${z.title} (Wikipedija, CC BY-SA)`, tekst };
}

/** Upisuje po 5000 clanaka u jednoj transakciji. Ponovni uvoz iste kopije nista ne mijenja. */
export async function uveziWikipediju(redci: AsyncIterable<string>, pamcenje: Pamcenje, javi: (upisano: number) => void = () => {}): Promise<number> {
  let skupina: Clanak[] = [], n = 0;
  const upisi = () => { pamcenje.skupa(() => { for (const c of skupina) pamcenje.zapamti(c.url, c.tekst, c.naslov); }); n += skupina.length; skupina = []; javi(n); };
  for await (const r of redci) { const c = clanak(r); if (c && skupina.push(c) === SKUPINA) upisi(); }
  if (skupina.length) upisi();
  return n;
}
