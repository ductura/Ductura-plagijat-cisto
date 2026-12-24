import { test } from "node:test";
import assert from "node:assert/strict";
import {
  usporediPriloge, otisakSlike, usporediOtiskeSlika, parsirajTablicu,
  parsirajBroj, tezinaVrijednosti, vrijednostiIzTeksta,
  tekstIzvjestajaPriloga, GRANICE_PRILOGA,
} from "../src/slike-tablice-podaci.ts";

function grafikon(vrijednosti: number[], siva = 90): number[][] {
  const w = 160, h = 120;
  const s = Array.from({ length: h }, () => new Array(w).fill(245));
  const pravokutnik = (x: number, y: number, pw: number, ph: number, g: number) => {
    for (let yy = y; yy < y + ph; yy++) {
      for (let xx = x; xx < x + pw; xx++) s[yy][xx] = g;
    }
  };
  pravokutnik(30, 6, 100, 7, 60);
  pravokutnik(24, 20, 2, 84, 40);
  pravokutnik(24, 102, 128, 2, 40);
  const najveca = Math.max(...vrijednosti);
  const sirina = Math.floor(120 / vrijednosti.length);
  vrijednosti.forEach((v, i) => {
    const visina = Math.round((v / najveca) * 78);
    pravokutnik(30 + i * sirina, 102 - visina, sirina - 6, visina, siva);
  });
  return s;
}

const VRIJEDNOSTI = [85.71, 20.83, 13.37, 94.92, 28.89, 95.95];
const UDIO = [12.3, 8.4, 21.7, 5.9, 17.2, 9.6];
const GRADOVI = ["Zagreb", "Split", "Rijeka", "Osijek", "Zadar", "Pula"];

const tablica = {
  id: "tablica 1",
  zaglavlja: ["Grad", "Posudba", "Udio (%)"],
  redci: GRADOVI.map((g, i) => [g, VRIJEDNOSTI[i].toFixed(2).replace(".", ","), UDIO[i].toFixed(1).replace(".", ",")]),
};

test("parsirajBroj: hrvatski i engleski zapis", () => {
  assert.equal(parsirajBroj("1.234,56")?.vrijednost, 1234.56);
  assert.equal(parsirajBroj("1,234.56")?.vrijednost, 1234.56);
  assert.equal(parsirajBroj("12,5 %")?.vrijednost, 12.5);
  assert.equal(parsirajBroj("0.123")?.vrijednost, 0.123);
  assert.equal(parsirajBroj("0,123")?.vrijednost, 0.123);
  assert.equal(parsirajBroj("bez broja"), null);
});

test("tezina vrijednosti: uobicajene slabo, prepoznatljive jako", () => {
  assert.ok(tezinaVrijednosti(2024, 0) < 0.1);
  assert.ok(tezinaVrijednosti(5, 0) < 0.2);
  assert.ok(tezinaVrijednosti(85.71, 2) >= 0.9);
});

test("parsirajTablicu: markdown i TSV", () => {
  const md = parsirajTablicu("| Grad | Udio |\n|---|---|\n| Zagreb | 12,3 |\n| Split | 8,4 |");
  assert.deepEqual(md.zaglavlja, ["Grad", "Udio"]);
  assert.equal(md.redci.length, 2);
  const tsv = parsirajTablicu("Grad\tUdio\nZagreb\t12,3\nSplit\t8,4");
  assert.deepEqual(tsv.zaglavlja, ["Grad", "Udio"]);
});

test("ista slika nakon promjene velicine i kontrasta: jak otisak", () => {
  const izvorna = grafikon(VRIJEDNOSTI);
  const manja = izvorna.filter((_, y) => y % 2 === 0)
    .map((red) => red.filter((_, x) => x % 2 === 0)
      .map((v) => Math.max(0, Math.min(255, Math.round((v - 128) * 1.3 + 140)))));
  const izvjestaj = usporediPriloge(
    { slike: [{ id: "slika 1", sivi: izvorna }] },
    { slike: [{ id: "slika 1", sivi: manja }] });
  assert.ok(izvjestaj.jakiSignali.includes("slika-otisak"));
  // Sam otisak nikad nije visoka razina.
  assert.equal(izvjestaj.razina, "srednja");
});

test("inverzna slika prepoznaje se", () => {
  const izvorna = grafikon(VRIJEDNOSTI);
  const inverzna = izvorna.map((red) => red.map((v) => 255 - v));
  const usporedba = usporediOtiskeSlika(otisakSlike(izvorna), otisakSlike(inverzna));
  assert.ok(usporedba.inverzna);
  assert.ok(usporedba.udaljenost <= 6);
});

test("razliciti grafikon istog predloska nije visoka razina", () => {
  const izvjestaj = usporediPriloge(
    { slike: [{ id: "slika 1", sivi: grafikon(VRIJEDNOSTI), oznake: "knjiznice posudba Zagreb Split Rijeka Osijek Zadar Pula" }] },
    { slike: [{ id: "slika 1", sivi: grafikon([12.4, 77.9, 44.1, 9.8, 63.5, 31.2]), oznake: "knjiznice posudba Zagreb Split Rijeka Osijek Zadar Pula" }] });
  assert.notEqual(izvjestaj.razina, "visoka");
});

test("precrtan grafikon: oznake i brojevi nose signal bez piksela", () => {
  const oznake = `knjiznice posudba ${GRADOVI.join(" ")} ${VRIJEDNOSTI.join(" ")}`;
  const izvjestaj = usporediPriloge(
    { slike: [{ id: "slika 1", sivi: grafikon(VRIJEDNOSTI), oznake }] },
    { slike: [{ id: "slika 1", sivi: grafikon([50, 50, 50, 50, 50, 50], 140), oznake }] });
  assert.ok(izvjestaj.jakiSignali.includes("slika-oznake"));
});

test("tablica premjestena, nova zaglavlja, zaokruzena: visoka", () => {
  const prepisana = {
    id: "tablica 1",
    zaglavlja: ["Mjesto", "Vrijednost", "Postotak"],
    redci: [...GRADOVI].reverse().map((g) => {
      const i = GRADOVI.indexOf(g);
      return [g, VRIJEDNOSTI[i].toFixed(1).replace(".", ","), UDIO[i].toFixed(1).replace(".", ",")];
    }),
  };
  const izvjestaj = usporediPriloge({ tablice: [tablica] }, { tablice: [prepisana] });
  assert.ok(izvjestaj.jakiSignali.includes("tablica-vrijednosti"));
  assert.equal(izvjestaj.razina, "visoka");
});

test("tablica promjena jedinice po stupcu: visoka", () => {
  const prepisana = {
    id: "tablica 1",
    zaglavlja: ["City", "Value", "Share"],
    redci: GRADOVI.map((g, i) => [g, (VRIJEDNOSTI[i] / 1000).toFixed(4), (UDIO[i] / 100).toFixed(3)]),
  };
  const izvjestaj = usporediPriloge({ tablice: [tablica] }, { tablice: [prepisana] });
  assert.ok(izvjestaj.jakiSignali.includes("tablica-vrijednosti"));
  assert.equal(izvjestaj.razina, "visoka");
});

test("razlicita tablica istog oblika nije visoka", () => {
  const druga = {
    id: "tablica 1",
    zaglavlja: tablica.zaglavlja,
    redci: GRADOVI.map((g, i) => [g, (31.17 + i * 7.31).toFixed(2), (4.2 + i * 2.9).toFixed(1)]),
  };
  const izvjestaj = usporediPriloge({ tablice: [tablica] }, { tablice: [druga] });
  assert.notEqual(izvjestaj.razina, "visoka");
  assert.ok(!izvjestaj.jakiSignali.includes("tablica-vrijednosti"));
});

test("isti citirani javni izvor iskljucuje tablicu", () => {
  const javna = { ...tablica, izvor: "Drzavni zavod za statistiku 2025", vrstaIzvora: "citirana" as const };
  const izvjestaj = usporediPriloge({ tablice: [javna] }, { tablice: [{ ...javna }] });
  assert.equal(izvjestaj.razina, "niska");
  assert.ok(izvjestaj.iskljuceno.some((i) => i.includes("citirani izvor")));
});

test("dopustena slika iskljucuje se po otisku", () => {
  const logotip = grafikon([40, 40, 40]);
  const aHash = otisakSlike(logotip).varijante[0].aHash;
  const izvjestaj = usporediPriloge(
    { slike: [{ id: "logotip", sivi: logotip }] },
    { slike: [{ id: "logotip", sivi: logotip }] },
    { dopusteneSlike: [aHash] });
  assert.equal(izvjestaj.razina, "niska");
  assert.ok(izvjestaj.iskljuceno.some((i) => i.includes("dopustena slika")));
});

test("podaci u tekstu: iste brojke drugom recenicom", () => {
  const tekstA = "Srednja vrijednost je 3,47, devijacija 0,82, pouzdanost 0,91, " +
    "najveci udio 85,71, zatim 20,83 i 13,37, razlika 4,6 postotnih bodova.";
  const tekstB = "Mean was 3.47 with deviation 0.82 and reliability 0.91; " +
    "the leading share reached 85.71, followed by 20.83 and 13.37, gap 4.6 points.";
  const izvjestaj = usporediPriloge({ tekst: tekstA }, { tekst: tekstB });
  assert.ok(izvjestaj.jakiSignali.includes("podaci-nizovi"));
  assert.equal(izvjestaj.razina, "visoka");
});

test("vrijednosti iz teksta: godine i brojevi slika ne nose tezinu", () => {
  const vrijednosti = vrijednostiIzTeksta(
    "U 2024. godini, slika 3 i tablica 2, udio je 12,47 posto.");
  const jake = vrijednosti.filter((v) => v.tezina >= 0.7);
  assert.equal(jake.length, 1);
  assert.equal(jake[0].v, 12.47);
});

test("bez deklaracije izvora je nalaz, ne bodovi", () => {
  const izvjestaj = usporediPriloge(
    { slike: [{ id: "slika 1", sivi: grafikon(VRIJEDNOSTI) }] },
    { slike: [{ id: "slika 1", sivi: grafikon([10, 90, 30, 70, 20, 60]) }] });
  assert.deepEqual(izvjestaj.bezIzvora.prvi, ["slika 1"]);
  assert.deepEqual(izvjestaj.bezIzvora.drugi, ["slika 1"]);
});

test("bez priloga: niska znaci signal nije dostupan", () => {
  const izvjestaj = usporediPriloge({}, {});
  assert.equal(izvjestaj.razina, "niska");
  assert.equal(izvjestaj.dovoljnoPriloga, false);
  assert.match(izvjestaj.napomena, /nije dostupan/);
});

test("ravna slika se ne boduje", () => {
  const ravna = Array.from({ length: 40 }, () => new Array(40).fill(240));
  const izvjestaj = usporediPriloge(
    { slike: [{ id: "slika 1", sivi: ravna }] },
    { slike: [{ id: "slika 1", sivi: ravna }] });
  assert.equal(izvjestaj.signali[0].dostupan, false);
});

test("tekst izvjestaja i granice bez ocjene krivnje", () => {
  const izvjestaj = usporediPriloge({ tablice: [tablica] }, { tablice: [tablica] });
  const tekst = tekstIzvjestajaPriloga(izvjestaj);
  assert.match(tekst, /nije ocjena krivnje/);
  assert.ok(GRANICE_PRILOGA.length >= 5);
});
