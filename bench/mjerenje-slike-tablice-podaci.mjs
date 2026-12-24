// Mjerenje modula slike, tablice i podaci. Ogledni skup sastavio je
// isti autor kao modul, pa je hvatanje gornja procjena. Pravi dio
// mjerenja: tablice iz lokalnih dokumenata mape funkcije, razliciti
// dokumenti moraju ostati bez visoke razine, a preobrazba prave
// tablice (premjesteni reci, nova zaglavlja, zaokruzivanje) mora se
// vidjeti. Slike su generirane grafikoni i oblici, ne prave
// fotografije, to je granica mjerenja.
//
// Pokretanje: node bench/mjerenje-slike-tablice-podaci.mjs

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  usporediPriloge, otisakSlike, parsirajTablicu,
} from "../src/slike-tablice-podaci.ts";

const ovdje = dirname(fileURLToPath(import.meta.url));

// Deterministicki generator, isti skup pri svakom pokretanju.
let sjeme = 20261217;
const rnd = () => {
  sjeme = (sjeme * 1103515245 + 12345) % 2147483648;
  return sjeme / 2147483648;
};
const izmedu = (a, b) => a + rnd() * (b - a);
const odaberi = (niz) => niz[Math.floor(rnd() * niz.length)];

// --- generiranje slika ---

function platno(w, h, pozadina = 245) {
  return Array.from({ length: h }, () => new Array(w).fill(pozadina));
}
function pravokutnik(s, x, y, w, h, siva) {
  for (let yy = Math.max(0, y); yy < Math.min(s.length, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(s[0].length, x + w); xx++) {
      s[yy][xx] = siva;
    }
  }
}

// Stupcasti grafikon: naslov, osi, mreza, stupci po vrijednostima.
function grafikon(vrijednosti, { sivaStupca = 90, naslov = true } = {}) {
  const w = 160, h = 120;
  const s = platno(w, h);
  if (naslov) pravokutnik(s, 30, 6, 100, 7, 60);
  pravokutnik(s, 24, 20, 2, 84, 40); // os y
  pravokutnik(s, 24, 102, 128, 2, 40); // os x
  for (let i = 1; i <= 3; i++) pravokutnik(s, 24, 102 - i * 21, 128, 1, 205);
  const najveca = Math.max(...vrijednosti);
  const sirina = Math.floor(120 / vrijednosti.length);
  vrijednosti.forEach((v, i) => {
    const visina = Math.round((v / najveca) * 78);
    pravokutnik(s, 30 + i * sirina, 102 - visina, sirina - 6, visina, sivaStupca);
    pravokutnik(s, 30 + i * sirina, 107, sirina - 10, 4, 70); // oznaka osi
  });
  return s;
}

// Linijski grafikon istih podataka: drugi tip, drugi pikseli.
function linijskiGrafikon(vrijednosti) {
  const w = 160, h = 120;
  const s = platno(w, h);
  pravokutnik(s, 24, 20, 2, 84, 40);
  pravokutnik(s, 24, 102, 128, 2, 40);
  const najveca = Math.max(...vrijednosti);
  const tocke = vrijednosti.map((v, i) => [
    34 + i * (116 / (vrijednosti.length - 1)),
    102 - Math.round((v / najveca) * 78),
  ]);
  for (let i = 0; i < tocke.length - 1; i++) {
    const [x1, y1] = tocke[i], [x2, y2] = tocke[i + 1];
    for (let t = 0; t <= 30; t++) {
      const x = Math.round(x1 + (x2 - x1) * t / 30);
      const y = Math.round(y1 + (y2 - y1) * t / 30);
      pravokutnik(s, x - 1, y - 1, 3, 3, 80);
    }
  }
  return s;
}

// Slika oblika, kao shema ili fotografija u sivom: krugovi i pruge.
function oblici(parametri) {
  const s = platno(140, 110, 235);
  for (const p of parametri) {
    for (let y = 0; y < 110; y++) {
      for (let x = 0; x < 140; x++) {
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < p.r) s[y][x] = p.siva;
      }
    }
  }
  pravokutnik(s, 0, 96, 140, 14, 170);
  return s;
}

const promijeniVelicinu = (s, faktor) => {
  const h = Math.max(8, Math.round(s.length * faktor));
  const w = Math.max(8, Math.round(s[0].length * faktor));
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) =>
      s[Math.floor(y / faktor)][Math.floor(x / faktor)]));
};
const kontrast = (s, faktor, pomak) =>
  s.map((red) => red.map((v) => Math.max(0, Math.min(255, Math.round((v - 128) * faktor + 128 + pomak)))));
const izrezi = (s, fx, fy) => {
  const dx = Math.floor(s[0].length * fx), dy = Math.floor(s.length * fy);
  return s.slice(dy, s.length - dy).map((red) => red.slice(dx, red.length - dx));
};
const bezNaslova = (s) => s.slice(Math.floor(s.length * 0.14));
const sum = (s, jacina) =>
  s.map((red) => red.map((v) => Math.max(0, Math.min(255, v + Math.round((rnd() - 0.5) * 2 * jacina)))));
const invertiraj = (s) => s.map((red) => red.map((v) => 255 - v));

// --- generiranje radova ---

const KATEGORIJE = [
  "Zagreb", "Split", "Rijeka", "Osijek", "Zadar", "Pula", "Varazdin",
  "Sibenik", "Karlovac", "Slavonski Brod", "Dubrovnik", "Bjelovar",
];
const TEME = [
  ["knjiznice", "posudba", "clanovi", "radno vrijeme", "dogadanja"],
  ["promet", "autobusi", "putnici", "linije", "guzve"],
  ["turizam", "nocenja", "gosti", "sezona", "smjestaj"],
  ["sport", "klubovi", "clanovi", "natjecanja", "dvorane"],
];

function noviRad(i) {
  const tema = TEME[i % TEME.length];
  const kategorije = [...KATEGORIJE].sort(() => rnd() - 0.5).slice(0, 6);
  const vrijednosti = kategorije.map(() => Math.round(izmedu(8, 96) * 100) / 100);
  const udjeli = kategorije.map(() => Math.round(izmedu(2, 38) * 10) / 10);
  const tablica = {
    id: "tablica 1",
    zaglavlja: ["Grad", tema[1], "Udio (%)"],
    redci: kategorije.map((k, j) => [k, vrijednosti[j].toFixed(2).replace(".", ","), udjeli[j].toFixed(1).replace(".", ",")]),
    vrstaIzvora: "generirana",
  };
  const slika = {
    id: "slika 1",
    sivi: grafikon(vrijednosti),
    oznake: `${tema[0]} ${tema[1]} ${kategorije.join(" ")} ${vrijednosti.map((v) => v.toFixed(1)).join(" ")}`,
    natpis: `Raspodjela: ${tema[1]} po gradovima`,
    vrstaIzvora: "generirana",
  };
  const tekst = [
    `U istrazivanju je sudjelovalo ${Math.round(izmedu(180, 940))} ispitanika.`,
    `Srednja vrijednost iznosi ${izmedu(2, 6).toFixed(2).replace(".", ",")}, a standardna devijacija ${izmedu(0.4, 1.8).toFixed(2).replace(".", ",")}.`,
    `Najveci udio zabiljezen je u kategoriji s ${vrijednosti[0].toFixed(2).replace(".", ",")} bodova, zatim ${vrijednosti[1].toFixed(2).replace(".", ",")} i ${vrijednosti[2].toFixed(2).replace(".", ",")}.`,
    `Pouzdanost ljestvice je ${izmedu(0.7, 0.96).toFixed(2).replace(".", ",")}, a razlika medu skupinama ${izmedu(1, 9).toFixed(1).replace(".", ",")} postotnih bodova.`,
  ].join(" ");
  return { rad: { slike: [slika], tablice: [tablica], tekst }, kategorije, vrijednosti, udjeli, tema };
}

const osnova = Array.from({ length: 24 }, (_, i) => noviRad(i));
const kohorta = osnova.map((o) => o.rad);

// Preobrazbe prepisanog priloga.
function prepisanaTablica(o, nacin) {
  const redci = o.kategorije.map((k, j) => [k, o.vrijednosti[j], o.udjeli[j]]);
  if (nacin === "premjestena") {
    const pomijesani = [...redci].reverse();
    return {
      id: "tablica 1", zaglavlja: ["Mjesto", "Vrijednost", "Postotak"],
      redci: pomijesani.map(([k, v, u]) => [k, v.toFixed(1).replace(".", ","), u.toFixed(1).replace(".", ",")]),
    };
  }
  if (nacin === "jedinica") {
    // Udio kao razlomak umjesto postotka, vrijednost u tisucama.
    return {
      id: "tablica 1", zaglavlja: ["City", "Value", "Share"],
      redci: redci.map(([k, v, u]) => [k, (v / 1000).toFixed(4), (u / 100).toFixed(3)]),
    };
  }
  return {
    id: "tablica 1", zaglavlja: ["Grad", o.tema[1], "Udio (%)"],
    redci: redci.map(([k, v, u]) => [k, v.toFixed(2).replace(".", ","), u.toFixed(1).replace(".", ",")]),
  };
}

function prepisanaSlika(o, nacin) {
  const izvorna = o.rad.slike[0];
  if (nacin === "precrtana") {
    return {
      id: "slika 1", sivi: linijskiGrafikon(o.vrijednosti),
      oznake: izvorna.oznake, natpis: "Kretanje po gradovima",
    };
  }
  if (nacin === "bez-oznaka") {
    return { id: "slika 1", sivi: kontrast(izrezi(izvorna.sivi, 0.05, 0.05), 1.25, 12) };
  }
  return {
    id: "slika 1",
    sivi: sum(promijeniVelicinu(bezNaslova(izvorna.sivi), 0.6), 9),
    oznake: izvorna.oznake, natpis: izvorna.natpis,
  };
}

function prepisaniTekst(o) {
  // Iste brojke, druge recenice, kao parafraza ili prijevod.
  return `Sample size was ${o.rad.tekst.match(/\d+/)[0]} participants. ` +
    `The leading category reached ${o.vrijednosti[0].toFixed(2)}, followed by ` +
    `${o.vrijednosti[1].toFixed(2)} and ${o.vrijednosti[2].toFixed(2)}. ` +
    o.rad.tekst.split(". ").slice(1, 2).join(". ") + ". " +
    o.rad.tekst.split(". ").slice(3).join(". ");
}

const broji = (izvjestaji) => ({
  visoka: izvjestaji.filter((i) => i.razina === "visoka").length,
  srednja: izvjestaji.filter((i) => i.razina === "srednja").length,
  niska: izvjestaji.filter((i) => i.razina === "niska").length,
  najvecaOcjena: Math.max(0, ...izvjestaji.map((i) => i.ukupnaOcjena)),
});

// 1. Posteni radovi istog kolegija, parovi prema kohorti.
const posteni = [];
for (let i = 0; i < osnova.length; i++) {
  for (let j = i + 1; j < osnova.length; j++) {
    posteni.push(usporediPriloge(osnova[i].rad, osnova[j].rad, { kohorta }));
  }
}

// 2. Prepisan prilog, 12 parova po nacinu.
const nacini = {
  "tablica premjestena i zaokruzena": (o) => ({ tablice: [prepisanaTablica(o, "premjestena")] }),
  "tablica promjena jedinice": (o) => ({ tablice: [prepisanaTablica(o, "jedinica")] }),
  "slika izrezana i kontrast": (o) => ({ slike: [prepisanaSlika(o, "izrezana")] }),
  "grafikon precrtan drugi tip": (o) => ({
    slike: [prepisanaSlika(o, "precrtana")],
    tekst: prepisaniTekst(o),
  }),
  "podaci u tekstu parafraza": (o) => ({ tekst: prepisaniTekst(o) }),
  "slika i tablica zajedno": (o) => ({
    slike: [prepisanaSlika(o, "izrezana")],
    tablice: [prepisanaTablica(o, "premjestena")],
  }),
};
const prepisani = {};
for (const [naziv, napravi] of Object.entries(nacini)) {
  const izvjestaji = osnova.slice(0, 12).map((o) =>
    usporediPriloge(o.rad, napravi(o), { kohorta }));
  prepisani[naziv] = {
    ...broji(izvjestaji),
    jakiSignali: izvjestaji.map((i) => i.jakiSignali),
  };
}

// 3. Djelomicno i legitimno: ne smije biti visoka.
const djelomicni = {
  "samo slika bez oznaka": osnova.slice(0, 12).map((o) =>
    usporediPriloge(o.rad, { slike: [prepisanaSlika(o, "bez-oznaka")] }, { kohorta })),
  "samo struktura tablice": osnova.slice(0, 12).map((o, i) => {
    const drugi = noviRad(100 + i);
    const tablica = {
      id: "tablica 1", zaglavlja: o.rad.tablice[0].zaglavlja,
      redci: o.kategorije.map((k, j) => [k,
        drugi.vrijednosti[j].toFixed(2), drugi.udjeli[j].toFixed(1)]),
    };
    return usporediPriloge(o.rad, { tablice: [tablica] }, { kohorta });
  }),
  "isti citirani javni izvor": osnova.slice(0, 12).map((o) => {
    const javna = {
      id: "tablica 1", zaglavlja: o.rad.tablice[0].zaglavlja,
      redci: o.rad.tablice[0].redci,
      izvor: "Drzavni zavod za statistiku 2025", vrstaIzvora: "citirana",
    };
    return usporediPriloge(
      { tablice: [{ ...javna }] }, { tablice: [{ ...javna }] }, { kohorta });
  }),
  "dopustena slika logotip": osnova.slice(0, 12).map((o) => {
    const logotip = oblici([{ x: 70, y: 55, r: 34, siva: 80 }]);
    const aHash = otisakSlike(logotip).varijante[0].aHash;
    return usporediPriloge(
      { slike: [{ id: "logotip", sivi: logotip }] },
      { slike: [{ id: "logotip", sivi: promijeniVelicinu(logotip, 0.7) }] },
      { kohorta, dopusteneSlike: [aHash] });
  }),
  "razliciti grafikon isti predlozak": osnova.slice(0, 12).map((o, i) => {
    const drugi = noviRad(200 + i);
    return usporediPriloge(o.rad, { slike: [drugi.rad.slike[0]] }, { kohorta });
  }),
};
const djelomicniRezultati = Object.fromEntries(
  Object.entries(djelomicni).map(([k, v]) => [k, broji(v)]));

// 4. Slike oblika: preobrazbe i razlicite slike.
const obliciOsnova = Array.from({ length: 12 }, () =>
  oblici(Array.from({ length: 5 }, () => ({
    x: izmedu(15, 125), y: izmedu(12, 88), r: izmedu(9, 30),
    siva: Math.round(izmedu(50, 190)),
  }))));
const preobrazbeSlike = {
  "velicina 0,5": (s) => promijeniVelicinu(s, 0.5),
  "kontrast i svjetlina": (s) => kontrast(s, 1.4, 18),
  "izrez 8 posto": (s) => izrezi(s, 0.08, 0.08),
  "sum": (s) => sum(s, 14),
  "inverzna": (s) => invertiraj(s),
  "sve zajedno": (s) => sum(kontrast(promijeniVelicinu(izrezi(s, 0.06, 0.06), 0.7), 1.3, -10), 10),
};
const slikeRezultati = {};
for (const [naziv, preobrazi] of Object.entries(preobrazbeSlike)) {
  const izvjestaji = obliciOsnova.map((s) => usporediPriloge(
    { slike: [{ id: "slika 1", sivi: s }] },
    { slike: [{ id: "slika 1", sivi: preobrazi(s) }] }));
  slikeRezultati[naziv] = {
    jakOtisak: izvjestaji.filter((i) => i.jakiSignali.includes("slika-otisak")).length,
    od: izvjestaji.length,
    udaljenosti: izvjestaji.map((i) => i.signali[0].dokazi[0]?.match(/: (\d+) razlicitih/)?.[1]),
  };
}
const razliciteSlike = [];
for (let i = 0; i < obliciOsnova.length; i++) {
  for (let j = i + 1; j < obliciOsnova.length; j++) {
    razliciteSlike.push(usporediPriloge(
      { slike: [{ id: "slika 1", sivi: obliciOsnova[i] }] },
      { slike: [{ id: "slika 1", sivi: obliciOsnova[j] }] }));
  }
}

// 5. Prave tablice iz lokalnih dokumenata mape funkcije.
const mapaFunkcije = join(ovdje, "..", "..");
const praveTablice = [];
for (const datoteka of readdirSync(mapaFunkcije).filter((d) => d.endsWith(".md"))) {
  const tekst = readFileSync(join(mapaFunkcije, datoteka), "utf8");
  const blokovi = tekst.match(/(?:^\|.*\|\s*$\n?){3,}/gm) ?? [];
  for (const blok of blokovi) {
    const parsirana = parsirajTablicu(blok);
    const brojeva = parsirana.redci.flat()
      .filter((c) => /-?\d[\d.,]*/.test(c)).length;
    if (parsirana.redci.length >= 3 && brojeva >= 6) {
      praveTablice.push({ datoteka, tekst: blok, redaka: parsirana.redci.length });
    }
  }
}
// Jedna tablica po dokumentu, najveca, da parovi budu razliciti dokumenti.
const poDokumentu = new Map();
for (const t of praveTablice) {
  if (!poDokumentu.has(t.datoteka) || poDokumentu.get(t.datoteka).redaka < t.redaka) {
    poDokumentu.set(t.datoteka, t);
  }
}
const dokumenti = [...poDokumentu.values()].slice(0, 24);
const praviParovi = [];
for (let i = 0; i < dokumenti.length; i++) {
  for (let j = i + 1; j < dokumenti.length; j++) {
    praviParovi.push(usporediPriloge(
      { tablice: [{ id: "tablica 1", tekst: dokumenti[i].tekst }] },
      { tablice: [{ id: "tablica 1", tekst: dokumenti[j].tekst }] }));
  }
}
// Preobrazba najvece prave tablice: reci obrnuti, zaglavlja nova.
// Za preobrazbu se bira tablica s najvise brojcanih celija: tekstualna
// tablica bez brojeva nosi signal teksta, ne ovog modula.
const brojBrojeva = (t) => parsirajTablicu(t.tekst).redci.flat()
  .filter((c) => /-?\d[\d.,]*/.test(c)).length;
const najvecaPrava = [...dokumenti].sort((a, b) => brojBrojeva(b) - brojBrojeva(a))[0];
let pravaPreobrazba = null;
if (najvecaPrava) {
  const parsirana = parsirajTablicu(najvecaPrava.tekst);
  const preobrazba = {
    id: "tablica 1",
    zaglavlja: parsirana.zaglavlja.map((_, i) => `Stupac ${i + 1}`),
    redci: [...parsirana.redci].reverse(),
  };
  const izvjestaj = usporediPriloge(
    { tablice: [{ id: "tablica 1", tekst: najvecaPrava.tekst }] },
    { tablice: [preobrazba] });
  pravaPreobrazba = {
    datoteka: najvecaPrava.datoteka, redaka: najvecaPrava.redaka,
    razina: izvjestaj.razina, jakiSignali: izvjestaj.jakiSignali,
    ocjena: izvjestaj.ukupnaOcjena,
  };
}

// 6. Brzina: jedan rad prema kohorti od 24 rada.
const pocetak = performance.now();
for (const o of osnova) {
  usporediPriloge(o.rad, osnova[0].rad, { kohorta });
}
const brzinaMs = (performance.now() - pocetak) / osnova.length;

const rezultati = {
  datum: "2026-12-17",
  posteniIstogKolegija: { parova: posteni.length, ...broji(posteni) },
  prepisani,
  djelomicni: djelomicniRezultati,
  slikeOblika: slikeRezultati,
  razliciteSlikeOblika: {
    parova: razliciteSlike.length,
    jakOtisak: razliciteSlike.filter((i) => i.jakiSignali.includes("slika-otisak")).length,
    ...broji(razliciteSlike),
  },
  praveTablice: {
    dokumenata: dokumenti.length,
    parova: praviParovi.length,
    ...broji(praviParovi),
    preobrazbaNajvece: pravaPreobrazba,
  },
  brzinaMsPoUsporedbi: Math.round(brzinaMs * 100) / 100,
};

writeFileSync(join(ovdje, "rezultati-slike-tablice-podaci.json"),
  JSON.stringify(rezultati, null, 2) + "\n");
console.log(JSON.stringify(rezultati, null, 2));
