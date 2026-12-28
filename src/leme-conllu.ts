import type { TokenLeme } from "./indeks-lema.ts";

export interface AnaliziranaRijec extends TokenLeme {
  oblik: string;
  vrsta: string;
  zamjenskaLema: boolean;
}

// Ulaz je jedan neizmijenjeni odlomak i njegov CoNLL-U izvoz.
// Poravnanje je strogo kako izostavljena riječ ne bi pomaknula sve oznake.
export function lemeIzConllu(tekst: string, izvoz: string): AnaliziranaRijec[] {
  const tokeni: AnaliziranaRijec[] = [];
  let kraj = 0, id = 1;
  const razmak = /\s*/uy;
  function preskoci() {
    razmak.lastIndex = kraj;
    razmak.exec(tekst);
    kraj = razmak.lastIndex;
  }
  for (const red of izvoz.split(/\r?\n/)) {
    if (!red.trim()) { id = 1; continue; }
    if (red.startsWith("#")) continue;
    const polja = red.split("\t");
    const [broj, oblik, lema, vrsta] = polja;
    // Složene i prazne tokene treba zasebno poravnati prije indeksiranja.
    if (polja.length !== 10 || broj !== String(id++) || !oblik || !lema || !vrsta)
      throw new Error("Nepodržan oblik CoNLL-U");
    preskoci();
    if (!tekst.startsWith(oblik, kraj)) throw new Error("Analiza ne odgovara izvorniku");
    const pocetak = kraj;
    kraj += oblik.length;
    if (vrsta === "PUNCT" || vrsta === "SYM") continue;
    const zamjenskaLema = lema === "_";
    tokeni.push({ oblik, vrsta, pocetak, kraj, zamjenskaLema, lema: zamjenskaLema ? oblik : lema });
  }
  preskoci();
  if (kraj !== tekst.length) throw new Error("Analiza ne pokriva cijeli odlomak");
  return tokeni;
}
