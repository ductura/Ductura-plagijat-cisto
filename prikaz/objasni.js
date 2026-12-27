// Objasnjenje nalaza iz podataka koje izvjestaj vec ima: zasto je mjesto oznaceno, koje su rijeci zamijenjene i sto
// prvo pogledati. Nista se ne procjenjuje; svaka recenica moze se provjeriti usporedbom dvaju odlomaka.

const RIJEC = /[\p{L}\p{M}\p{N}]+/gu;
/** Rijeci odlomka, svaka s oznakom je li jednaka. */
function oznacene(tekst, jednako) {
  return [...tekst.matchAll(RIJEC)].map((m) => ({ rijec: m[0], jednaka: jednako.some(([a, b]) => a <= m.index && m.index < b) }));
}
/** Skupine promijenjenih rijeci: prije prve jednake, izmedju svake dvije i iza zadnje. */
function izmedju(r) {
  const s = [[]];
  for (const x of r) if (x.jednaka) s.push([]); else s.at(-1).push(x.rijec);
  return s;
}
/**
 * Promjene redom: `rad` je tekst u radu, `izvor` u izvoru; prazno je izostavljeno ili dodano.
 * `null` kad se jednake rijeci dvaju odlomaka ne mogu upariti, pa se o promjenama nista ne tvrdi.
 */
export function promjene(tekst, p) {
  if (!p.odlomakIzvora || !p.jednakoIzvora?.length) return null;
  const rad = izmedju(oznacene(tekst.slice(p.pocetak, p.kraj), p.jednako.map(([a, b]) => [a - p.pocetak, b - p.pocetak])));
  const izvor = izmedju(oznacene(p.odlomakIzvora, p.jednakoIzvora));
  if (rad.length !== izvor.length) return null;
  return rad.map((r, i) => {
    // Usporedba preskace jednoslovne rijeci, pa "i" uz promijenjenu rijec nije promjena.
    const a = [...r], b = [...izvor[i]], isto = (x, y) => x !== undefined && x.toLowerCase() === y?.toLowerCase();
    while (isto(a[0], b[0])) { a.shift(); b.shift(); }
    while (isto(a.at(-1), b.at(-1))) { a.pop(); b.pop(); }
    return { rad: a.join(" "), izvor: b.join(" "), rijeci: Math.max(a.length, b.length) };
  }).filter((x) => x.rijeci > 0);
}
const NAVOD = {
  "uncited": "Uz odlomak u radu nije pronađen navod izvora.",
  "cited-without-quotes": "Navod izvora postoji, a tekst nije u navodnicima.",
  "own-earlier": "Isti odlomak postoji u ranijem radu iste osobe.",
  "correctly-cited": "Tekst je u navodnicima i ima navod, pa ne ulazi u postotak.",
};
/** Zasto je ovo mjesto oznaceno. */
export function zasto(tekst, p, citatBroji = false) {
  const r = oznacene(tekst.slice(p.pocetak, p.kraj), p.jednako.map(([a, b]) => [a - p.pocetak, b - p.pocetak]));
  const iste = r.filter((x) => x.jednaka).length, uparene = promjene(tekst, p), red = uparene ? " i istim redom" : "";
  const ukupno = uparene ? iste + uparene.reduce((z, y) => z + (y.rad ? y.rad.split(" ").length : 0), 0) : r.length;
  const prvo = iste === ukupno ? `Sve riječi u odlomku (${ukupno}) jednake su kao u izvoru${red}.` : `Od ${ukupno} riječi u odlomku, ${iste} ih je jednako kao u izvoru${red}.`;
  const z = uparene?.filter((x) => x.rad && x.izvor).length ?? 0;
  return [prvo, z > 0 && `Mjesta sa zamijenjenim riječima: ${z}.`, p.srodniJezik && "Izvor je na srpskom ili bosanskom, pa su oblici poput „vreme” i „vrijeme” uspoređeni kao ista riječ.", p.kategorija === "correctly-cited" && citatBroji ? "Tekst je u navodnicima i ima navod. Uz ove postavke ulazi u postotak." : NAVOD[p.kategorija]].filter(Boolean).join(" ");
}
const VAZNOST = { "uncited": 1, "cited-without-quotes": 0.5, "own-earlier": 0.5 };
/** Mjesta za pocetak pregleda: najdulja podudaranja, s prednoscu onih bez navoda. Isti dio rada iz dva izvora ulazi jednom. */
export function najvaznije(nalazi, najvise = 5) {
  const t = (n) => nalazi[n].rijeci * (VAZNOST[nalazi[n].kategorija] ?? 0), izbor = [];
  for (const n of nalazi.map((_, i) => i).filter((i) => t(i) > 0).sort((a, b) => t(b) - t(a) || nalazi[a].pocetak - nalazi[b].pocetak)) {
    if (izbor.length === najvise) break;
    if (!izbor.some((m) => nalazi[m].pocetak < nalazi[n].kraj && nalazi[n].pocetak < nalazi[m].kraj)) izbor.push(n);
  }
  return izbor;
}
/** Zapis izvora koji se moze prenijeti u rad; oblik propisuje fakultet, pa sadrzi samo poznate podatke. */
export function zapisIzvora(i, danas) {
  if (i.vrsta === "predani-rad") return null;
  const adresa = /^https?:\/\//.test(i.poveznica ?? "") ? i.poveznica : "", host = adresa ? new URL(adresa).host : "";
  const autor = i.autori && i.autori !== host ? i.autori : "", naslov = i.naslov && !adresa.endsWith(i.naslov) ? i.naslov : "";
  if (!autor && !naslov && !adresa) return null;
  return [autor && `${autor}${i.godina ? ` (${i.godina})` : ""}`, naslov, !autor && i.godina, adresa && `${adresa} (pristupljeno ${danas})`].filter(Boolean).join(". ").replace(/([.?!])\. /g, "$1 ");
}
