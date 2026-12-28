// Node 24: node bench/podudarnost-pilot.ts [--labse]. Bez preuzimanja i upisa u bazu.
import assert from "node:assert/strict";
import { imaModel, ucitajLabse } from "../src/model-labse.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji, VERZIJA_PROVJERE } from "../src/provjera.ts";
import { receniceZaUsporedbu, vektoriRecenica, type Vektor } from "../src/znacenje.ts";

const skola = "Istraživači su analizirali potrošnju energije u školama tijekom zimskih mjeseci i usporedili rezultate s podacima iz prethodne godine kada su temperature bile znatno niže od prosjeka.";
const izvori = [
  { id: "skola", tekst: skola },
  { id: "more", tekst: "After the port closed to motorboats, researchers recorded twice as many dolphins near the island during the summer." },
  { id: "vlak", tekst: "Uvođenje noćne linije vlakom između dvaju gradova smanjilo je broj putnika na jutarnjim autobusima za petinu." },
];
const primjeri = [
  { tip: "prijepis", id: "skola", tekst: skola },
  { tip: "citat", id: "skola", tekst: "„" + skola.slice(0, -1) + "” (Horvat, 2024)." },
  { tip: "male-izmjene", id: "skola", tekst: "Istraživač je analizirao potrošnju energije u školi tijekom zimskih mjeseci i usporedio rezultate s podacima iz prošle godine kada su temperature bile osjetno niže od prosjeka." },
  { tip: "parafraza", id: "vlak", tekst: "Otkad građani mogu putovati željeznicom noću, jutarnje autobusne polaske na istoj relaciji koristi dvadeset posto manje ljudi." },
  { tip: "prijevod", id: "more", tekst: "Nakon zabrane ulaska motornih čamaca u luku istraživači su ljeti u blizini otoka zabilježili dvostruko više dupina." },
  { tip: "ista-tema", id: null, tekst: "Škole koje imaju solarne panele prikazuju dnevnu potrošnju energije na zaslonima u hodnicima." },
  { tip: "druga-tema", id: null, tekst: "Gradska knjižnica organizirala je u travnju radionicu ručnog uveza knjiga za umirovljenike." },
];
const zbirka = new ZbirkaUMemoriji(izvori.map(x => ({ ...x, vrsta: "izvor" })));
const provjeri = () => primjeri.map(p => provjeriPodudarnost(p.tekst, zbirka));
const nalazi = provjeri();
const trajanja = Array.from({ length: 50 }, () => {
  const start = performance.now();
  const rezultat = provjeri();
  const ms = performance.now() - start;
  assert.deepEqual(rezultat, nalazi);
  return ms;
}).sort((a,b) => a-b);
const redci = primjeri.map(({tip, id}, i) => {
  const r = nalazi[i];
  assert.equal(r.stanje, "provjeren");
  const pogodak = r.podudaranja.some(p => p.izvorId === id);
  if (tip === "prijepis") assert.ok(pogodak && r.postotak === 100);
  if (tip === "citat") assert.ok(pogodak && r.postotak === 0 && r.poKategoriji["correctly-cited"] > 0);
  return { tip, ocekivaniIzvor: id, pronadeniIzvori: [...new Set(r.podudaranja.map(p => p.izvorId))], postotak: r.postotak };
});

// Isti prag na izvornim vektorima i nakon kvantizacije. Po jedan faktor po vektoru.
function int8(v: Vektor) {
  const korak = Math.max(...v.map(Math.abs)) / 127;
  assert.ok(korak > 0 && Number.isFinite(korak));
  const q = Int8Array.from(v, x => Math.round(x / korak));
  const norma = Math.hypot(...q);
  return Array.from(q, x => x / norma);
}
async function semantika() {
  if (!process.argv.includes("--labse")) return "Nije zatražena.";
  if (!imaModel()) return "Nije provedena. LaBSE nije instaliran.";
  const model = await ucitajLabse();
  const vektori = async (tekst: string) => {
    const r = await vektoriRecenica(model, receniceZaUsporedbu(tekst));
    assert.equal(r.length, 1, "Očekuje se jedna usporediva rečenica po primjeru.");
    return r[0].vektor;
  };
  const baza = [];
  for (const x of izvori) baza.push({ id: x.id, v: await vektori(x.tekst) });
  const rezultati = [];
  for (const p of primjeri) {
    if (p.tip === "citat" || p.tip === "prijepis") continue;
    const q = await vektori(p.tekst);
    const kandidati = (f: (v: Vektor) => Vektor) => {
      const a = f(q);
      return baza.filter(({v}) => f(v).reduce((s,x,i) => s+x*a[i], 0) >= model.prag).map(x => x.id);
    };
    rezultati.push({ tip: p.tip, fp32: kandidati(v => v), int8: kandidati(int8) });
  }
  return { model: model.oznaka, prag: model.prag, rezultati };
}
console.log(JSON.stringify({
  node: process.version, verzija: VERZIJA_PROVJERE, brojIzvora: izvori.length,
  postotakRijeci: redci, lazneOznake: redci.filter(r => r.ocekivaniIzvor === null && r.pronadeniIzvori.length).length,
  cijeliSkupMs: { ponavljanja: trajanja.length, p50: trajanja[24], p95: trajanja[47] },
  lokalniModel: imaModel(), semantika: await semantika(),
  ogranicenja: [
    "Sintetički primjeri. Dvije negativne kontrole ne mjere pouzdanost na stvarnim radovima.",
    "Vrijeme pokriva samo leksičku provjeru cijelog skupa u memoriji na izgrađenom indeksu.",
    "Opcionalni LaBSE uspoređuje sve parove odabrane podskupine s izvorima izravno, bez HNSW. INT8 je simulacija učinka na rezultate.",
  ],
}, null, 2));
