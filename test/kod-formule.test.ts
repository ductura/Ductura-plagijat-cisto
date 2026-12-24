import { test } from "node:test";
import assert from "node:assert/strict";
import {
  usporediKodFormule, kanonskiZapisFormule2, normaliziraniTokeniKoda,
  tekstIzvjestajaKodaFormula,
} from "../src/kod-formule.ts";

const IZVOR_KOD = `
function ocjena(bodovi, prag) {
  let zbroj = 0; let prolaz = 0;
  for (let i = 0; i < bodovi.length; i++) {
    zbroj += bodovi[i] * 0.37;
    if (bodovi[i] >= prag) { prolaz++; }
    else if (bodovi[i] > 17) { zbroj += 2.5; }
  }
  const prosjek = zbroj / bodovi.length;
  if (prosjek > 42.5) { return "izvrstan " + prolaz; }
  return "redovan " + prolaz;
}
function najslabiji(bodovi) {
  let m = bodovi[0]; let idx = 0;
  for (let i = 1; i < bodovi.length; i++) {
    if (bodovi[i] < m) { m = bodovi[i]; idx = i; }
  }
  return idx;
}`;

test("preimenovan kod s premjestenim funkcijama je visoka razina", () => {
  const rad = `
function najmanji(vrijednosti) { let vrh = vrijednosti[0]; let mjesto = 0;
  for (let k = 1; k < vrijednosti.length; k++) {
    if (vrijednosti[k] < vrh) { vrh = vrijednosti[k]; mjesto = k; } }
  return mjesto; }
// moj komentar
function rezultat(podaci, granica) {
  let ukupno = 0; let prosli = 0;
  for (let j = 0; j < podaci.length; j++) {
    ukupno += podaci[j] * 0.37;
    if (podaci[j] >= granica) { prosli += 1; }
    else if (podaci[j] > 17) { ukupno += 2.5; }
  }
  const sredina = ukupno / podaci.length;
  if (sredina > 42.5) { return "izvrstan " + prosli; }
  return "redovan " + prosli;
}`;
  const u = usporediKodFormule({ kod: IZVOR_KOD }, { kod: rad });
  assert.equal(u.razina, "visoka");
  assert.ok(u.jakiSignali.length >= 2, u.jakiSignali.join(","));
});

test("drugi algoritam istog zadatka je niska razina", () => {
  const rad = `
function ocjena(bodovi, prag) {
  const prolaz = bodovi.filter((b) => b >= prag).length;
  const ponder = bodovi.reduce((s, b) => s + b, 0) / bodovi.length;
  return (ponder > 60 ? "izvrstan " : "redovan ") + prolaz;
}
function najslabiji(bodovi) {
  return bodovi.indexOf(Math.min(...bodovi));
}`;
  const u = usporediKodFormule({ kod: IZVOR_KOD }, { kod: rad });
  assert.equal(u.razina, "niska", JSON.stringify(u.signali));
});

test("Python oblik istog rjesenja ostaje blizak", () => {
  const py = `
def ocjena(bodovi, prag):
    zbroj = 0
    prolaz = 0
    for i in range(len(bodovi)):
        zbroj += bodovi[i] * 0.37
        if bodovi[i] >= prag:
            prolaz += 1
        elif bodovi[i] > 17:
            zbroj += 2.5
    prosjek = zbroj / len(bodovi)
    if prosjek > 42.5:
        return "izvrstan " + str(prolaz)
    return "redovan " + str(prolaz)

def najslabiji(bodovi):
    m = bodovi[0]
    idx = 0
    for i in range(1, len(bodovi)):
        if bodovi[i] < m:
            m = bodovi[i]
            idx = i
    return idx
`;
  const u = usporediKodFormule({ kod: IZVOR_KOD }, { kod: py });
  assert.equal(u.razina, "visoka", JSON.stringify(u.signali));
});

test("ekvivalentne konstrukcije daju iste tokene", () => {
  const a = normaliziraniTokeniKoda(
    "function f(xs) { let s = 0; for (const x of xs) { s++; } return s; }");
  const b = normaliziraniTokeniKoda(
    "def g(ys):\n    t = 0\n    for y in ys:\n        t += 1\n    return t\n");
  assert.deepEqual(a, b);
});

test("predlozak zadatka iskljucuje zajednicki pocetni kod", () => {
  const predlozak = `
function ucitaj() {
  const podaci = [12.5, 7.25, 31.75, 9.5, 44.25];
  const prag = 17.5;
  console.log("pocetak obrade podataka kolegija");
  return { podaci, prag };
}
function ispisi(rezultat) {
  console.log("rezultat obrade je " + rezultat);
  if (rezultat > 42.5) { console.log("iznad praga kolegija"); }
  else { console.log("ispod praga kolegija"); }
  return rezultat;
}`;
  const prvi = predlozak + `
function obrada(podaci, prag) {
  let zbroj = 0;
  for (let i = 0; i < podaci.length; i++) {
    if (podaci[i] > prag) { zbroj += podaci[i] * 0.37; }
  }
  return zbroj;
}`;
  const drugi = predlozak + `
function obrada(podaci, prag) {
  return podaci.filter((x) => x > prag)
    .reduce((s, x) => s + x * 0.37, 0);
}`;
  const bezPredloska = usporediKodFormule({ kod: prvi }, { kod: drugi });
  const sPredloskom = usporediKodFormule(
    { kod: prvi }, { kod: drugi }, { predlozakKod: predlozak });
  assert.equal(sPredloskom.razina, "niska",
    JSON.stringify(sPredloskom.signali));
  assert.ok(sPredloskom.ukupnaOcjena < bezPredloska.ukupnaOcjena);
  assert.ok(sPredloskom.iskljuceno.some((x) => x.includes("predlozak")));
});

test("kratak isjecak koda ne nosi signal", () => {
  const u = usporediKodFormule(
    { kod: "let a = 1; let b = a + 2;" },
    { kod: "let x = 1; let y = x + 2;" });
  assert.equal(u.razina, "niska");
  assert.equal(u.dovoljnoPodataka, false);
});

test("ekvivalentni zapisi formula daju isti kanonski zapis", () => {
  assert.equal(kanonskiZapisFormule2("(a+b)^2"),
    kanonskiZapisFormule2("a^2 + 2*a*b + b*b"));
  assert.equal(kanonskiZapisFormule2("\\frac{x}{2}"),
    kanonskiZapisFormule2("0,5 x"));
  assert.equal(kanonskiZapisFormule2("\\sqrt{x}"),
    kanonskiZapisFormule2("x^(1/2)"));
  assert.equal(kanonskiZapisFormule2("y = k \\cdot x + l"),
    kanonskiZapisFormule2("l + x*k = y"));
  assert.equal(kanonskiZapisFormule2("E = m c²", true),
    kanonskiZapisFormule2("Q = a b^2", true));
  assert.notEqual(kanonskiZapisFormule2("a^2 + b^2 = c^2", true),
    kanonskiZapisFormule2("a^2 - b^2 = c^2", true));
});

const IZVODJENJE = {
  formule: [
    "v = v0 + 9.81 * t",
    "s = v0 * t + 0.5 * 9.81 * t^2",
    "E = 0.5 * m * v^2 + m * 9.81 * h",
    "T = 2 * pi * sqrt(l / 9.81)",
  ],
};

test("prepisano izvodjenje s drugim oznakama je visoka razina", () => {
  const rad = {
    formule: [
      "u = u0 + t * 9,81",
      "x = t*u0 + 9.81*t*t/2",
      "W = m*9.81*h + (m*u*u)/2",
      "P = 2*pi*sqrt(L/9.81)",
    ],
  };
  const u = usporediKodFormule(IZVODJENJE, rad);
  assert.equal(u.razina, "visoka", JSON.stringify(u.signali));
  assert.ok(u.jakiSignali.includes("formule-slijed"));
  assert.ok(u.jakiSignali.length >= 2);
});

test("drugo izvodjenje iste teme je niska razina", () => {
  const rad = {
    formule: [
      "a = F / m",
      "v = sqrt(v0^2 + 2 * a * s)",
      "p = m * v",
      "I = F * t",
      "W = F * s * cos(phi)",
    ],
  };
  const u = usporediKodFormule(IZVODJENJE, rad);
  assert.equal(u.razina, "niska", JSON.stringify(u.signali));
});

test("jedna poznata formula nije signal", () => {
  const u = usporediKodFormule(
    { formule: ["E = m * c^2"] }, { formule: ["E = m c²"] });
  assert.equal(u.razina, "niska");
  assert.equal(u.jakiSignali.length, 0);
});

test("zadane formule predloska izlaze iz bodovanja", () => {
  const rad = {
    formule: [...IZVODJENJE.formule, "R = U / I"],
  };
  const u = usporediKodFormule(IZVODJENJE, rad, {
    predlozakFormule: IZVODJENJE.formule,
  });
  assert.equal(u.razina, "niska", JSON.stringify(u.signali));
  assert.ok(u.iskljuceno.some((x) => x.includes("predlozak formula")));
});

test("kod i formule iz teksta rada", () => {
  const tekst = (kod: string, formule: string) =>
    `Uvod u zadatak.\n\n\`\`\`js\n${kod}\n\`\`\`\n\nIzvodjenje: ${formule}\n`;
  const a = tekst(IZVOR_KOD,
    "$v = v0 + 9.81 t$ zatim $s = v0 t + 0.5 * 9.81 t^2$ i $E = 0.5 m v^2 + m 9.81 h$ i $T = 2 pi sqrt(l/9.81)$");
  const b = tekst(IZVOR_KOD.replaceAll("bodovi", "podaci"),
    "$u = u0 + 9,81 t$ zatim $x = u0 t + 9.81 t^2/2$ i $W = 0.5 m u^2 + m 9.81 h$ i $P = 2 pi sqrt(L/9.81)$");
  const u = usporediKodFormule({ tekst: a }, { tekst: b });
  assert.equal(u.razina, "visoka", JSON.stringify(u.signali));
});

test("izvjestaj nema ocjenu krivnje ni AI postotak", () => {
  const u = usporediKodFormule({ kod: IZVOR_KOD }, { kod: IZVOR_KOD });
  const tekst = tekstIzvjestajaKodaFormula(u);
  assert.ok(tekst.includes("nije ocjena krivnje"));
  assert.ok(!/AI.*postotak|kriv.*\d+\s*posto/.test(tekst));
  assert.ok(u.granice.length >= 5);
});

test("konstante iz zadatka same ne dizu razinu", () => {
  // Isti popusti i prag iz teksta zadatka, drugi algoritam.
  const izvor = `
function ukupno(stavke) {
  let zbroj = 0;
  for (let i = 0; i < stavke.length; i++) {
    let cijena = stavke[i].cijena * stavke[i].kolicina;
    if (stavke[i].kolicina >= 10) { cijena *= 0.92; }
    else if (stavke[i].kolicina >= 5) { cijena *= 0.97; }
    zbroj += cijena;
  }
  if (zbroj > 499.99) { zbroj -= 25.5; }
  return zbroj;
}`;
  const rad = `
function ukupno(stavke) {
  const zbroj = stavke
    .map((s) => s.cijena * s.kolicina *
      (s.kolicina >= 10 ? 0.92 : s.kolicina >= 5 ? 0.97 : 1))
    .reduce((a, b) => a + b, 0);
  return zbroj > 499.99 ? zbroj - 25.5 : zbroj;
}`;
  const u = usporediKodFormule({ kod: izvor }, { kod: rad });
  assert.equal(u.razina, "niska", JSON.stringify(u.signali));
});
