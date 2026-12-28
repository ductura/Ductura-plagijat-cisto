// Jednosmjerni ulaz javne snimke Veritas/export_metadata.py (data/inventory.jsonl).
// URL je identitet zapisa u izvoru, a ne identitet znanstvenog rada.
// Naslov je običan tekst. Adapter ne dohvaća radove i ne dodjeljuje prava.
export interface VeritasMetapodaci {
  izvor: "Hrčak" | "OpenAlex";
  url: string;
  naslov: string | null;
  datum: string;
  doi: string | null;
  dopustenoIndeksiratiTekst: false;
}

function valjanDatum(d: unknown): d is string {
  if (typeof d !== "string" || d.startsWith("0000")) return false;
  if (/^\d{4}$/.test(d)) return true; // Nepoznat dan ne pretvaramo u prvi siječnja.
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d))
    && new Date(d).toISOString().slice(0, 10) === d;
}

function zapis(x: unknown): VeritasMetapodaci | null {
  if (!x || typeof x !== "object" || Array.isArray(x)) return null;
  const { source, url, title, date, doi } = x as Record<string, unknown>;
  if (source !== "Hrčak" && source !== "OpenAlex") return null;
  const hrcak = source === "Hrčak";
  const polja = hrcak ? ["source", "url", "title", "date"] : ["source", "url", "title", "date", "doi"];
  if (Object.keys(x).length !== polja.length || !polja.every(k => Object.hasOwn(x, k))) return null;
  const adresa = hrcak ? /^https:\/\/hrcak\.srce\.hr\/\d+$/ : /^https:\/\/openalex\.org\/W\d+$/;
  if (typeof url !== "string" || !adresa.test(url) || !valjanDatum(date)) return null;
  if (title !== null && (typeof title !== "string" || !title.trim() || title.length > 4096)) return null;
  if (doi != null && (typeof doi !== "string" || !/^https:\/\/doi\.org\/10\.\d{4,9}\/\S+$/i.test(doi))) return null;
  return { izvor: source, url, naslov: title, datum: date, doi: doi ?? null, dopustenoIndeksiratiTekst: false };
}

/** Cijela snimka ili pogreška bez sadržaja retka. Različite URL-ove ne spajamo po DOI-ju. */
export function procitajVeritas(redci: Iterable<string>): VeritasMetapodaci[] {
  const snimka = new Map<string, VeritasMetapodaci>();
  let broj = 0;
  for (const redak of redci) {
    broj++;
    if (!redak.trim()) continue;
    let x: unknown;
    try { x = JSON.parse(redak); } catch { throw new Error(`Neispravan JSON u retku ${broj}`); }
    const m = zapis(x);
    if (!m) throw new Error(`Nepoznat format Veritasa u retku ${broj}`);
    const prije = snimka.get(m.url);
    if (prije && (prije.naslov !== m.naslov || prije.datum !== m.datum || prije.doi !== m.doi))
      throw new Error(`Proturječni metapodaci u retku ${broj}`);
    snimka.set(m.url, m);
  }
  return [...snimka.values()];
}
