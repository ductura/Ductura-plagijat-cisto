// Lokalna trijaža kandidata FinePDFs iz jezične skupine hrv_Latn.
// Ne potvrđuje cjelovitost, autorstvo, jezik ni pravo na indeksiranje.
// Ulazne stranice razdvaja U+000C. Završni razdjelnik je dopušten.
export interface HfKandidat {
  tekst: string;
  jezik?: string;
  ocekivanoStranica?: number;
  /** Broj Unicode kodnih točaka izvornog teksta prije normalizacije. */
  ocekivanoZnakova?: number;
  skracen?: boolean;
}

export type HfRazlog = "oznaka-jezika" | "skracen" | "premalo-teksta" |
  "nepotvrdjene-stranice" | "broj-stranica" | "manjkave-stranice" |
  "ostecen-tekst" | "drugi-jezik" | "nejasan-jezik" | "mjesovito-tijelo" |
  "nepoznato-skracenje" | "pomak-stranica" | "jezici-stranica" | "nesigurna-oznaka";

const skup = (s:string) => new Set(s.split(" "));
const hr = skup("i je su se sa u od do na za te kao što da koji koje koja čiji ili iz prema pri jer kroz između tako kako nije može također ali zbog radu rada istraživanja tijekom ako više tako će bi ovu ovom ovoga kako pod bez po kod s tu ih samo nakon gdje uz dok o ne još nego od kojih toga");
const strani = skup("the and of to from for this that with are was were which is these have been their into between has results research der die das und im ein eine ist nicht den des mit von auf für sich werden dem les des une et dans pour est du cette sur avec sont que della gli il per dei delle alla un sono sul con los las una del por para en como que con tudi ki so ter pri katerih teh kot raziskave njih ali med vendar");
// Bliski standardi dijele većinu funkcijskih riječi. Jači skup ekavskih
// signala ostavljamo za pregled, bez zaključka o konkretnoj varijanti.
const bliski = skup("vreme reči gde deo deca dece primer mera delova posle sledeći sledeće uticaj opšti uslovi mesto sistem tokom čovek sledeća izveštaj rešenje");
const rijeci = (s:string) => s.match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
function procijeni(t:string[]) {
  const h = new Set<string>(), f = new Set<string>(), b = new Set<string>();
  let hrvatskih = 0, ostalih = 0, cirilica = 0;
  for (const x of t) {
    if (hr.has(x)) { hrvatskih++; h.add(x); }
    if (strani.has(x)) { ostalih++; f.add(x); }
    if (bliski.has(x)) b.add(x);
    if (/\p{Script=Cyrillic}/u.test(x)) cirilica++;
  }
  if (cirilica > t.length/2 || (f.size >= 4 && ostalih >= 0.07*t.length && ostalih > hrvatskih*1.5))
    return "drugi" as const;
  if (h.size >= 4 && hrvatskih >= 0.065*t.length && hrvatskih > ostalih*1.5 && b.size < 4)
    return "vjerojatno-hr" as const;
  return "nejasan" as const;
}

function jezik(t:string[]) {
  if (t.length < 80) return "nejasan" as const;
  // Jednaki dijelovi sprečavaju da sažetak prevagne nad tijelom.
  const n = Math.min(7,Math.max(1,Math.floor(t.length/100)));
  let hr = 0, drugi = 0;
  for (let i=0; i<n; i++) {
    const j = procijeni(t.slice(Math.floor(i*t.length/n),Math.floor((i+1)*t.length/n)));
    if (j === "drugi") drugi++;
    if (j === "vjerojatno-hr") hr++;
  }
  if (drugi > n/2) return "drugi" as const;
  if (hr && drugi) return "mjesovito" as const;
  if (hr > n/2) return "vjerojatno-hr" as const;
  return "nejasan" as const;
}

function ostecen(s:string) {
  const gresaka = s.match(/[\u0000\uFFFD]/g)?.length ?? 0;
  return gresaka >= 3 && gresaka >= s.length*0.005;
}

export function analizirajHf(k:HfKandidat) {
  if (typeof k.tekst !== "string" || (k.skracen !== undefined && typeof k.skracen !== "boolean"))
    throw Error("Neispravan kandidat");
  for (const n of [k.ocekivanoStranica,k.ocekivanoZnakova])
    if (n !== undefined && (!Number.isSafeInteger(n) || n < 1)) throw Error("Neispravna očekivana veličina");
  const razlozi:HfRazlog[] = [];
  if (k.jezik !== undefined && k.jezik !== "hrv_Latn") razlozi.push("oznaka-jezika");
  let kraci = false;
  if (k.ocekivanoZnakova !== undefined) {
    let n=0;
    for (const _ of k.tekst) n++;
    kraci = n < k.ocekivanoZnakova;
  }
  const s = k.tekst.normalize("NFC").toLowerCase();
  if (kraci || k.skracen || /(?:\[(?:truncated|skraćeno|\.\.\.|…)\]|<truncated>|\p{L}-)\s*$/u.test(s))
    razlozi.push("skracen");
  if (ostecen(s)) razlozi.push("ostecen-tekst");
  const dijelovi = s.split("\f");
  const granice = dijelovi.length > 1 || k.ocekivanoStranica === 1;
  if (dijelovi.length > 1 && !dijelovi.at(-1)!.trim()) dijelovi.pop();
  const stranica = granice ? dijelovi.length : null;
  if (k.ocekivanoStranica !== undefined) {
    if (stranica === null) razlozi.push("nepotvrdjene-stranice");
    else if (stranica !== k.ocekivanoStranica) razlozi.push("broj-stranica");
  }
  const manjkaveStranice:number[] = [];
  if (granice) dijelovi.forEach((s,i) => {
    if (rijeci(s).length < 20 || ostecen(s)) manjkaveStranice.push(i+1);
  });
  if (manjkaveStranice.length) razlozi.push("manjkave-stranice");

  const tekst = s.replaceAll("\f","\n");
  const rijeciUkupno = rijeci(tekst).length;
  const uvod = /^(?:[ \t#*]*)(?:\d+[.)]?[ \t]+)?(?:uvod|introduction|einleitung|introduzione)[ \t:*]*\r?$/m.exec(tekst);
  const od = uvod ? uvod.index + uvod[0].length : 0;
  const bezUvoda = tekst.slice(od);
  const literatura = /^[ \t#*]*(?:\d+[.)]?[ \t]+)?(?:literatura|popis literature|references|bibliografija|bibliography)[ \t:*]*\r?$/m.exec(bezUvoda);
  let t = rijeci(bezUvoda.slice(0,literatura?.index));
  // Ako naslovi nedostaju, izostavi rubove mogućeg sažetka i literature.
  if (t.length >= 200) t = t.slice(uvod ? 0 : Math.floor(t.length*0.15), literatura ? undefined : Math.ceil(t.length*0.9));
  if (t.length < 150) razlozi.push("premalo-teksta");
  const jezikTijela = jezik(t);
  if (jezikTijela === "drugi") razlozi.push("drugi-jezik");
  if (jezikTijela === "nejasan") razlozi.push("nejasan-jezik");
  if (jezikTijela === "mjesovito") razlozi.push("mjesovito-tijelo");
  return { stanje:razlozi.length ? "pregled" as const : "bez-upozorenja" as const,
    razlozi, rijeci:rijeciUkupno, rijeciTijela:t.length, jezikTijela, stranica,
    manjkaveStranice, dopustenoIndeksiratiTekst:false as const };
}

/** Podskup lokalnog retka FinePDFs-Edu. Granice su kumulativni brojevi
 * Unicode kodnih točaka kao u hf11.py, a ne UTF-16 indeksi iz JavaScripta. */
export interface FinePdfsRedak {
  text: string;
  page_ends?: readonly number[] | null;
  full_doc_lid?: string | null;
  is_truncated?: boolean | null;
  full_doc_lid_score?: number | null;
  per_page_languages?: readonly string[] | null;
}

export function analizirajFinePdfs(r:FinePdfsRedak) {
  if (typeof r.text !== "string") throw Error("Neispravan tekst");
  const dodatno:HfRazlog[] = [];
  if (r.is_truncated !== true && r.is_truncated !== false) dodatno.push("nepoznato-skracenje");
  if ("full_doc_lid_score" in r && (typeof r.full_doc_lid_score !== "number" ||
    !(r.full_doc_lid_score >= 0.65 && r.full_doc_lid_score <= 1))) dodatno.push("nesigurna-oznaka");
  const ends = r.page_ends;
  let tekst = r.text;
  let ocekivanoStranica:number|undefined;
  if (!Array.isArray(ends) || !ends.length ||
    ends.some((x,i) => !Number.isSafeInteger(x) || x < (i ? ends[i-1] : 0))) {
    dodatno.push("nepotvrdjene-stranice");
  } else {
    ocekivanoStranica = ends.length;
    const jezici = r.per_page_languages;
    if ("per_page_languages" in r && (!Array.isArray(jezici) || jezici.length !== ends.length ||
      jezici.filter(x=>x === "hrv_Latn").length < 0.6*ends.length)) dodatno.push("jezici-stranica");
    const stranice:string[] = [];
    let od = 0, i = 0, n = 0, utf16 = 0;
    for (const znak of r.text) {
      while (i < ends.length-1 && ends[i] === n) {
        stranice.push(r.text.slice(od,utf16).replaceAll("\f"," "));
        od = utf16;
        i++;
      }
      utf16 += znak.length;
      n++;
    }
    const kraj = ends[ends.length-1];
    if (Math.abs(kraj-n) > Math.max(50,n*0.01)) dodatno.push("pomak-stranica");
    // Čuvaj preostali tekst i prazne stranice, čak i uz pomak nakon čišćenja.
    stranice.push(r.text.slice(od).replaceAll("\f"," "));
    while (stranice.length < ends.length) stranice.push("");
    tekst = stranice.join("\f")+"\f";
  }
  const nalaz = analizirajHf({tekst, ocekivanoStranica, jezik:r.full_doc_lid ?? "", skracen:r.is_truncated === true});
  if (dodatno.length) {
    nalaz.stanje = "pregled";
    nalaz.razlozi.push(...dodatno);
  }
  return nalaz;
}
