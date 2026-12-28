// Eksperiment. Analizator izvana daje leme i raspon [pocetak, kraj) u UTF-16
// izvornog dokumenta. ID vrijedi unutar jedne instance, ne između ustanova.
// Pozivatelj iz ovlaštenog konteksta bira ustanovu i dopuštene dokumente.
export interface TokenLeme { lema: string; pocetak: number; kraj: number }
export interface OdlomakLema {
  ustanova: string;
  dokument: string;
  odlomak: number;
  tokeni: readonly TokenLeme[];
}
interface Položaj { id: number; pocetak: number; kraj: number }
export interface KandidatLema {
  dokument: string;
  odlomak: number;
  bodovi: number;
  mjesta: Položaj[];
}
interface Zapis { dokument: string; odlomak: number; duljina: number }

function oblik(lema: string): string {
  const x = lema.trim().normalize("NFC").toLowerCase();
  if (!x || x === "_") throw new Error("Nedostaje lema analizatora");
  return x;
}

// Odlomci stižu uzlaznim redom pa su sve pojave iste leme u odlomku
// uzastopne. Za rijetke leme blok počinje s 8 mjesta i raste do 512.
// U uobičajenom rasponu položaja treba 8 bajtova po pojavi. U drugoj riječi su početak (24 bita) i
// duljina (8 bita). Veći raspon proširuje samo svoj blok na tri broja.
const BLOK = 512;
class Pakirani extends Uint32Array {}
class Popis {
  id: number;
  blokovi: (Uint32Array | Float64Array)[] = [];
  broj = 0;
  df = 0;
  zadnji = -1;

  constructor(id: number) { this.id = id; }

  dodaj(z: number, pocetak: number, kraj: number) {
    const b = Math.floor(this.broj / BLOK), n = this.broj % BLOK;
    let a = this.blokovi[b];
    const duljina = kraj - pocetak;
    if (!a) a = this.blokovi[b] = new Pakirani(16);
    if (a instanceof Pakirani && (pocetak > 0xffffff || duljina > 255)) {
      const Tip = kraj > 0xffffffff ? Float64Array : Uint32Array;
      const siri = new Tip(3 * (n * 2 === a.length ? a.length : a.length / 2));
      for (let j = 0; j < n; j++) {
        const kod = a[2*j + 1];
        siri[3*j] = a[2*j];
        siri[3*j + 1] = kod >>> 8;
        siri[3*j + 2] = (kod >>> 8) + (kod & 255);
      }
      a = this.blokovi[b] = siri;
    }
    if (kraj > 0xffffffff && !(a instanceof Float64Array)) {
      a = this.blokovi[b] = new Float64Array(a);
    }
    const i = n * (a instanceof Pakirani ? 2 : 3);
    if (i === a.length) {
      const Tip = a instanceof Pakirani ? Pakirani : a instanceof Float64Array ? Float64Array : Uint32Array;
      const novi = new Tip(2 * a.length);
      novi.set(a);
      a = this.blokovi[b] = novi;
    }
    a[i] = z;
    if (a instanceof Pakirani) a[i+1] = (pocetak << 8) | duljina;
    else {
      a[i+1] = pocetak;
      a[i+2] = kraj;
    }
    this.broj++;
    if (this.zadnji !== z) { this.df++; this.zadnji = z; }
  }

  // Jedan bit po odlomku, samo za stvarno preskočene ne-univerzalne
  // pojmove. Unos je isključivo dodavanje pa zadnji redak otkriva promjenu.
  maska(): Uint32Array {
    const stara = maske.get(this);
    if (stara && stara.zadnji === this.zadnji) return stara.bitovi;
    const bitovi = new Uint32Array((this.zadnji >>> 5) + 1);
    let ostalo = this.broj;
    for (const a of this.blokovi) {
      const korak = a instanceof Pakirani ? 2 : 3;
      const kraj = korak * Math.min(ostalo, BLOK);
      for (let i = 0; i < kraj; i += korak) {
        const z = a[i];
        bitovi[z >>> 5] |= 1 << (z & 31);
      }
      ostalo -= BLOK;
    }
    maske.set(this, { zadnji: this.zadnji, bitovi });
    return bitovi;
  }

  // Binarno traženje položaja samo za odabrane odlomke.
  mjesta(z: number, izlaz: Položaj[]) {
    let od = 0, doKraja = this.broj;
    while (od < doKraja) {
      const m = Math.floor((od + doKraja) / 2);
      const a = this.blokovi[Math.floor(m / BLOK)];
      if (a[(m % BLOK) * (a instanceof Pakirani ? 2 : 3)] < z) od = m + 1;
      else doKraja = m;
    }
    for (let p = od; p < this.broj; p++) {
      const a = this.blokovi[Math.floor(p / BLOK)], i = (p % BLOK) * (a instanceof Pakirani ? 2 : 3);
      if (a[i] !== z) break;
      if (a instanceof Pakirani) {
        const kod = a[i+1], pocetak = kod >>> 8;
        izlaz.push({ id: this.id, pocetak, kraj: pocetak + (kod & 255) });
      } else izlaz.push({ id: this.id, pocetak: a[i+1], kraj: a[i+2] });
    }
  }
}

const maske = new WeakMap<Popis, { zadnji: number; bitovi: Uint32Array }>();

export class IndeksLema {
  #ustanova: string;
  #rjecnik = new Map<string, Popis>();
  #zapisi: Zapis[] = [];
  #bodovi = new Float64Array(0);
  #pogoci = new Uint32Array(0);
  #odlomci = new Set<string>();
  #rijeci = 0;
  #najkraci = Infinity;
  #najduzi = 0;

  constructor(ustanova: string) {
    if (!ustanova?.trim()) throw new Error("Nedostaje ustanova");
    this.#ustanova = ustanova;
  }

  #provjeri(ustanova: string) {
    if (ustanova !== this.#ustanova) throw new Error("Pogrešna ustanova");
  }

  dodaj({ ustanova, dokument, odlomak, tokeni }: OdlomakLema): void {
    this.#provjeri(ustanova);
    if (!dokument?.trim() || !Number.isSafeInteger(odlomak) || odlomak < 0 || !tokeni.length)
      throw new Error("Neispravan odlomak");
    const kljuc = odlomak + ":" + dokument;
    if (this.#odlomci.has(kljuc)) throw new Error("Odlomak već postoji");
    // Validacija cijelog odlomka prije promjene rječnika i statistike.
    let doSada = 0;
    const stavke = Array.from(tokeni, ({ lema, pocetak, kraj }) => {
      if (!Number.isSafeInteger(pocetak) || !Number.isSafeInteger(kraj) || pocetak < doSada || kraj <= pocetak)
        throw new Error("Neispravan položaj");
      doSada = kraj;
      // Ključ rječnika već je normaliziran. Dovoljno je provjeriti
      // postoji li zadani oblik prije obrade novih ili drukčije pisanih riječi.
      return { lema: this.#rjecnik.get(lema) ?? oblik(lema), pocetak, kraj };
    });
    const z = this.#zapisi.length;
    this.#zapisi.push({ dokument, odlomak, duljina: stavke.length });
    this.#odlomci.add(kljuc);
    this.#rijeci += stavke.length;
    this.#najkraci = Math.min(this.#najkraci, stavke.length);
    this.#najduzi = Math.max(this.#najduzi, stavke.length);
    for (const { lema, pocetak, kraj } of stavke) {
      if (typeof lema !== "string") { lema.dodaj(z, pocetak, kraj); continue; }
      let popis = this.#rjecnik.get(lema);
      if (!popis) {
        popis = new Popis(this.#rjecnik.size + 1);
        this.#rjecnik.set(lema, popis);
      }
      popis.dodaj(z, pocetak, kraj);
    }
  }

  // BM25 po odlomku, svaki različit pojam upita samo jednom.
  // Bodovi služe izboru kandidata, ne izračunu postotka podudarnosti.
  trazi(ustanova: string, leme: readonly string[], limit = 20): KandidatLema[] {
    this.#provjeri(ustanova);
    if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("Neispravan limit");
    const zapisi = this.#zapisi, n = zapisi.length;
    if (!n) return [];
    const popisi: Popis[] = [];
    for (const lema of new Set(leme.map(oblik))) {
      const p = this.#rjecnik.get(lema);
      if (p) popisi.push(p);
    }
    if (!popisi.length) return [];
    // Polja se ponovno koriste. Pri rijetkim upitima obilaze se samo pogoci.
    if (this.#bodovi.length < n) {
      this.#bodovi = new Float64Array(Math.max(n, this.#bodovi.length * 2));
      this.#pogoci = new Uint32Array(this.#bodovi.length);
    }
    const bodovi = this.#bodovi, pogoci = this.#pogoci;
    let broj = 0;
    const prosjek = this.#rijeci / n, k1 = 1.2, b = 0.75;
    const tezina = (df: number) => Math.log1p((n - df + 0.5) / (df + 0.5));
    const jednom = (idf: number, duljina: number) =>
      idf * (k1 + 1) / (1 + k1 * (1 - b + b * duljina / prosjek));
    // Ako barem K drugih pogodaka samo jednim pojmom nadmašuje najbolji
    // mogući zbroj općih pojmova, sami opći pojmovi ne mogu ući među K.
    // Za tf=1 BM25 pada s duljinom. Za fiksnu duljinu raste s tf.
    const opci = (p: Popis) => p.df * 2 >= n && p.broj === p.df;
    let gornja = 0;
    for (const p of popisi) if (opci(p)) gornja += jednom(tezina(p.df), this.#najkraci);
    const preskoci = gornja > 0 && popisi.some(p => !opci(p) && p.df >= limit &&
      jednom(tezina(p.df), this.#najduzi) > gornja * (1 + 1e-12));
    const isteDuljine = this.#najkraci === this.#najduzi;
    type Opci = { idf: number; bod: number; maska: Uint32Array | undefined };
    const prethodni: Opci[] = [];
    const dodajOpci = (z: number, { idf, bod, maska }: Opci) => {
      if (!maska || (maska[z >>> 5] & (1 << (z & 31))))
        bodovi[z] += isteDuljine ? bod : jednom(idf, zapisi[z].duljina);
    };
    for (const p of popisi) {
      if (preskoci && opci(p)) {
        const idf = tezina(p.df), maska = p.df === n ? undefined : p.maska();
        const pojam = { idf, maska, bod: jednom(idf, this.#najkraci) };
        for (let j = 0; j < broj; j++) dodajOpci(pogoci[j], pojam);
        prethodni.push(pojam);
        continue;
      }
      const idf = tezina(p.df);
      // Ako nema ponavljanja u odlomku, svaki redak ima tf=1.
      // Kod jednakih duljina jednom izračunaj doprinos cijelog popisa.
      // I dalje zbrajamo svaki pojam u izvornom redoslijedu.
      let preostalo = p.broj;
      if (p.df === p.broj) {
        const bod = jednom(idf, this.#najkraci);
        for (const a of p.blokovi) {
          const korak = a instanceof Pakirani ? 2 : 3;
          const kraj = korak * Math.min(preostalo, BLOK);
          preostalo -= BLOK;
          for (let i = 0; i < kraj; i += korak) {
            const z = a[i];
            if (!bodovi[z]) {
              pogoci[broj++] = z;
              for (let j = 0; j < prethodni.length; j++) dodajOpci(z, prethodni[j]);
            }
            bodovi[z] += isteDuljine ? bod : jednom(idf, zapisi[z].duljina);
          }
        }
        continue;
      }
      let z = -1, tf = 0;
      const zbroji = () => {
        if (!bodovi[z]) {
          pogoci[broj++] = z;
          // Naknadno viđenom odlomku dodaj ranije opće pojmove zasebno,
          // istim redoslijedom i bez promjene zaokruživanja.
          for (const raniji of prethodni) dodajOpci(z, raniji);
        }
        bodovi[z] += idf * tf * (k1 + 1) / (tf + k1 * (1 - b + b * zapisi[z].duljina / prosjek));
      };
      for (const a of p.blokovi) {
        const korak = a instanceof Pakirani ? 2 : 3;
        const kraj = korak * Math.min(preostalo, BLOK);
        preostalo -= BLOK;
        for (let i = 0; i < kraj; i += korak) {
          if (a[i] !== z) {
            if (tf) zbroji();
            z = a[i];
            tf = 0;
          }
          tf++;
        }
      }
      zbroji();
    }

    // Hrpa s najlošijim na vrhu umjesto sortiranja svih pogodaka.
    const red = (x: number, y: number) => {
      if (bodovi[y] !== bodovi[x]) return bodovi[y] - bodovi[x];
      const a = zapisi[x], b = zapisi[y];
      return a.dokument === b.dokument ? a.odlomak - b.odlomak : a.dokument < b.dokument ? -1 : 1;
    };
    const vrh: number[] = [];
    for (let i = 0; i < broj; i++) {
      const z = pogoci[i];
      if (vrh.length < limit) {
        let j = vrh.length;
        while (j > 0) {
          const roditelj = Math.floor((j - 1) / 2);
          if (red(z, vrh[roditelj]) <= 0) break;
          vrh[j] = vrh[roditelj];
          j = roditelj;
        }
        vrh[j] = z;
      } else if (red(z, vrh[0]) < 0) {
        let j = 0;
        while (2 * j + 1 < vrh.length) {
          let dijete = 2 * j + 1;
          if (dijete + 1 < vrh.length && red(vrh[dijete + 1], vrh[dijete]) > 0) dijete++;
          if (red(z, vrh[dijete]) >= 0) break;
          vrh[j] = vrh[dijete];
          j = dijete;
        }
        vrh[j] = z;
      }
    }
    const rezultat = vrh.sort(red).map(z => {
      const { dokument, odlomak } = zapisi[z], mjesta: Položaj[] = [];
      for (const p of popisi) p.mjesta(z, mjesta);
      mjesta.sort((a, b) => a.pocetak - b.pocetak);
      return { dokument, odlomak, bodovi: bodovi[z], mjesta };
    });
    for (let i = 0; i < broj; i++) bodovi[pogoci[i]] = 0;
    return rezultat;
  }
}
