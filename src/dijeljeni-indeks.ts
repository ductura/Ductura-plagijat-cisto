// Jedna snimka po ustanovi. Nakon objave više se ne piše u dijeljena polja.
// SharedArrayBuffer nije zaštita od pisanja. Slati samo pouzdanim radnicima
// s pristupom cijeloj zbirci. Novi sadržaj traži novu snimku.
import { createHash } from "node:crypto";
import type { KandidatLema, OdlomakLema } from "./indeks-lema.ts";

const u32 = (n: number) => new Uint32Array(new SharedArrayBuffer(4*n));
const f64 = (n: number) => new Float64Array(new SharedArrayBuffer(8*n));
function oblik(s: string) {
  const x = s.trim().normalize("NFC").toLowerCase();
  if (!x || x === "_") throw Error("Nedostaje lema analizatora");
  return x;
}

// Sortirana UTF-16 tablica za pretragu i leksikografsku razrješnicu.
// Izvorni brojevi lema ostaju određeni redoslijedom unosa.
function tablica(kljucevi: Iterable<string>) {
  const niz = Array.from(kljucevi).sort();
  const od = u32(niz.length+1);
  let n = 0;
  for (let i=0; i<niz.length; i++) {
    n += niz[i].length;
    if (n > 0xffffffff) throw Error("Prevelika tablica");
    od[i+1] = n;
  }
  const znakovi = new Uint16Array(new SharedArrayBuffer(2*n));
  let j = 0;
  for (const s of niz) for (let i=0; i<s.length; i++) znakovi[j++] = s.charCodeAt(i);
  return { od, znakovi };
}
type Tablica = ReturnType<typeof tablica>;
function naziv({ od, znakovi }: Tablica, i: number) {
  let s = "";
  for (let j=od[i]; j<od[i+1]; j++) s += String.fromCharCode(znakovi[j]);
  return s;
}
function nadji(t: Tablica, s: string) {
  let a = 0, b = t.od.length-1;
  while (a < b) {
    const m = Math.floor((a+b)/2), x = naziv(t,m);
    if (x === s) return m;
    if (x < s) a = m+1; else b = m;
  }
  return -1;
}

// Ograničeni međuspremnik ne raste s brojem tokena. ID 0 označava
// granicu odlomka. Float64 točno čuva sve sigurne cjelobrojne položaje.
function otisakProlaza() {
  const h = createHash("sha256"), blok = new Float64Array(3*512);
  let n = 0;
  return {
    dodaj(id: number, pocetak: number, kraj: number) {
      blok[n++] = id;
      blok[n++] = pocetak;
      blok[n++] = kraj;
      if (n === blok.length) { h.update(blok); n = 0; }
    },
    zavrsi() { return h.update(blok.subarray(0,n)).digest(); },
  };
}

// Ponovljiv izvor istih odlomaka u istom redoslijedu. Prvi prolaz određuje
// veličine, drugi izravno puni inverzne liste bez kopije svih položaja.
export function izgradiDijeljeni(ustanova: string, izvor: () => Iterable<OdlomakLema>) {
  if (!ustanova?.trim()) throw Error("Nedostaje ustanova");
  const rijeci = new Map<string, { id: number; broj: number; red: number }>();
  const imena = new Set<string>(), kljucevi = new Set<string>();
  const prvi = otisakProlaza();
  let ukupno = 0, siroko = false;
  function provjeri(r: OdlomakLema) {
    if (r.ustanova !== ustanova) throw Error("Pogrešna ustanova");
    if (!r.dokument?.trim() || !Number.isSafeInteger(r.odlomak) || r.odlomak < 0 || !r.tokeni.length)
      throw Error("Neispravan odlomak");
    return r.odlomak + ":" + r.dokument;
  }
  for (const r of izvor()) {
    const k = provjeri(r);
    if (kljucevi.has(k)) throw Error("Odlomak već postoji");
    kljucevi.add(k);
    imena.add(r.dokument);
    ukupno += r.tokeni.length;
    if (ukupno > 0xffffffff) throw Error("Prevelika snimka");
    prvi.dodaj(0,r.tokeni.length,0);
    for (const t of r.tokeni) {
      const x = oblik(t.lema);
      const p = rijeci.get(x);
      const brojLeme = p?.id ?? rijeci.size+1;
      if (p) p.broj++;
      else rijeci.set(x,{ id: brojLeme, broj: 1, red: -1 });
      prvi.dodaj(brojLeme,t.pocetak,t.kraj);
      if (t.pocetak > 0xffffff || t.kraj-t.pocetak > 255) siroko = true;
    }
  }
  const ocekivani = prvi.zavrsi(), drugi = otisakProlaza();
  const leme = tablica(rijeci.keys()), dokumenti = tablica(imena);
  const n = kljucevi.size, v = rijeci.size;
  const dokument = u32(n), odlomak = f64(n), duljina = u32(n);
  const od = u32(v+1), df = u32(v), id = u32(v);
  for (let i=0; i<v; i++) {
    const p = rijeci.get(naziv(leme,i))!;
    p.red = i;
    id[i] = p.id;
    od[i+1] = od[i]+p.broj;
  }
  const zapis = u32(ukupno), mjesta = siroko ? f64(2*ukupno) : u32(ukupno);
  const sljedeci = new Uint32Array(od), red = kljucevi.values();
  const promjena = () => Error("Izvor se promijenio između prolaza");
  let z = 0;
  for (const r of izvor()) {
    if (provjeri(r) !== red.next().value) throw promjena();
    dokument[z] = nadji(dokumenti,r.dokument);
    odlomak[z] = r.odlomak;
    duljina[z] = r.tokeni.length;
    drugi.dodaj(0,r.tokeni.length,0);
    let kraj = 0;
    for (const t of r.tokeni) {
      if (!Number.isSafeInteger(t.pocetak) || !Number.isSafeInteger(t.kraj) || t.pocetak < kraj || t.kraj <= t.pocetak)
        throw Error("Neispravan položaj");
      kraj = t.kraj;
      const i = rijeci.get(oblik(t.lema))?.red;
      if (i === undefined || sljedeci[i] >= od[i+1]) throw promjena();
      drugi.dodaj(id[i],t.pocetak,kraj);
      const p = sljedeci[i]++;
      if (p === od[i] || zapis[p-1] !== z) df[i]++;
      zapis[p] = z;
      if (siroko) { mjesta[2*p] = t.pocetak; mjesta[2*p+1] = kraj; }
      else {
        if (t.pocetak > 0xffffff || kraj-t.pocetak > 255) throw promjena();
        mjesta[p] = (t.pocetak << 8) | (kraj-t.pocetak);
      }
    }
    z++;
  }
  if (z !== n || !ocekivani.equals(drugi.zavrsi()) || df.some((_,i) => sljedeci[i] !== od[i+1])) throw promjena();
  // Maska samo za česte jednokratne leme kod jednako dugih odlomaka.
  const maske = new Map<number,Uint32Array>();
  if (duljina.every(d => d === duljina[0])) {
    for (let i=0; i<v; i++) {
      if (df[i]*2 < n || df[i] !== od[i+1]-od[i]) continue;
      const maska = u32(Math.ceil(n/32));
      for (let p=od[i]; p<od[i+1]; p++) maska[zapis[p]>>>5] |= 1 << (zapis[p]&31);
      maske.set(i,maska);
    }
  }
  return { ustanova, leme, dokumenti, dokument, odlomak, duljina, od, df, id, zapis, mjesta, maske };
}

export type SnimkaIndeksa = ReturnType<typeof izgradiDijeljeni>;

export class DijeljeniIndeks {
  #s: SnimkaIndeksa;
  #bodovi: Float64Array;
  #pogoci: Uint32Array;
  constructor(s: SnimkaIndeksa) {
    this.#s = s;
    this.#bodovi = new Float64Array(s.dokument.length);
    this.#pogoci = new Uint32Array(s.dokument.length);
  }

  trazi(ustanova: string, leme: readonly string[], limit = 20): KandidatLema[] {
    const s = this.#s, n = s.dokument.length;
    if (s.ustanova !== ustanova) throw Error("Pogrešna ustanova");
    if (!Number.isSafeInteger(limit) || limit < 1) throw Error("Neispravan limit");
    if (!n) return [];
    const pojmovi = [...new Set(leme.map(oblik))].map(x => nadji(s.leme,x)).filter(i => i >= 0);
    const b = this.#bodovi, pogoci = this.#pogoci, prosjek = s.zapis.length/n;
    let broj = 0;
    const tezina = (i:number) => Math.log1p((n-s.df[i]+0.5)/(s.df[i]+0.5));
    // Ako neki drugi pojam sam daje barem K jačih rezultata, prvi
    // pojam upita s tf=1 ne može sam ući u vrh. Dodajemo ga prvog
    // pri obilasku ostalih pogodaka radi istog redoslijeda zbrajanja.
    const prvi = pojmovi[0];
    const maska = s.maske.get(prvi);
    const preskoci = maska && pojmovi.some(i => s.df[i] >= limit && tezina(i) > tezina(prvi)*(1+1e-12));
    const zajednicki = preskoci ? tezina(prvi)*2.2/(1+1.2*(0.25+0.75*s.duljina[0]/prosjek)) : 0;
    for (const i of pojmovi) {
      if (preskoci && i === prvi) continue;
      const idf = tezina(i);
      const kraj = s.od[i+1];
      for (let p = s.od[i]; p < kraj;) {
        const z = s.zapis[p], pocetak = p++;
        while (p < kraj && s.zapis[p] === z) p++;
        const tf = p-pocetak;
        if (!b[z]) {
          pogoci[broj++] = z;
          if (preskoci && (maska[z>>>5] & (1 << (z&31)))) b[z] = zajednicki;
        }
        b[z] += idf*tf*2.2/(tf+1.2*(0.25+0.75*s.duljina[z]/prosjek));
      }
    }
    const red = (x: number,y: number) => b[y]-b[x] || s.dokument[x]-s.dokument[y] || s.odlomak[x]-s.odlomak[y];
    // Ograničeni izbor s periodičnim sužavanjem skupa na najboljih K.
    const vrh: number[] = [];
    for (let j=0; j<broj; j++) {
      const z = pogoci[j];
      if (vrh.length >= limit && red(z,vrh[limit-1]) >= 0) continue;
      vrh.push(z);
      if (vrh.length === limit || vrh.length === limit*2) vrh.sort(red).length = limit;
    }
    const rezultat = vrh.sort(red).slice(0,limit).map(z => {
      const mjesta: KandidatLema["mjesta"] = [];
      for (const i of pojmovi) {
        let a = s.od[i], k = s.od[i+1];
        while (a < k) {
          const m = Math.floor((a+k)/2);
          if (s.zapis[m] < z) a = m+1; else k = m;
        }
        for (let p=a; p<s.od[i+1] && s.zapis[p] === z; p++) {
          const kod = s.mjesta[p];
          const pocetak = s.mjesta instanceof Float64Array ? s.mjesta[2*p] : kod >>> 8;
          const kraj = s.mjesta instanceof Float64Array ? s.mjesta[2*p+1] : pocetak+(kod & 255);
          mjesta.push({id:s.id[i], pocetak, kraj});
        }
      }
      mjesta.sort((a,b) => a.pocetak-b.pocetak);
      return { dokument:naziv(s.dokumenti,s.dokument[z]), odlomak:s.odlomak[z], bodovi:b[z], mjesta };
    });
    for (let j=0; j<broj; j++) b[pogoci[j]] = 0;
    return rezultat;
  }
}
