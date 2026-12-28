import test from "node:test";
import assert from "node:assert/strict";
import { ujednaci, usporediSmisao } from "../bench/hr-smisao.ts";

test("normalizacija se primjenjuje na oznake udjela, bez uklanjanja negacije", () => {
  assert.equal(ujednaci("Svaka peta kuća nije osigurana."),"20 posto kuća nije osigurana.");
  assert.equal(ujednaci("Trošak je pao za jednu četvrtinu."),"Trošak je pao za 25 posto.");
  assert.equal(ujednaci("Udio je 2,5 %."),"Udio je 2,5 posto.");
  assert.equal(ujednaci("Udio je pao za stotinu jedinica."),"Udio je pao za stotinu jedinica.");
  assert.equal(ujednaci("Minimalno 7 glasova."),"najmanje 7 glasova.");
});

test("obrat obveze, iznosa, granice i uvjetnosti izdvaja se u oba smjera", () => {
  for (const [a,b,razlog] of [
    ["Članovi moraju dati izjavu.","Članovi smiju dati izjavu.","modalnosti"],
    ["Most bi mogao biti otvoren.","Most je otvoren.","modalnosti"],
    ["Udio je pao za 7 %.","Udio je pao na 7 %.","granice"],
    ["Dopušteno je najviše 8 putnika.","Dopušteno je barem 8 putnika.","granice"],
    ["Izlaz se otvara samo ako postoji dozvola.","Izlaz se otvara ako postoji dozvola.","uvjetnosti"],
    ["Svaki drugi korisnik radi na daljinu.","Svaki peti korisnik radi na daljinu.","brojeva"],
  ]) for (const [x,y] of [[a,b],[b,a]]) assert.equal(usporediSmisao(x,y,.95,.95,.8),"pregled-"+razlog);
});

test("slab par nema nalaz, druga formulacija ne poništava postojeći pregled", () => {
  assert.equal(usporediSmisao("Odbor planira sastanak.","More je mirno.",.35,.4,.8),"bez-kandidata");
  assert.equal(usporediSmisao("Cijena se povećala za 8 %.","Cijena se povećala za 9 %.",.94,.34,.8),"pregled-brojeva");
  assert.equal(usporediSmisao("Prosjek se povećao za četvrtinu.","Prosjek se povećao za 25 posto.",.71,.89,.8),"kandidat");
  assert.equal(usporediSmisao("Zahtjev podnose jedino ako je hitno.","Zahtjev podnose samo ako je hitno.",.93,.94,.8),"kandidat");
});

test("učestalost i dio jedinice vremena, mase ili duljine ne pretvaraju se u postotak", () => {
  for (const t of ["svaki drugi dan", "za četvrtinu sata", "Svake godine trči svaki četvrti tjedan.",
    "Usporedba se ponavlja svaku drugu minutu.", "Svaka druga sekunda je važna.",
    "Vraća se za jednu polovinu mjeseca.", "Razlika je za petinu kilograma veća.",
    "Mjeri se svaki drugi put.", "Pomak za desetinu metra."]) assert.equal(ujednaci(t),t);
  assert.equal(ujednaci("Svaki peti putnik presjeda."),"20 posto putnik presjeda.");
  assert.equal(ujednaci("Cijena se povećala za četvrtinu."),"Cijena se povećala za 25 posto.");
});
