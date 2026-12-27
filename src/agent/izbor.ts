// Isti zakon ili natjecaj stoji u stotinama dokumenata, a ista stranica u vise zbirki. Izvjestaju treba nekoliko najboljih.
interface NalazIzvora { url: string; pocetak: number; kraj: number }
/** Najvise izvora za isto mjesto u radu. Vise od jednog, jer nastavnik smije izuzeti izvor. */
export const NA_MJESTU = 3;
/** Kraci rub koji ne nosi podudarnost, npr. zadnja rijec odlomka. */
const RUB = 20;

/**
 * Adrese koje ostaju, od one koja pokriva najvise. Izvor otpada samo kad mu svako mjesto vec pokazuju tri druga izvora,
 * pa se podudarni dio rada izborom ne smanjuje. Kad dva pokrivaju jednako, prednost ima onaj koji je prije naden.
 */
export function odaberiIzvore(nalazi: readonly NalazIzvora[], duljina: number, naMjestu = NA_MJESTU): Set<string> {
  const po = new Map<string, NalazIzvora[]>();
  for (const n of nalazi) { const l = po.get(n.url); if (l) l.push(n); else po.set(n.url, [n]); }
  const ukupno = (l: NalazIzvora[]) => l.reduce((a, n) => a + n.kraj - n.pocetak, 0);
  const broj = new Uint8Array(duljina), ostaju = new Set<string>();
  for (const [url, l] of [...po].sort((a, b) => ukupno(b[1]) - ukupno(a[1]))) {
    const treba = l.some((n) => {
      let nepokriveno = 0, slobodno = 0;
      for (let i = n.pocetak; i < n.kraj; i++) { if (broj[i] === 0) nepokriveno++; if (broj[i] < naMjestu) slobodno++; }
      return nepokriveno > RUB || slobodno * 2 >= n.kraj - n.pocetak;
    });
    if (!treba) continue;
    ostaju.add(url);
    for (const n of l) for (let i = n.pocetak; i < n.kraj; i++) if (broj[i] < naMjestu) broj[i]++;
  }
  return ostaju;
}
