/**
 * Postavke izvjestaja: sto ulazi u postotak, koliko dugo podudaranje mora biti i koji se izvori gledaju.
 * Racuna se u pregledniku iz vec gotove usporedbe, pa promjena ne trazi novu provjeru. Zadani postotak
 * ostaje zapisan uz promijenjeni, pa se uvijek vidi oboje. Isto dobivaju student i nastavnik.
 */
export const ZADANO = Object.freeze({ kategorije: ["uncited", "cited-without-quotes", "own-earlier"], dijelovi: [], najmanje: 8, najmanjiIzvor: 0, bezVrsta: [] });
/** Dijelovi rada koji zadano ne ulaze, a mogu se ukljuciti. */
export const DIJELOVI = ["literatura", "biljeska", "adresa", "propis", "ustaljeno", "predlozak"];
export const PREDLOSCI = {
  zadano: ZADANO,
  dulji: { ...ZADANO, najmanje: 15, najmanjiIzvor: 1 },
  sve: { ...ZADANO, kategorije: [...ZADANO.kategorije, "correctly-cited"], dijelovi: DIJELOVI },
};
/** Podudaranje u popisu literature nema svoju kategoriju navoda. */
export const U_POPISU = "u-popisu";
const ZNAK = { u: "uncited", b: "cited-without-quotes", r: "own-earlier", c: "correctly-cited" };
const isti = (a, b) => a.length === b.length && a.every((v) => b.includes(v));
export const jednakePostavke = (a, b) => a.najmanje === b.najmanje && a.najmanjiIzvor === b.najmanjiIzvor && isti(a.kategorije, b.kategorije) && isti(a.dijelovi, b.dijelovi) && isti(a.bezVrsta, b.bezVrsta);
export const prebaci = (popis, v) => (popis.includes(v) ? popis.filter((y) => y !== v) : [...popis, v]);

/** Prvi clan koji nije manji od trazenog. */
function odKoje(niz, v) {
  let a = 0, b = niz.length;
  while (a < b) { const s = (a + b) >> 1; if (niz[s] < v) a = s + 1; else b = s; }
  return a;
}
const udioRijeci = (dio, cijelo) => Math.round((dio * 1000) / cijelo) / 10;
/** Kratko podudaranje unutar duljeg neprekinutog iz drugog izvora; isto pravilo kao u provjeri. */
const pokrivenDuljim = (p, svi) => p.rijeci <= 12 && svi.some((q) => q.izvorId !== p.izvorId && q.kategorija === p.kategorija && q.jednako.length === 1
  && q.pocetak <= p.pocetak && q.kraj >= p.kraj && q.rijeci >= p.rijeci + 3);

/** Zbroj i nalazi koji uz te postavke vrijede. */
export function izracunaj({ zaPostavke: z }, s) {
  const pocetci = [];
  for (const d of z.razmaci) pocetci.push((pocetci.at(-1) ?? 0) + d);
  const ulazi = new Uint8Array(pocetci.length).fill(1), izuzetih = {};
  for (const m of z.mjesta) {
    if (s.dijelovi.includes(m.vrsta)) continue;
    for (let i = odKoje(pocetci, m.pocetak); i < pocetci.length && pocetci[i] < m.kraj; i++) if (ulazi[i]) { ulazi[i] = 0; izuzetih[m.vrsta] = (izuzetih[m.vrsta] ?? 0) + 1; }
  }
  const brojene = ulazi.reduce((a, b) => a + b, 0), broji = (k) => k === U_POPISU || s.kategorije.includes(k);
  const vrsta = new Map(z.izvori.map((i) => [i.id, i.vrstaIzvora]));
  const svi = z.podudaranja.filter((p) => !s.bezVrsta.includes(vrsta.get(p.izvorId))).map((p) => {
    const r = [];
    for (const [a, b] of p.jednako) for (let i = odKoje(pocetci, a); i < pocetci.length && pocetci[i] < b; i++) if (ulazi[i]) r.push(i);
    return { p, r };
  });
  // Navodnici dijele odlomak na dijelove; duljina se gleda na cijelom.
  const cijeli = new Map();
  for (const { p, r } of svi) cijeli.set(p.odlomak, (cijeli.get(p.odlomak) ?? 0) + r.length);
  let ostaju = svi.filter(({ p }) => cijeli.get(p.odlomak) >= s.najmanje);
  if (s.najmanjiIzvor > 0) {
    const uIzvoru = new Map();
    for (const { p, r } of ostaju) { const t = uIzvoru.get(p.izvorId) ?? new Set(); uIzvoru.set(p.izvorId, t); for (const i of r) t.add(i); }
    ostaju = ostaju.filter(({ p }) => (100 * uIzvoru.get(p.izvorId).size) / brojene >= s.najmanjiIzvor);
  }
  const poKategoriji = { "uncited": 0, "cited-without-quotes": 0, "own-earlier": 0, "correctly-cited": 0 }, pokrivene = new Set(ostaju.flatMap(({ r }) => r));
  let podudarne = 0;
  for (const i of pokrivene) {
    const k = ZNAK[z.vrste[i]];
    if (k) poKategoriji[k]++;
    if (!k || broji(k)) podudarne++;
  }
  return { postotak: brojene > 0 ? udioRijeci(podudarne, brojene) : null, podudarne, brojene, poKategoriji, izuzetih, ostaju, broji };
}

/** Isti odgovor API-ja s primijenjenim postavkama; zadane ga vracaju netaknutog. */
export function primijeniPostavke(x, s) {
  if (!x.zaPostavke || jednakePostavke(s, ZADANO)) return x;
  const z = x.zaPostavke, n = izracunaj(x, s), svi = n.ostaju.map(({ p, r }) => ({ ...p, rijeci: r.length })), podudaranja = svi.filter((p) => !pokrivenDuljim(p, svi));
  const uIzvoru = new Map();
  for (const { p, r } of n.ostaju) { const t = uIzvoru.get(p.izvorId) ?? new Set(); uIzvoru.set(p.izvorId, t); if (n.broji(p.kategorija)) for (const i of r) t.add(i); }
  const { literatura = 0, biljeska = 0, predlozak = 0, ...izdvojeno } = n.izuzetih, prikazani = new Set(podudaranja.map((p) => p.izvorId));
  return {
    ...x,
    izvori: [...z.izvori.filter((i) => prikazani.has(i.id)).map((i) => ({ ...i, rijeci: uIzvoru.get(i.id).size })).sort((a, b) => b.rijeci - a.rijeci), ...x.izvori.filter((i) => i.id.startsWith("z"))],
    izvjestaj: {
      ...x.izvjestaj, podudaranja, pokrivenih: svi.length - podudaranja.length, postotak: n.postotak, podudarneRijeci: n.podudarne, brojeneRijeci: n.brojene, poKategoriji: n.poKategoriji,
      ...(n.postotak === null && { razlog: "premalo-teksta" }), postavke: { ...x.izvjestaj.postavke, najmanjeRijeci: s.najmanje },
      izuzeto: { literatura, biljeske: biljeska, predlozak, izdvojeno, mjesta: z.mjesta.filter((m) => !s.dijelovi.includes(m.vrsta)) },
    },
  };
}
