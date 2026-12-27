// Izbornici, podnozja i najave ponavljaju se na mnogo stranica istog hosta. Prve tri kopije ostaju, pa se
// nijedan odlomak ne gubi iz baze; s ostalih stranica ponovljeni se tekst izostavlja.
const NIZ = 8, KOPIJA = 3, NAJMANJE = 30;

/** Vraca pocisceni tekst, ili undefined kad na stranici nema niceg novog. Jedan primjerak vrijedi za jedan host. */
export function bezPonavljanja(): (tekst: string) => string | undefined {
  const videno = new Map<string, number>();
  return (tekst) => {
    const r = [...tekst.matchAll(/\S+/g)], nizovi = new Set<string>(), visak = new Uint8Array(r.length);
    for (let i = 0; i + NIZ <= r.length; i++) {
      let k = r[i][0];
      for (let j = 1; j < NIZ; j++) k += " " + r[i + j][0];
      if ((videno.get(k) ?? 0) >= KOPIJA) visak.fill(1, i, i + NIZ);
      nizovi.add(k);
    }
    for (const k of nizovi) { const n = videno.get(k) ?? 0; if (n < KOPIJA) videno.set(k, n + 1); }
    if (!visak.includes(1)) return tekst;
    const dijelovi: string[] = [];
    let ostalo = 0;
    for (let i = 0; i < r.length;) {
      if (visak[i]) { i++; continue; }
      const od = i;
      while (i < r.length && !visak[i]) i++;
      dijelovi.push(tekst.slice(r[od].index, r[i - 1].index + r[i - 1][0].length)); ostalo += i - od;
    }
    return ostalo >= NAJMANJE ? dijelovi.join("\n") : undefined;
  };
}
