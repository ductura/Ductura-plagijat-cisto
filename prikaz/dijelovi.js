/**
 * Tekst rada podijeljen na dijelove za prikaz. Odlomci iz vise izvora mogu se
 * preklapati; dio tada pripada prvom ukljucenom, a ostali su dostupni iz popisa izvora.
 * Svaki znak rada pojavljuje se tocno jednom.
 */
export function dijeloviTeksta(tekst, podudaranja, bez = new Set()) {
  const rubovi = new Set([0, tekst.length]);
  for (const p of podudaranja) for (const [a, b] of [[p.pocetak, p.kraj], ...p.jednako]) rubovi.add(a).add(b);
  const r = [...rubovi].filter((x) => x >= 0 && x <= tekst.length).sort((a, b) => a - b);
  const dijelovi = [];
  for (let i = 0; i + 1 < r.length; i++) {
    const [a, b] = [r[i], r[i + 1]];
    const n = podudaranja.findIndex((p) => !bez.has(p.kategorija) && p.pocetak <= a && b <= p.kraj);
    const komad = { tekst: tekst.slice(a, b), jednako: n >= 0 && podudaranja[n].jednako.some(([x, y]) => x <= a && b <= y) };
    const zadnji = dijelovi.at(-1);
    if (zadnji?.podudaranje === n) zadnji.komadi.push(komad);
    else dijelovi.push({ podudaranje: n, pocetak: a, komadi: [komad] });
  }
  return dijelovi;
}

/** Prvi prikazani nalaz koji dira zadani dio teksta. */
export const nalazNa = (nalazi, od, kraj, bez = new Set()) => nalazi.findIndex((p) => !bez.has(p.kategorija) && p.pocetak < kraj && od < p.kraj);

/** Nalazi redom kojim stoje u radu, bez iskljucenih kategorija. */
export const redoslijed = (nalazi, bez = new Set()) => nalazi.map((_, n) => n).filter((n) => !bez.has(nalazi[n].kategorija))
  .sort((a, b) => nalazi[a].pocetak - nalazi[b].pocetak || nalazi[a].kraj - nalazi[b].kraj || a - b);

/** Odlomak rada za usporedbu, s oznacenim jednakim rijecima. */
export function komadiOdlomka(tekst, p) {
  const o = (x) => x - p.pocetak;
  return dijeloviTeksta(tekst.slice(p.pocetak, p.kraj), [{ pocetak: 0, kraj: o(p.kraj), jednako: p.jednako.map(([a, b]) => [o(a), o(b)]) }]).flatMap((d) => d.komadi);
}
