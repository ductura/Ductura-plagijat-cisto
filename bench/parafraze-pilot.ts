// node bench/parafraze-pilot.ts [--kontrola | --provjera]. Zahtijeva već instalirani LaBSE. Bez mreže.
// Izmišljeni primjeri za razvoj. Ne mijenjaju ni prag ni izvještaj aplikacije.
import assert from "node:assert/strict";
import { imaModel, ucitajLabse } from "../src/model-labse.ts";
import { receniceZaUsporedbu, vektoriRecenica, type Vektor } from "../src/znacenje.ts";
import { kandidatParafraze, pregledUdjela } from "../src/kandidati-parafraze.ts";

import * as provjera from "./parafraze-provjera.ts";
import { prikazPregleda } from "../src/razlike-tvrdnji.ts";
import * as kontrola from "./parafraze-kontrola.ts";
const razvojniIzvori = [
  ["vlak", "Uvođenje noćne linije vlakom između dvaju gradova smanjilo je broj putnika na jutarnjim autobusima za petinu."],
  ["voda", "Zamjenom starih cijevi gradski je vodovod smanjio gubitke vode za 24 posto tijekom zime."],
  ["svjetlo", "Ugradnjom senzora u školskim hodnicima troškovi rasvjete pali su za 18 posto."],
  ["more", "After the port closed to motorboats, researchers recorded twice as many dolphins near the island during the summer."],
  ["knjige", "Produženje radnog vremena knjižnice povećalo je broj posudbi među zaposlenim studentima."],
  ["ptice", "Istraživači su nakon zatvaranja skijališta na planini zabilježili povratak rijetkih ptica."],
  ["sunce", "Solar panels on public buildings supplied 35 percent of the town's electricity in July."],
  ["skola", "Grad je odgodio obnovu školske knjižnice zbog neočekivanog rasta troškova materijala."],
  ["promet", "Grad planira uvesti više jutarnjih autobusa zbog rasta broja putnika na prigradskim linijama."],
  ["cijevi", "Pregledom cijevi u gradskoj mreži utvrđena su mjesta na kojima voda istječe."],
] as const;
const razvojniUpiti: [string, string | null, string][] = [
  ["parafraza","vlak","Otkad građani mogu putovati željeznicom noću, jutarnje autobusne polaske na istoj relaciji koristi dvadeset posto manje ljudi."],
  ["parafraza","voda","Zimski gubici vode u gradu pali su za 24 % nakon što su dotrajale cijevi zamijenjene novima."],
  ["parafraza","svjetlo","Škola nakon postavljanja senzora u hodnike za rasvjetu izdvaja 18 % manje novca."],
  ["parafraza","knjige","Otkad je knjižnica dulje otvorena, studenti koji rade češće posuđuju knjige."],
  ["parafraza","ptice","Znanstvenici su primijetili da su se rijetke ptice vratile na planinu kad je skijalište prestalo raditi."],
  ["parafraza","skola","Neočekivano poskupljenje materijala navelo je grad da pomakne početak radova na obnovi školske knjižnice."],
  ["prijevod","more","Nakon zabrane ulaska motornih čamaca u luku istraživači su ljeti u blizini otoka zabilježili dvostruko više dupina."],
  ["prijevod","sunce","Solarne ploče na javnim zgradama u srpnju su osigurale 35 posto električne energije za grad."],
  ["broj",null,"Zamjenom starih cijevi gradski je vodovod smanjio gubitke vode za 42 posto tijekom zime."],
  ["broj",null,"Ugradnjom senzora u školskim hodnicima troškovi rasvjete pali su za 8 posto."],
  ["broj",null,"Solarne ploče na javnim zgradama u srpnju su osigurale 53 posto električne energije za grad."],
  ["negacija",null,"Produženje radnog vremena knjižnice nije povećalo broj posudbi među zaposlenim studentima."],
  ["negacija",null,"Istraživači nakon zatvaranja skijališta na planini nisu zabilježili povratak rijetkih ptica."],
  ["negacija",null,"Grad nije odgodio obnovu školske knjižnice zbog neočekivanog rasta troškova materijala."],
  ["ista-tema",null,"Gradski je vodovod tijekom zime povećao broj pregleda dotrajalih cijevi kako bi spriječio gubitke vode."],
  ["ista-tema",null,"Studenti sve češće traže da knjižnica produži radno vrijeme tijekom ljetnih ispitnih rokova."],
  ["ista-tema",null,"Ravnatelji razmatraju ugradnju senzora za rasvjetu u školskim hodnicima kako bi smanjili potrošnju."],
  ["ista-tema",null,"Uvođenje noćnog vlaka između dvaju gradova potaknulo je raspravu o ukidanju jutarnjih autobusa."],
  ["smjer",null,"Ugradnjom senzora u školskim hodnicima troškovi rasvjete porasli su za 18 posto."],
  ["smjer",null,"Produženje radnog vremena knjižnice smanjilo je broj posudbi među zaposlenim studentima."],
];

const modovi = process.argv.slice(2);
if (modovi.length > 1 || modovi.some(m => !["--kontrola", "--provjera"].includes(m)))
  throw Error("Odaberite jedan skup: bez argumenta, --kontrola ili --provjera.");
const skup = modovi[0] === "--provjera" ? "provjera" : modovi[0] === "--kontrola" ? "kontrola" : "razvoj";
const {zbirka, upiti} = skup === "provjera" ? provjera : skup === "kontrola" ? kontrola :
  {zbirka: razvojniIzvori, upiti: razvojniUpiti};
if (!imaModel()) throw Error("Potreban je lokalni LaBSE. Mjerenje nije provedeno.");
const model = await ucitajLabse();
const recenice = [...zbirka.map(x => x[1]), ...upiti.map(x => x[2])].map(t => {
  const r = receniceZaUsporedbu(t);
  assert.equal(r.length, 1);
  return r[0];
});
const v = await vektoriRecenica(model, recenice);
assert.equal(v.length, recenice.length, "Filtrirana je rečenica iz pilota.");
const fp = v.map(x => x.vektor);

// Simulira zaokruživanje vektora u INT8 s jednom skalom po vektoru.
// Rezultati se mjere nakon normalizacije. Ne mjeri pohranu ni HNSW.
function int8(x: Vektor) {
  const skala = Math.max(...x.map(Math.abs)) / 127;
  assert.ok(skala > 0 && Number.isFinite(skala));
  const q = Int8Array.from(x, t => Math.round(t / skala));
  const norma = Math.hypot(...q);
  return Array.from(q, t => t / norma);
}
function izmjeri(vektori: Vektor[]) {
  const redci = upiti.map(([tip, ocekuje, tekst], i) => {
    const upit = vektori[zbirka.length + i];
    const [a,b] = zbirka.map(([id,izvor], j) => ({
      id, izvor, s: vektori[j].reduce((z,x,k) => z+x*upit[k],0),
    })).sort((x,y) => y.s-x.s);
    const odluka = kandidatParafraze(tekst, a.izvor, a.s, b.s, model.prag);
    const dodatniPregledUdjela = odluka === "bez-kandidata" && pregledUdjela(tekst, a.izvor, a.s, b.s);
    const prikaz = odluka.startsWith("pregled-") || dodatniPregledUdjela
      ? prikazPregleda(tekst, a.izvor, odluka).nacin : null;
    return { tip, ocekuje, prikaz, dodatniPregledUdjela, prvi: a.id, osnovni: a.s >= model.prag, odluka,
      pokus: odluka === "kandidat" || odluka === "dodatni-kandidat" };
  });
  const sazmi = (metoda: "osnovni" | "pokus") => ({
    tocniIzvori: redci.filter(r => r[metoda] && r.ocekuje === r.prvi).length,
    pogresniIzvori: redci.filter(r => r[metoda] && r.ocekuje && r.ocekuje !== r.prvi).length,
    lazneOznake: redci.filter(r => r[metoda] && !r.ocekuje).length,
    dodatniPreglediUdjela: metoda === "pokus" ? redci.filter(r => r.dodatniPregledUdjela).length : 0,
    puneUsporedbe: metoda === "pokus" ? redci.filter(r => r.prikaz === "usporedba").length : 0,
    istaknuteRazlike: metoda === "pokus" ? redci.filter(r => r.prikaz === "istaknuta-razlika").length : 0,
    zaPregled: metoda === "pokus" ? redci.filter(r => r.odluka.startsWith("pregled-")).length : 0,
  });
  const pokus = sazmi("pokus");
  assert.equal(pokus.istaknuteRazlike + pokus.puneUsporedbe, pokus.zaPregled + pokus.dodatniPreglediUdjela);
  return { osnovni: sazmi("osnovni"), pokus, redci };
}
const puni = izmjeri(fp), sazet = izmjeri(fp.map(int8));
console.log(JSON.stringify({
  skup, model: model.oznaka, prag: model.prag, izvori: zbirka.length,
  pozitivni: upiti.filter(x => x[1]).length, negativni: upiti.filter(x => !x[1]).length,
  fp32: puni, int8: { osnovni: sazet.osnovni, pokus: sazet.pokus,
    promjene: puni.redci.filter((r,i) => JSON.stringify(r) !== JSON.stringify(sazet.redci[i])).length },
  granice: "Mali razvojni skup. Mjeri se prvi izvor uz iscrpnu pretragu. Ručni pregled je zaseban ishod, a ne potvrda da su tvrdnje različite. Istaknuta razlika i dalje traži ljudski pregled. Ne mjeri vrijeme pregleda, leksičku provjeru ni plagijat.",
}, null, 2));
