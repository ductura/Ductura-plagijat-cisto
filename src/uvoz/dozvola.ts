// Dozvola izvora iz njegovih metapodataka. Dovoljna je samo izricita poveznica
// na licencu koja dopusta i komercijalnu uporabu i preradu. Sve drugo se ne
// koristi: nejasno nije dopusteno.
export type RazlogBezDozvole = "nejasna-licenca" | "ogranicena-licenca" | "zatvoren-pristup";
export type Dozvola = { ok: true; licenca: string } | { ok: false; razlog: RazlogBezDozvole };

const LICENCA = /creativecommons\.org\/(licenses|publicdomain)\/([a-z-]+)(?:\/(\d\.\d))?/gi;
const NAZIV: Record<string, string> = { by: "CC BY", "by-sa": "CC BY-SA", zero: "CC0", mark: "Javno dobro" };

/** Vrijedi jednako za clanke i za objavljene ocjenske radove (odluka vlasnika, 24. 12. 2026.). */
export function dozvolaIzvora(prava: readonly string[]): Dozvola {
  // "for any non-commercial and commercial purpose" nije ogranicenje.
  const t = prava.join("\n").replace(/non-?commercial,? (?:and|or) commercial|(?<!-)\bcommercial,? (?:and|or) non-?commercial/gi, "");
  if (/(?:closed|embargoed|restricted)Access/i.test(t)) return { ok: false, razlog: "zatvoren-pristup" };
  const nadene = [...t.matchAll(LICENCA)].map((m) => ({ vrsta: m[2].toLowerCase(), verzija: m[3] }));
  if (/rightsstatements\.org|non-?commercial|no-?deriv|nekomercijal|bez prerada|all rights reserved|sva prava pridržana/i.test(t)
    || nadene.some((n) => !(n.vrsta in NAZIV))) return { ok: false, razlog: "ogranicena-licenca" };
  if (new Set(nadene.map((n) => n.vrsta)).size !== 1) return { ok: false, razlog: "nejasna-licenca" };
  const { vrsta, verzija } = nadene[0];
  return { ok: true, licenca: [NAZIV[vrsta], vrsta === "mark" ? "" : verzija].filter(Boolean).join(" ") };
}
