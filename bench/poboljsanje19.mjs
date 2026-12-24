// Devetnaesti krug: sidra za nutricionizam, geologiju, medije i
// šumarstvo. Prije = usporediParafrazu, poslije =
// domenskaSlicnost. Skup: nove teme (skup-19) plus svih
// dvadeset i pet tema prethodnih krugova, ukupno 348 para,
// 29 tema. Domenski sloj prije ovog kruga na novim temama mjeren
// je prije dodavanja sidara (vidi nalaz).
import { writeFileSync } from "node:fs";
import { usporediParafrazu } from "../src/parafraza.ts";
import { domenskaSlicnost } from "../src/sidra-domene.ts";
import { TEME_11 } from "./skup-11.mjs";
import { TEME_12 } from "./skup-12.mjs";
import { TEME_13 } from "./skup-13.mjs";
import { TEME_14 } from "./skup-14.mjs";
import { TEME_15 } from "./skup-15.mjs";
import { TEME_16 } from "./skup-16.mjs";
import { TEME_17 } from "./skup-17.mjs";
import { TEME_18 } from "./skup-18.mjs";
import { TEME_19 } from "./skup-19.mjs";

const TEME = [...TEME_19, ...TEME_18, ...TEME_17, ...TEME_16, ...TEME_15, ...TEME_14, ...TEME_13, ...TEME_12, ...TEME_11];
const redovi = [];
for (const tema of TEME) {
  for (const [izvor, parafraza] of tema.parovi) {
    const poslije = domenskaSlicnost(izvor, parafraza);
    redovi.push({
      tema: tema.naziv,
      prije: usporediParafrazu(izvor, parafraza),
      poslije: poslije.postotak,
      sidra: poslije.zajednickaSidra,
    });
  }
}
for (const r of redovi.filter((r) => TEME_19.some((t) => t.naziv === r.tema))) {
  console.log(r.tema, "prije", r.prije, "poslije", r.poslije, "sidra", r.sidra.join(","));
}
for (const prag of [30, 40, 50]) {
  const d = (k, rs = redovi) => rs.filter((r) => r[k] >= prag).length + "/" + rs.length;
  console.log("prag", prag, "sve prije", d("prije"), "poslije", d("poslije"));
  for (const tema of TEME) {
    const rs = redovi.filter((r) => r.tema === tema.naziv);
    console.log(" ", tema.naziv, "prije", d("prije", rs), "poslije", d("poslije", rs));
  }
}

// Lažno pozitivni: izvor prema drugom radu iste teme, prema parafrazama
// druge teme i prema izvorima druge teme. Nijedan par nije parafraza.
let fpPrije = [], fpPoslije = [], fpVrhh = [];
for (const tema of TEME) {
  for (const [izvor] of tema.parovi) {
    const kandidati = [
      ...tema.drugi.map((d) => [tema.naziv + " (drugi rad)", d]),
      ...TEME.filter((d) => d !== tema)
        .flatMap((d) => d.parovi.flatMap(([i2, p2]) => [[d.naziv, i2], [d.naziv, p2]])),
    ];
    for (const [drugaTema, d] of kandidati) {
      fpPrije.push(usporediParafrazu(izvor, d));
      const ocjena = domenskaSlicnost(izvor, d);
      fpPoslije.push(ocjena.postotak);
      if (ocjena.postotak >= 40) {
        fpVrhh.push({ tema: tema.naziv, drugaTema, ocjena: ocjena.postotak,
          sidra: ocjena.zajednickaSidra, izvor, drugi: d });
      }
    }
  }
}
const stat = (a) => ({
  n: a.length,
  prosjek: Math.round(a.reduce((s, x) => s + x, 0) / a.length * 10) / 10,
  // Bez Math.max(...a): na 237 tisuća parova spread ruši stog.
  max: a.reduce((m, x) => Math.max(m, x), 0),
  iznad40: a.filter((x) => x >= 40).length,
});
console.log("FP prije", JSON.stringify(stat(fpPrije)));
console.log("FP poslije", JSON.stringify(stat(fpPoslije)));
for (const f of fpVrhh.sort((a, b) => b.ocjena - a.ocjena)) {
  console.log("FP", f.ocjena, f.tema, "prema", f.drugaTema, "sidra", f.sidra.join(","));
}

writeFileSync(new URL("./rezultati-poboljsanje19.json", import.meta.url),
  JSON.stringify({ redovi, fpPrije: stat(fpPrije), fpPoslije: stat(fpPoslije), fpVrhh }, null, 1));
