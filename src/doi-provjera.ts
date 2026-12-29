// Bibliografsko podudaranje dvaju javnih registara. Ne potvrđuje registriranu
// verziju datoteke, dostupnost teksta, potpunost evidencije povlačenja ni prava.
type Zapis = Record<string, unknown>;
const jeZapis = (x: unknown): x is Zapis => typeof x === "object" && x !== null && !Array.isArray(x);
const zapis = (x: unknown): Zapis => jeZapis(x) ? x : {};
function doi(x: unknown) {
  if (typeof x !== "string") return null;
  const d = x.trim().toLowerCase().replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "");
  return /^10\.\d{4,9}\/[^\s?#\u0000-\u001f]+$/.test(d) ? d : null;
}
function naslov(x: unknown) {
  if (typeof x !== "string") return "";
  return x.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
}

/** OpenAlex Work i Crossref Work ili Crossrefov omotač s poljem message. */
export function provjeriDoi(ocekivaniDoi: string, openAlex: unknown, crossref: unknown) {
  const a = zapis(openAlex), omot = zapis(crossref);
  const c = Object.hasOwn(omot, "message") ? zapis(omot.message) : omot;
  const d = doi(ocekivaniDoi), t = naslov(a.title);
  const razlozi: string[] = [];
  const ids = zapis(a.ids), lokacija = zapis(a.primary_location);
  if (Object.hasOwn(omot, "message") && Object.hasOwn(omot, "status") && omot.status !== "ok")
    razlozi.push("status-crossref");
  if (!d || d !== doi(a.doi) || d !== doi(c.DOI) ||
      (Object.hasOwn(ids, "doi") && d !== doi(ids.doi))) razlozi.push("doi");
  // Crossref može navesti hrvatski naslov i njegov prijevod.
  if (!t || !Array.isArray(c.title) || !c.title.some(x => naslov(x) === t)) razlozi.push("naslov");
  const dijelovi = zapis(c.published)["date-parts"];
  const godina = Array.isArray(dijelovi) && dijelovi.length === 1 && Array.isArray(dijelovi[0])
    ? dijelovi[0][0] : null;
  if (!Number.isInteger(godina) || godina < 1000 || godina > 9999 || godina !== a.publication_year)
    razlozi.push("godina");
  const veze = c.relation ?? {};
  if (a.type !== "article" || c.type !== "journal-article" ||
      lokacija.version !== "publishedVersion" ||
      (Object.hasOwn(lokacija, "is_published") && lokacija.is_published !== true) ||
      !jeZapis(veze) || Object.keys(veze).some(k => /version|preprint|correction|update|retract|expression-of-concern/i.test(k)))
    razlozi.push("verzija");
  if (a.is_retracted !== false || (Object.hasOwn(c, "is_retracted") && c.is_retracted !== false) ||
      ["update-to", "updated-by"].some(k => c[k] != null && (!Array.isArray(c[k]) || c[k].length > 0)))
    razlozi.push("povlacenje-ili-izmjena");
  return {
    stanje: razlozi.length ? "za-pregled" as const : "podudarni-metapodaci" as const,
    razlozi, dopustenoIndeksiratiTekst: false as const, potvrdenCijeliRad: false as const,
  };
}
