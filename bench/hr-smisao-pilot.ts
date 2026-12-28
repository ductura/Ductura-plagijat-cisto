// node bench/hr-smisao-pilot.ts. Ručno sastavljene sintetičke hrvatske trojke.
// Druga rečenica prenosi isti sadržaj, treća mijenja tvrdnju. Nema učenja.
import { ucitajLabse } from "../src/model-labse.ts";
import { kandidatParafraze } from "../src/kandidati-parafraze.ts";
import { ujednaci, usporediSmisao } from "./hr-smisao.ts";

const skup = [
 ["Promet u luci ove je zime porastao za četvrtinu.","U luci je zabilježen zimski rast prometa za 25 %.","Promet u luci ove je zime porastao na 25 %."],
 ["Za sudjelovanje na radionici potrebno je najmanje 12 prijava.","Radionica će se održati uz barem 12 prijava.","Za sudjelovanje na radionici potrebno je najviše 12 prijava."],
 ["Svaki peti putnik presjeda na gradski autobus.","Na gradski autobus presjeda 20 posto putnika.","Svaki četvrti putnik presjeda na gradski autobus."],
 ["Grad planira uvesti besplatan prijevoz za umirovljenike.","Gradske vlasti namjeravaju umirovljenicima omogućiti vožnju bez naknade.","Grad je uveo besplatan prijevoz za umirovljenike."],
 ["Cijena ogrjeva mogla bi iduće zime pasti za desetinu.","Ogrjev bi sljedeće zime mogao pojeftiniti za 10 posto.","Cijena ogrjeva iduće će zime pasti za desetinu."],
 ["Zaposlenici moraju prijaviti svaki sukob interesa upravi.","Svaki sukob interesa zaposlenici su dužni prijaviti upravi.","Zaposlenici smiju prijaviti svaki sukob interesa upravi."],
 ["Prijava je valjana samo ako je obrazac potpisan.","Obrazac mora biti potpisan da bi prijava bila valjana.","Prijava je valjana ako je obrazac potpisan."],
 ["Pošiljke se zaprimaju isključivo ako imaju povratnu adresu.","Povratna adresa nužna je da bi pošiljka bila zaprimljena.","Pošiljke se zaprimaju ako imaju povratnu adresu."],
 ["Potrošnja vode u naselju smanjila se za polovicu.","U naselju je potrošnja vode pala za 50 posto.","Potrošnja vode u naselju povećala se za polovicu."],
 ["Bolnica je tijekom obnove zatvorila dva odjela.","Dok su trajali radovi na obnovi, u bolnici su bila zatvorena dva odjela.","Bolnica je tijekom obnove zatvorila tri odjela."],
 ["Zbog suše prinos kukuruza bio je manji nego lani.","Ovogodišnja suša dovela je do slabijeg uroda kukuruza u odnosu na prošlu godinu.","Zbog mraza prinos kukuruza bio je manji nego lani."],
 ["Stanari su se vratili nakon pregleda zgrade.","Tek kad je zgrada pregledana, stanari su se vratili.","Stanari su se vratili prije pregleda zgrade."],
 ["Dulje radno vrijeme nije privuklo dodatne kupce.","Premda je trgovina radila dulje, broj kupaca nije porastao.","Dulje radno vrijeme privuklo je dodatne kupce."],
 ["Škola je za učenike osigurala besplatan doručak.","Učenici u školi ne plaćaju jutarnji obrok.","Škola je za nastavnike osigurala besplatan doručak."],
 ["Ravnateljica je odobrila prijedlog školskog odbora.","Prijedlog koji je sastavio školski odbor dobio je ravnateljičino odobrenje.","Školski odbor odobrio je prijedlog ravnateljice."],
 ["Studenti će knjige moći preuzeti u gradskoj knjižnici.","Gradska knjižnica bit će mjesto na kojem studenti mogu preuzeti knjige.","Studenti će knjige moći vratiti u gradskoj knjižnici."],
];
const model = await ucitajLabse(undefined,{manjaMemorija:true});
const tekstovi = [...new Set(skup.flat().flatMap(t => [t,ujednaci(t)]))];
const v = await model.vektori(tekstovi);
const mapa = new Map(tekstovi.map((t,i) => [t,v[i]]));
const kos = (x:string,y:string) => mapa.get(x)!.reduce((s,n,j) => s+n*mapa.get(y)![j],0);
const redci = skup.flatMap(([izvor,isti,razlika],i) => [isti,razlika].map((upit,j) => {
  const s=kos(upit,izvor), n=kos(ujednaci(upit),ujednaci(izvor));
  return { par:i+1, isto:j===0, osnovni:s>=model.prag?"kandidat":"bez-kandidata",
    prije:kandidatParafraze(upit,izvor,s,null,model.prag), poslije:usporediSmisao(upit,izvor,s,n,model.prag) };
}));
function sazetak(kljuc:"osnovni"|"prije"|"poslije") {
  return [true,false].map(isto => {
    const red = redci.filter(r=>r.isto===isto);
    return {isto, ukupno:red.length, kandidati:red.filter(r=>r[kljuc]==="kandidat").length,
      pregled:red.filter(r=>r[kljuc].startsWith("pregled-")).length, bez:red.filter(r=>r[kljuc]==="bez-kandidata").length};
  });
}
console.log(JSON.stringify({model:model.oznaka,prag:model.prag,osnovni:sazetak("osnovni"),prije:sazetak("prije"),
  poslije:sazetak("poslije"),redci,granice:"Sintetički parovi, bez traženja izvora ili procjene plagiranja. Pregled nije automatski nalaz."},null,2));
