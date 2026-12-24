// Jedanaesti krug: sidra za medicinu i statistiku.
// Prije = usporediParafrazu, poslije = domenskaSlicnost, skup-11.
import { writeFileSync } from "node:fs";
import { usporediParafrazu } from "../src/parafraza.ts";
import { domenskaSlicnost } from "../src/sidra-domene.ts";
import { TEME_11 } from "./skup-11.mjs";

const redovi = [];
for (const tema of TEME_11) {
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
for (const r of redovi) {
  console.log(r.tema, "prije", r.prije, "poslije", r.poslije, "sidra", r.sidra.join(","));
}
for (const prag of [30, 40, 50]) {
  const d = (k) => redovi.filter((r) => r[k] >= prag).length + "/" + redovi.length;
  console.log("prag", prag, "prije", d("prije"), "poslije", d("poslije"));
  for (const tema of TEME_11) {
    const rs = redovi.filter((r) => r.tema === tema.naziv);
    const dt = (k) => rs.filter((r) => r[k] >= prag).length + "/" + rs.length;
    console.log(" ", tema.naziv, "prije", dt("prije"), "poslije", dt("poslije"));
  }
}

// Lažno pozitivni: izvor prema drugom radu iste teme, prema parafrazama
// druge teme i prema izvorima druge teme. Nijedan par nije parafraza.
let fpPrije = [], fpPoslije = [];
for (const tema of TEME_11) {
  for (const [izvor] of tema.parovi) {
    for (const d of tema.drugi) {
      fpPrije.push(usporediParafrazu(izvor, d));
      fpPoslije.push(domenskaSlicnost(izvor, d).postotak);
    }
    for (const druga of TEME_11) {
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

writeFileSync(new URL("./rezultati-poboljsanje11.json", import.meta.url),
  JSON.stringify({ redovi, fpPrije: stat(fpPrije), fpPoslije: stat(fpPoslije) }, null, 1));
