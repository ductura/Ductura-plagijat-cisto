// Pokus za već izdvojene parove. Red za pregled ostaje potpun. Umjesto
// ručnog traženja promjene u dvije rečenice može se prikazati jedna razlika.
// Izvor i upit ostaju dostupni u cijelosti. Nema odluke o preuzimanju.
interface Isjecak {
  tekst: string;
  pocetak: number;
  kraj: number;
}
interface Rijec { od: number; do: number; oblik: string }

function rijeci(t: string): Rijec[] {
  return Array.from(t.matchAll(/[+−-]?\d+(?:[.,]\d+)?|\p{L}[\p{L}\p{M}]*|[^\s]/gu), m => ({
    od: m.index, do: m.index + m[0].length, oblik: m[0].normalize("NFC").toLowerCase(),
  }));
}

const parovi = new Map([
  ["pregled-vremena", [["prije","nakon"],["prije","poslije"],["before","after"]]],
  ["pregled-negacije", [["je","nije"],["su","nisu"],["sam","nisam"],["si","nisi"],["smo","nismo"],
    ["ste","niste"],["će","neće"],["može","ne može"],["was","was not"],["did","did not"]]],
  ["pregled-smjera", [["više","manje"],["češće","rjeđe"],["more","less"],["more","fewer"],
    ["higher","lower"],["rose","fell"],["increased","decreased"],["povećalo","smanjilo"],
    ["porasli","pali"],["porasla","pala"],["porastao","pao"],["rast","pad"]]],
]);
const maleKolicine = new Set("nula jedan dva tri četiri pet šest sedam osam devet deset jedanaest dvanaest trinaest četrnaest petnaest šesnaest sedamnaest osamnaest devetnaest dvadeset trideset četrdeset pedeset šezdeset sedamdeset osamdeset devedeset sto".split(" "));

function jasno(razlog: string, a: string, b: string) {
  if (razlog === "pregled-brojeva") {
    const broj = (s: string) => /^[+−-]?\d+(?:[.,]\d+)?$/.test(s);
    return (broj(a) && broj(b) && a.replace(",",".") !== b.replace(",",".")) ||
      (maleKolicine.has(a) && maleKolicine.has(b));
  }
  if (razlog === "pregled-vremena") {
    a = a.replace(/^tek /, "");
    b = b.replace(/^tek /, "");
  }
  return parovi.get(razlog)?.some(([x,y]) => a === x && b === y || a === y && b === x) ?? false;
}

export function prikazPregleda(upit: string, izvor: string, razlog: string): {
  nacin: "usporedba" | "istaknuta-razlika"; razlog: string; upit: Isjecak; izvor: Isjecak;
} {
  const a = rijeci(upit), b = rijeci(izvor);
  let p = 0, k = 0;
  const n = Math.min(a.length,b.length);
  while (p < n && a[p].oblik === b[p].oblik) p++;
  while (k < n-p && a[a.length-1-k].oblik === b[b.length-1-k].oblik) k++;
  const ostatak = (r: Rijec[]) => r.slice(p,r.length-k).map(x => x.oblik).join(" ");
  const zajednicke = [...a.slice(0,p), ...a.slice(a.length-k)].filter(x => /\p{L}/u.test(x.oblik));
  const oznaci = zajednicke.length >= 6 && p+k < n && jasno(razlog,ostatak(a),ostatak(b));
  const isjecak = (tekst: string, r: Rijec[]): Isjecak => oznaci
    ? { tekst, pocetak: r[p].od, kraj: r[r.length-1-k].do }
    : { tekst, pocetak: 0, kraj: tekst.length };
  return { nacin: oznaci ? "istaknuta-razlika" : "usporedba", razlog,
    upit: isjecak(upit,a), izvor: isjecak(izvor,b) };
}
