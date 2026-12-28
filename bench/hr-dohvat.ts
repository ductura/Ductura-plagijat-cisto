// node bench/hr-dohvat.ts. Ručni mrežni pokus, bez spremanja podataka.
// UD Croatian-SET r2.17, Agić i Ljubešić (2015), https://aclanthology.org/W15-5301/
// https://github.com/UniversalDependencies/UD_Croatian-SET/tree/r2.17
// CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
import { dohvati } from "./hr-leme.ts";
import { HrLeme } from "../src/hr-leme.ts";
import { IndeksLema } from "../src/indeks-lema.ts";
import { korijenRijeci } from "../src/parafraza.ts";
import { normalizeWords } from "../src/plagijat.ts";

type Rijec = { oblik: string; lema: string };
const oblici = (r: Rijec[]) => r.map(x => x.oblik);
const kljuc = (r: Rijec[]) => oblici(r).join(" ");
function sredina(r: Rijec[]) {
  const i = Math.floor((r.length - 8) / 2);
  return r.slice(i, i + 8);
}

// Duljina najduljeg zajedničkog podniza s preskocima u upitu i izvoru.
// Dijagonala je vrijednost iz prethodnog retka. Jedno mjesto vrijedi samo jednom.
export function duljinaLcs(upit: readonly string[], izvor: readonly string[]) {
  const duljine = new Uint32Array(upit.length + 1);
  for (const rijec of izvor) {
    let dijagonala = 0;
    for (let j = 1; j <= upit.length; j++) {
      const prije = duljine[j];
      duljine[j] = rijec === upit[j-1] ? dijagonala + 1 : Math.max(prije, duljine[j-1]);
      dijagonala = prije;
    }
  }
  return duljine[upit.length];
}

export function izmjeriDohvat(train: Rijec[][], test: Rijec[][], dev: Rijec[][]) {
  const nauceno = train.flat(), model = new HrLeme(nauceno);
  const zamjene = new Map<string, Set<string>>();
  for (const { lema, oblik } of nauceno) {
    if (!zamjene.has(lema)) zamjene.set(lema, new Set());
    zamjene.get(lema)!.add(oblik);
  }
  // Ukloni doslovno ponovljene cijele rečenice, najprije u korist train,
  // zatim test. Upiti iz dev nikad se ne dodaju u indeks.
  const vidjeno = new Set(train.map(kljuc));
  const nova = (r: Rijec[]) => {
    const k = kljuc(r);
    if (r.length < 8 || vidjeno.has(k)) return false;
    vidjeno.add(k);
    return true;
  };
  const izvori = test.filter(nova), kontrole = dev.filter(nova).map(r => oblici(sredina(r)));
  const upiti = izvori.flatMap((r, odlomak) => {
    // Oznake iz test služe samo za izradu sintetičkih zamjena, nikad za
    // normalizaciju u indeksu ili obradu traženih riječi.
    const dio = sredina(r), izvorni = oblici(dio);
    const izmijenjeni = dio.map(({ oblik, lema }) => {
      for (const drugi of zamjene.get(lema) ?? []) if (drugi !== oblik) return drugi;
      return oblik;
    });
    const promjena = izmijenjeni.filter((x,i) => x !== izvorni[i]).length;
    return promjena >= 3 ? [{ odlomak, izvorni, izmijenjeni, promjena }] : [];
  });
  if (!upiti.length || !kontrole.length) throw Error("Nema dovoljno primjera ili kontrola");

  function usporedi(pretvori: (s: string) => string) {
    const indeks = new IndeksLema("ud");
    const nizovi = izvori.map((r, odlomak) => {
      let kraj = -1;
      const tokeni = r.map(({ oblik }) => {
        const pocetak = kraj + 1;
        kraj = pocetak + oblik.length;
        return { lema: pretvori(oblik), pocetak, kraj };
      });
      indeks.dodaj({ustanova: "ud", dokument: "test", odlomak, tokeni});
      return tokeni.map(t => t.lema);
    });
    const trazi = (q: string[]) => indeks.trazi("ud", q.map(pretvori), 5);
    function pozitivni(vrsta: "izvorni" | "izmijenjeni") {
      let prvi = 0, prvihPet = 0;
      for (const u of upiti) {
        const red = trazi(u[vrsta]).findIndex(x => x.odlomak === u.odlomak);
        if (red === 0) prvi++;
        if (red >= 0) prvihPet++;
      }
      return { prvi, prvihPet };
    }
    // Zasebna mjera upozorenja, ne ocjenjuje plagijat. Prvi kandidat
    // mora sadržavati barem šest različitih normaliziranih riječi iz upita.
    const oznaka = (q: string[]) => {
      const [x] = trazi(q);
      return x && new Set(x.mjesta.map(m => m.id)).size >= 6 ? x.odlomak : undefined;
    };
    // Dodatni kriterij. Šest susjednih tokena mora se poklopiti istim
    // redoslijedom u oba niza. Više prozora u istom izvoru brojimo jednom.
    function uzastopni(upit: string[], niz: string[]) {
      for (let i = 0; i <= upit.length - 6; i++) {
        const prozor = upit.slice(i, i + 6);
        for (let j = 0; j <= niz.length - 6; j++)
          if (prozor.every((x,k) => x === niz[j+k])) return true;
      }
      return false;
    }
    function ocijeni(uvjet: (q: string[], niz: string[]) => boolean) {
      function odaberi(q: string[]) {
        const upit = q.map(pretvori);
        return indeks.trazi("ud", upit, 5).filter(x => uvjet(upit, nizovi[x.odlomak])).map(x => x.odlomak);
      }
      const ishod = {
        prviTocan: 0, prviKriv: 0, tocanMedjuPet: 0, krivihIzvoraMedjuPet: 0,
        oznaceneKontrole: 0, izvoraNaKontrolama: 0,
      };
      for (const u of upiti) {
        const niz = odaberi(u.izmijenjeni);
        if (niz[0] === u.odlomak) ishod.prviTocan++;
        else if (niz.length) ishod.prviKriv++;
        if (niz.includes(u.odlomak)) ishod.tocanMedjuPet++;
        ishod.krivihIzvoraMedjuPet += niz.filter(x => x !== u.odlomak).length;
      }
      for (const q of kontrole) {
        const n = odaberi(q).length;
        if (n) ishod.oznaceneKontrole++;
        ishod.izvoraNaKontrolama += n;
      }
      return ishod;
    }
    return {
      sestUzastopnih: ocijeni(uzastopni),
      sestLcs: ocijeni((q, niz) => duljinaLcs(q, niz) >= 6),
      izvorni: pozitivni("izvorni"), izmijenjeni: pozitivni("izmijenjeni"),
      tocneOznakeIzmijenjenih: upiti.filter(u => oznaka(u.izmijenjeni) === u.odlomak).length,
      kriveOznakeIzmijenjenih: upiti.filter(u => {
        const x = oznaka(u.izmijenjeni);
        return x !== undefined && x !== u.odlomak;
      }).length,
      oznaceneKontrole: kontrole.filter(q => oznaka(q) !== undefined).length,
    };
  }
  return {
    izvora: izvori.length, upita: upiti.length, kontrola: kontrole.length,
    promijenjenihRijeci: upiti.reduce((s,u) => s + u.promjena, 0),
    oblici: usporedi(x => x),
    korijeni: usporedi(x => korijenRijeci(normalizeWords(x,true)[0] ?? x)),
    leme: usporedi(x => model.lematiziraj(x).lema),
    ogranicenja: "Zadane granice riječi. Umjetne zamjene nisu nužno gramatične. Kontrole iz dev mogu dijeliti sadržaj s testom. Sva tri kriterija služe usporedbi i nisu odluka o plagijatu. Susjedstvo vrijedi nakon uklanjanja neslovnih parova.",
  };
}

if (import.meta.main) {
  const [train, test, dev] = await Promise.all([dohvati("train"), dohvati("test"), dohvati("dev")]);
  console.log(JSON.stringify(izmjeriDohvat(train.recenice, test.recenice, dev.recenice), null, 2));
}
