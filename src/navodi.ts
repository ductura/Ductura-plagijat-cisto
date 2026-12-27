// Navodnici, navodi izvora i popis literature, s mjestom u izvorniku.
// Rasponi su [pocetak, kraj) u UTF-16 jedinicama; tekst se ne mijenja.

export type Raspon = readonly [number, number];

// Zagrada s autorom ili godinom, uglata zagrada s brojem ili oznaka biljeske.
// (Horvat, 2020: 12), (usp. Horvat i Perić 2019), (2020.), (isto, str. 5), [3, 5-7], ¹²
const GODINA = String.raw`(?:1[5-9]|20)\d{2}[a-z]?\b`;
const NAVOD = new RegExp([
  String.raw`\((?=[^()]*\p{Lu})[^()]{1,160}?\b${GODINA}[^()]{0,80}\)`,
  String.raw`\(\s*${GODINA}\.?(?:\s*[:,][^()]{0,40})?\s*\)`,
  String.raw`\((?:isto|ibid|ibidem|op\. ?cit|nav\. ?dj|n\. ?dj)\b[^()]{0,40}\)`,
  String.raw`\[\d{1,4}(?:\s*[,–:-]\s*(?:str\. ?)?\d{1,4})*\]`,
  String.raw`(?<!(?:^|[^\p{L}])(?:[kcdm]?m|\p{L}))[\u00b9\u00b2\u00b3\u2070\u2074-\u2079]+`,
].join("|"), "iu");
// Zastavica i brise razliku velikog slova, pa se veliko slovo (autor) provjerava posebno.
const jePravi = (n: string): boolean =>
  !n.startsWith("(") || /^\(\s*(?:\d|isto|ibid|op|nav|n\.)/i.test(n) || /\p{Lu}/u.test(n);
const jeNavod = (t: string): boolean =>
  [...t.matchAll(new RegExp(NAVOD.source, "giu"))].some((m) => jePravi(m[0]));

const KRAJ_RECENICE = /[.!?…][”“"»«]?\s+(?=[\p{Lu}„“"»])/gu;
const DOSEG = 200;

/** Ima li tekst [od, do) navod izvora u istoj recenici, ispred ili iza. */
export function imaNavod(tekst: string, [od, do_]: Raspon): boolean {
  let iza = tekst.slice(do_, do_ + DOSEG);
  // "... kraj odlomka. (Horvat, 2020)": navod odmah iza tocke pripada odlomku.
  const odmah = /^[”“"»«’‘\s.,;]*/u.exec(iza)![0].length;
  const ostatak = iza.slice(odmah);
  if (/^[([\u00b9\u00b2\u00b3\u2070-\u2079]/u.test(ostatak)) {
    const n = NAVOD.exec(ostatak);
    if (n && n.index === 0 && jePravi(n[0])) return true;
  }
  const kraj = iza.search(new RegExp(KRAJ_RECENICE.source, "u"));
  if (kraj >= 0) iza = iza.slice(0, kraj);
  if (jeNavod(iza)) return true;
  // Jedan znak odlomka ide s ispred, da se kraj recenice tik prije njega prepozna.
  let ispred = tekst.slice(Math.max(0, od - DOSEG), od + 1);
  let zadnji = 0;
  for (const m of ispred.matchAll(KRAJ_RECENICE)) zadnji = m.index + m[0].length;
  ispred = ispred.slice(zadnji);
  const red = ispred.lastIndexOf("\n\n");
  return jeNavod(red >= 0 ? ispred.slice(red) : ispred);
}

const PAROVI: [string, string][] = [
  ["„", "”“\""], ["“", "”"], ["»", "«"], ["«", "»"], ["‚", "‘’"], ["‘", "’"], ["\"", "\""],
];

/** Tekst izmedju navodnika, bez samih navodnika. Navodnik vrijedi do kraja odlomka. */
export function navodnici(tekst: string): Raspon[] {
  const out: Raspon[] = [];
  // Dokle za taj navodnik sigurno nema para; bez toga bi niz nezatvorenih trazio svaki put ispocetka.
  const nema = new Map<string, number>();
  let i = 0;
  while (i < tekst.length) {
    const par = PAROVI.find(([o]) => o === tekst[i]);
    // Iza slova ili znamenke navodnik ne otvara citat: 5" je mjera, a riječ” kraj.
    if (!par || i < (nema.get(par[0]) ?? 0) || (par[0] !== "„" && i > 0 && /[\p{L}\p{Nd}]/u.test(tekst[i - 1]))) { i++; continue; }
    let j = i + 1;
    while (j < tekst.length && !par[1].includes(tekst[j]) && !(tekst[j] === "\n" && /^\n[ \t]*\r?\n/.test(tekst.slice(j, j + 40)))) j++;
    if (j < tekst.length && par[1].includes(tekst[j])) {
      if (j > i + 1) { out.push([i + 1, j]); i = j; }
    } else nema.set(par[0], j);
    i++;
  }
  return out;
}

/** Red dulji od ovoga nije prelomljen, nego je cijeli odlomak. */
const CIJELI_ODLOMAK = 120;
/** Uvuceni odlomci (ili oni s ">"): blok-citat ne trazi navodnike. */
export function uvuceniOdlomci(tekst: string): Raspon[] {
  const redci: { od: number; t: string; uvucen: boolean }[] = [];
  let od = 0;
  for (const t of tekst.split("\n")) {
    redci.push({ od, t, uvucen: t.trim() !== "" && /^(?: {4}| {0,3}\t|>)/.test(t) });
    od += t.length + 1;
  }
  // Uvlaka koju ima velik dio rada je oblik odlomka, a ne oznaka citata.
  const dugi = redci.filter((r) => r.t.length > CIJELI_ODLOMAK);
  const uobicajena = dugi.filter((r) => r.uvucen && !r.t.startsWith(">")).length * 5 > dugi.length;
  const out: Raspon[] = [];
  let ispred = false;
  for (let i = 0; i < redci.length; i++) {
    if (!redci[i].uvucen) { ispred ||= redci[i].t.trim() !== ""; continue; }
    const prvi = i;
    while (redci[i + 1]?.uvucen) i++;
    const blok = redci.slice(prvi, i + 1), znak = blok[0].t.startsWith(">");
    const cijeli = blok.filter((r) => r.t.length > CIJELI_ODLOMAK).length;
    const kraj = redci[i].od + redci[i].t.trimEnd().length;
    // Cijeli odlomci u nizu imaju samo uvucen prvi redak. Jedan jedini mora imati izvor.
    if (znak || (ispred && cijeli === 0 && blok.length > 1)
      || (ispred && blok.length === 1 && !(cijeli && uobicajena) && jeNavod(tekst.slice(Math.max(redci[prvi].od, kraj - DOSEG), kraj)))) out.push([redci[prvi].od, kraj]);
    ispred = true;
  }
  return out;
}

const NASLOV_LITERATURE = /^(?:[-*•#]+\s*)*(?:\d+(?:\.\d+)*\.?\s*)?(?:(?:internet(?:ski|sk[ei])?|mre[zž]n[ie]|elektroni[cč]k[ie]) (?:izvori|stranice)|izvori s (?:interneta|mre[zž]e)|popis (?:literature|izvora)|(?:popis )?kori[sš]ten[aei] literatur[ae]|literatura(?: i izvori)?|bibliografija|izvori(?: i literatura)?|reference|references|bibliography)\s*:?\**$/i;
const NASLOV_IZA = /^(?:\d+(?:\.\d+)*\.?\s*)?(?:prilo(?:g|zi)\b.{0,60}|dodat(?:ak|ci)\b.{0,60}|[zž]ivotopis|sa[zž]etak|summary|abstract|zaklju[cč]ak|uvod|popis (?:slika|tablica|priloga|grafikona).{0,30}|izjava\b.{0,60})\s*:?$/i;
const LINK = /https?:\/\/|\bwww\.|\bdoi\b|\bNN\b|Narodne novine/iu;
const GOD = String.raw`(?:1[5-9]|20)\d{2}[a-z]?`;
const BROJ_STAVKE = String.raw`^(?:\[?\d{1,3}[\].)]\s*|[-•*–]\s*)?`, PREZIME = String.raw`\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+)?`;
// Prezime i inicijal: "Horvat, A.". Tako ne pocinje nijedna recenica.
const INICIJAL = new RegExp(String.raw`${BROJ_STAVKE}${PREZIME},\s*\p{Lu}\.`, "u");
// Ostali oblici autora: "Horvat, Ana", "Horvat A,", "A. Horvat". Tako moze poceti i recenica: "Zagreb, Split i ...".
const AUTOR = new RegExp(String.raw`${BROJ_STAVKE}(?:${PREZIME},\s*\p{Lu}|\p{Lu}[\p{L}'’-]+ \p{Lu}{1,3}[,.]|\p{Lu}\.\s*(?:\p{Lu}\.\s*)*\p{Lu}\p{Ll})`, "u");
// Bez autora godina mora stajati kao u popisu: na kraju samo iza zareza ili u zagradi.
const GODINA_STAVKE = new RegExp(String.raw`\(${GOD}\.?\)(?!\s*\p{Ll})|\.\s+${GOD}\.\s+\p{Lu}|\b${GOD}\s*;|,\s*${GOD}\.?\s*$`, "u");
// Rijeci koje nosi gotovo svaka recenica, a podatak o izvoru rijetko.
const VEZNE = /(?<!\p{L})(?:je|su|se|bi|će|nije|nisu|smo|sam|jer|ali|kako|da|koj(?:i|a|e|eg|em|im|ima|ih|oj|u)|što|dok|is|are|was|were|has|have|that|which)(?!\p{L})/iu;
const uRecenice = (t: string): string[] => t.split(/[.!?]\s+(?=\p{Lu})/u);
/** Obicna recenica, a ne podatak o izvoru; poveznica u njoj to ne mijenja. */
const imaProzu = (t: string): boolean => uRecenice(t).some((r) => brojRijeci(r.replace(/\S*(?:\/|www\.)\S*/g, "")) >= 8 && VEZNE.test(r));
const NAJDULJA_STAVKA = 700;
const brojRijeci = (t: string) => t.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;

/** Izgleda li odlomak kao jedan podatak o izvoru, a ne kao tekst u kojem se spominje godina. */
export function jeStavka(t: string): boolean {
  if (t.length > NAJDULJA_STAVKA) return false;
  const godina = new RegExp(String.raw`\b${GOD}\b`).test(t), inicijal = INICIJAL.test(t);
  if (!inicijal && imaProzu(t)) return false;
  const autor = (inicijal || AUTOR.test(t)) && godina;
  if (!autor && !LINK.test(t) && !GODINA_STAVKE.test(t)) return false;
  return dugihRecenica(t) < (autor ? 3 : 2);
}
const dugihRecenica = (t: string): number => uRecenice(t).filter((r) => !LINK.test(r) && brojRijeci(r) >= 10).length;
const IZVOR_U_BILJESCI = /\b(?:1[5-9]|20)\d{2}\b|https?:\/\/|\bdoi\b|\bNN\b|\bibid|\bisto\b|\bop\. ?cit|\bnav\. ?dj/i;
/** Biljeska koja sadrzi samo podatke o izvoru, bez vlastitog teksta. */
export const jeBiljeskaSIzvorom = (t: string): boolean =>
  t.length <= NAJDULJA_STAVKA && IZVOR_U_BILJESCI.test(t) && dugihRecenica(t) < 2 && (INICIJAL.test(t) || !imaProzu(t));

/**
 * Stavke popisa literature ispod svakog takvog naslova, do iduceg poznatog naslova
 * ili kraja. Izuzimaju se samo stavke: obican tekst u tom poglavlju ostaje u usporedbi.
 */
export const popisLiterature = (tekst: string): Raspon[] => popisiLiterature(tekst).flat();
/** Svaki popis zasebno ("Literatura", "Internetski izvori"); prvi raspon je naslov, ostali su stavke. Izmedju dva popisa zna biti pola rada. */
export function popisiLiterature(tekst: string): Raspon[][] {
  const out: Raspon[][] = [];
  let polozaj = 0, od = -1;
  const zatvori = (do_: number) => { const s = od >= 0 ? stavkePopisa(tekst.slice(0, do_), od) : []; if (s.length) out.push(s); od = -1; };
  for (const redak of tekst.split("\n")) {
    const r = redak.length > 200 ? "" : redak.trim();
    if (NASLOV_LITERATURE.test(r)) { zatvori(polozaj); od = polozaj; }
    else if (od >= 0 && NASLOV_IZA.test(r)) zatvori(polozaj);
    polozaj += redak.length + 1;
  }
  zatvori(tekst.length);
  return out;
}

function stavkePopisa(tekst: string, naslov: number): Raspon[] {
  const prvi = tekst.indexOf("\n", naslov) + 1;
  if (prvi === 0) return [];
  const tijelo = tekst.slice(prvi);
  const dijelovi = (granica: RegExp): Raspon[] => {
    const d: Raspon[] = [];
    let a = 0;
    for (const m of [...tijelo.matchAll(granica), { index: tijelo.length, 0: "" }]) {
      const x = tijelo.slice(a, m.index);
      if (x.trim()) d.push([prvi + a + x.length - x.trimStart().length, prvi + a + x.trimEnd().length]);
      a = m.index + m[0].length;
    }
    return d;
  };
  // Stavke su cesto redak do retka, a prazan red je samo na prijelomu stranice; takav se odlomak dijeli na retke.
  const redci = dijelovi(/\n/g), odlomci = dijelovi(/\n(?:[ \t\r]*\n)+/g).flatMap(([a, b]) => {
    const l = redci.filter(([x]) => x >= a && x < b);
    return l.filter(([x, y]) => jeStavka(tekst.slice(x, y))).length > 1 ? l : [[a, b] as Raspon];
  });
  // Stavka prelomljena u vise redaka ili odlomaka spaja se s pocetkom.
  const stavke: Raspon[] = [];
  for (const [a, b] of odlomci.length > 1 ? odlomci : redci) {
    const t = tekst.slice(a, b), z = stavke.at(-1);
    const prije = z ? tekst.slice(z[0], z[1]) : "";
    // Iza poveznice ili godine stavka je gotova, pa se recenica ispod nje ne pripaja.
    const nastavak = z && !/[.!?]$/.test(prije) && brojRijeci(t) <= 30 && !(imaProzu(t) && /(?:\/\S*|\d)$/.test(prije)) && (/^(?:\p{Ll}|https?:|www\.)/u.test(t) || !jeStavka(t));
    if (nastavak) stavke[stavke.length - 1] = [z[0], b]; else stavke.push([a, b]);
  }
  // Izlazi samo prepoznata stavka; svaki drugi redak ostaje u usporedbi.
  const out = stavke.filter(([a, b]) => jeStavka(tekst.slice(a, b)));
  return out.length > 0 ? [[naslov, prvi - 1], ...out] : [];
}
