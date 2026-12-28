// Samo razvojni pokus za finske parove. Ulaz funkcije ocijeni ne prima oznaku.
interface Tekstovi {txt1:string; txt2:string}
interface Primjer extends Tekstovi {label:string}
const normaliziraj = (s:string) => s.normalize("NFC").toLowerCase();
const rijeci = (s:string) => normaliziraj(s).match(/[\p{L}\p{N}]+/gu) ?? [];
function presjek(x:Set<string>,y:Set<string>) {
  const broj = [...x].filter(t => y.has(t)).length;
  return broj / Math.max(1, x.size + y.size - broj);
}
export function jaccard(a:string,b:string) {
  return presjek(new Set(rijeci(a)), new Set(rijeci(b)));
}

// Četvorke znakova zadržavaju dio preklapanja kada se razlikuju nastavci.
function cetvorke(t:string) {
  const znakovi = Array.from(rijeci(t).join(" "));
  const nizovi = new Set<string>();
  for (let i=3;i<znakovi.length;i++) nizovi.add(znakovi.slice(i-3,i+1).join(""));
  return nizovi;
}
const brojke = (s:string) => (s.match(/[+−-]?\d+(?:[.,]\d+)?/gu) ?? [])
  .map(x => x.replace(",",".").replace("−","-")).sort().join("|");
const negacija = (s:string) => rijeci(s).some(x => /^(ei|en|et|emme|ette|eivät|eikä|älä|älkää|älköön|älkööt)$/.test(x));

export function svojstva({txt1:a,txt2:b}:Tekstovi, kosinus:number) {
  if (!Number.isFinite(kosinus)) throw Error("Neispravan kosinus");
  return [kosinus, jaccard(a,b), presjek(cetvorke(a),cetvorke(b)),
    Number(brojke(a) !== brojke(b)), Number(negacija(a) !== negacija(b))];
}

function provjeri(parovi:Primjer[],s:number[]) {
  if (parovi.length !== s.length || !s.every(Number.isFinite) || parovi.some(x => !["2","4"].includes(x.label))
      || !parovi.some(x => x.label === "2") || !parovi.some(x => x.label === "4"))
    throw Error("Potrebne su obje oznake i po jedna ocjena po paru.");
}

// Vjerojatnost da je slučajna parafraza rangirana iznad slučajnog
// srodnog para. Izjednačeni rezultat donosi pola boda.
export function auc(parovi:Primjer[],s:number[]) {
  provjeri(parovi,s);
  const x = s.filter((_,i) => parovi[i].label === "4");
  const y = s.filter((_,i) => parovi[i].label === "2");
  let bodovi=0;
  for (const a of x) for (const b of y) bodovi += a>b ? 1 : a===b ? 0.5 : 0;
  return bodovi/(x.length*y.length);
}

// Logistička regresija. Skale, koeficijenti i odsječak izvode se samo iz prve serije.
// Fiksno 500 koraka, stopa 0,1. L2 na koeficijentima uz prosječni gubitak.
// Konstanta u prvoj seriji ostaje bez težine i u drugoj seriji.
export function nauci(prvi:Primjer[],kosinus:number[]) {
  provjeri(prvi,kosinus);
  const n=prvi.length, x=prvi.map((p,i) => svojstva(p,kosinus[i]));
  const sredine = x[0].map((_,j) => x.reduce((s,r) => s+r[j],0)/n);
  const sd = sredine.map((m,j) => Math.sqrt(x.reduce((s,r) => s+(r[j]-m)**2,0)/n));
  const norm = (r:number[]) => [1,...r.map((v,j) => sd[j] > 1e-10 ? (v-sredine[j])/sd[j] : 0)];
  const z = x.map(norm), w = z[0].map(() => 0);
  const ocjena = (r:number[]) => 1/(1+Math.exp(-r.reduce((s,v,j) => s+v*w[j],0)));
  for (let k=0;k<500;k++) {
    const razlike = z.map((r,i) => ocjena(r) - Number(prvi[i].label === "4"));
    for (let j=0;j<w.length;j++) {
      const gradijent = z.reduce((s,r,i) => s + r[j]*razlike[i],0)/n;
      w[j] -= 0.1*(gradijent + (j ? 0.05*w[j] : 0));
    }
  }
  return (p:Tekstovi,s:number) => ocjena(norm(svojstva(p,s)));
}
