// Šesnaesti krug: sidra za biologiju, kemiju, fiziku i informatiku.
// Prije = usporediParafrazu, poslije = domenskaSlicnost. Skup: nove
// teme (skup-16) plus svih trinaest tema prethodnih krugova, ukupno
// 204 para, 17 tema. Domenski sloj prije ovog kruga na novim temama
// davao je 30/48 (mjereno prije dodavanja sidara, vidi nalaz).
import { writeFileSync } from "node:fs";
import { usporediParafrazu } from "../src/parafraza.ts";
import { domenskaSlicnost } from "../src/sidra-domene.ts";
import { TEME_11 } from "./skup-11.mjs";
import { TEME_12 } from "./skup-12.mjs";
import { TEME_13 } from "./skup-13.mjs";
import { TEME_14 } from "./skup-14.mjs";
import { TEME_15 } from "./skup-15.mjs";
import { TEME_16 } from "./skup-16.mjs";

const TEME = [...TEME_16, ...TEME_15, ...TEME_14, ...TEME_13, ...TEME_12, ...TEME_11];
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
for (const r of redovi.filter((r) => TEME_16.some((t) => t.naziv === r.tema))) {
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
let fpPrije = [], fpPoslije = [];
for (const tema of TEME) {
  for (const [izvor] of tema.parovi) {
    for (const d of tema.drugi) {
      fpPrije.push(usporediParafrazu(izvor, d));
      fpPoslije.push(domenskaSlicnost(izvor, d).postotak);
    }
    for (const druga of TEME) {
      if (druga === tema) continue;
      for (const [i2, p2] of druga.parovi) {
        fpPrije.push(usporediParafrazu(izvor, p2));
        fpPoslije.push(domenskaSlicnost(izvor, p2).postotak);
        fpPrije.push(usporediParafrazu(izvor, i2));
        fpPoslije.push(domenskaSlicnost(izvor, i2).postotak);
      }
    }
  }
}
const stat = (a) => ({
  n: a.length,
  prosjek: Math.round(a.reduce((s, x) => s + x, 0) / a.length * 10) / 10,
  max: Math.max(...a),
  iznad40: a.filter((x) => x >= 40).length,
});
console.log("FP prije", JSON.stringify(stat(fpPrije)));
console.log("FP poslije", JSON.stringify(stat(fpPoslije)));

writeFileSync(new URL("./rezultati-poboljsanje16.json", import.meta.url),
  JSON.stringify({ redovi, fpPrije: stat(fpPrije), fpPoslije: stat(fpPoslije) }, null, 1));
