// Neovisni pokus bez konteksta i POS oznaka. Uči samo iz zadanih parova.
// U Ducturin postotak ne spadaju ni pogodak u rječniku ni pretpostavljeni oblik.
import type { TokenLeme } from "./indeks-lema.ts";

type Par = { oblik: string; lema: string };
type Glasovi = Map<string, number>;
type Pravilo = { skrati: number; dodaj: string };
export type NacinLeme = "rjecnik" | "nastavak" | "izvorno";
export type HrToken = TokenLeme & { oblik: string; nacin: NacinLeme };
const slova = /^\p{L}[\p{L}\p{M}]*$/u;

function normaliziraj(x: string) {
  if (!slova.test(x)) throw new Error("Očekuje se jedna riječ bez interpunkcije");
  return x.normalize("NFC").toLowerCase();
}

function glas(tablica: Map<string, Glasovi>, kljuc: string, izbor: string) {
  let g = tablica.get(kljuc);
  if (!g) tablica.set(kljuc, g = new Map());
  g.set(izbor, (g.get(izbor) ?? 0) + 1);
}

function najcesci(g: Glasovi) {
  let izbor = "", broj = 0, ukupno = 0;
  for (const [x, n] of g) {
    ukupno += n;
    if (n > broj || (n === broj && x < izbor)) { izbor = x; broj = n; }
  }
  return { izbor, broj, ukupno };
}

export class HrLeme {
  #rijeci = new Map<string, string>();
  #pravila = new Map<string, Pravilo>();

  constructor(parovi: Iterable<Par>) {
    const rijeci = new Map<string, Glasovi>(), nastavci = new Map<string, Glasovi>();
    for (const { oblik, lema } of parovi) glas(rijeci, normaliziraj(oblik), normaliziraj(lema));
    if (!rijeci.size) throw new Error("Prazan uzorak za lematizaciju");
    for (const [oblik, g] of rijeci) {
      const lema = najcesci(g).izbor;
      this.#rijeci.set(oblik, lema);
      // Svaki različiti oblik daje po jedan glas. Uključuje i nepromijenjene
      // oblike kako se rijetke pretvorbe ne bi primjenjivale na cijeli rječnik.
      const a = [...oblik], b = [...lema];
      let i = 0;
      while (i < a.length && a[i] === b[i]) i++;
      const skrati = a.length - i;
      if (i < 2) continue;
      const kod = JSON.stringify({ skrati, dodaj: b.slice(i).join("") });
      for (let k = Math.max(2, skrati); k <= Math.min(6, a.length - 1); k++)
        glas(nastavci, a.slice(-k).join(""), kod);
    }
    for (const [k, g] of nastavci) {
      const { izbor, broj, ukupno } = najcesci(g);
      if (broj >= 4 && broj / ukupno >= 0.6) this.#pravila.set(k, JSON.parse(izbor));
    }
  }

  get oblika() { return this.#rijeci.size; }
  get pravila() { return this.#pravila.size; }

  lematiziraj(oblik: string): { lema: string; nacin: NacinLeme } {
    const rijec = normaliziraj(oblik), poznata = this.#rijeci.get(rijec);
    if (poznata) return { lema: poznata, nacin: "rjecnik" };
    const a = [...rijec];
    for (let k = Math.min(6, a.length - 1); k >= 2; k--) {
      const p = this.#pravila.get(a.slice(-k).join(""));
      if (p && a.length - p.skrati >= 2)
        return { lema: a.slice(0, a.length - p.skrati).join("") + p.dodaj, nacin: "nastavak" };
    }
    return { lema: rijec, nacin: "izvorno" };
  }

  // Izvorna mjesta ostaju UTF-16. Brojevi, interpunkcija i simboli ne ulaze.
  analiziraj(tekst: string): HrToken[] {
    return [...tekst.matchAll(/\p{L}[\p{L}\p{M}]*/gu)].map(m => ({
      oblik: m[0], pocetak: m.index, kraj: m.index + m[0].length, ...this.lematiziraj(m[0]),
    }));
  }
}
