// Deseti krug: pravni jezik. Prije = usporediParafrazu, poslije =
// pravnaSlicnost, isti skup bench/parafraze-7.json (80 parafraza, 8 tema).
import { readFileSync, writeFileSync } from "node:fs";
import { usporediParafrazu } from "../src/parafraza.ts";
import { pravnaSlicnost, udioPonavljanja } from "../src/pravno.ts";

const skup = JSON.parse(readFileSync(new URL("./parafraze-7.json", import.meta.url)));
const pravni = skup.filter((x) => x.tema.includes("ugovor"));

function red(x) {
  return {
    tema: x.tema, stil: x.stil,
    prije: usporediParafrazu(x.izvor, x.parafraza),
    poslije: pravnaSlicnost(x.izvor, x.parafraza).postotak,
    ponavljanje: Math.round(udioPonavljanja(x.parafraza) * 100) / 100,
  };
}
const redovi = skup.map(red);
const pravniRedovi = pravni.map(red);

for (const r of pravniRedovi) console.log("pravni", r.stil, "prije", r.prije, "poslije", r.poslije, "ponavljanje", r.ponavljanje);

const pragovi = [30, 35, 40, 45, 50];
function detekcija(redovi, kljuc, prag) {
  return redovi.filter((r) => r[kljuc] >= prag).length + "/" + redovi.length;
}
for (const prag of pragovi) {
  console.log("prag", prag,
    "pravni prije", detekcija(pravniRedovi, "prije", prag),
    "poslije", detekcija(pravniRedovi, "poslije", prag),
    "| svi prije", detekcija(redovi, "prije", prag),
    "poslije", detekcija(redovi, "poslije", prag));
}
const valjani = pravniRedovi.filter((r) => r.ponavljanje <= 0.3);
console.log("pravni valjani (bez degeneriranih):", valjani.length, "od", pravniRedovi.length);
for (const prag of pragovi) {
  console.log("valjani prag", prag, "prije", detekcija(valjani, "prije", prag), "poslije", detekcija(valjani, "poslije", prag));
}

// Lažno pozitivni: pravni izvor prema parafrazama drugih tema i prema
// drugim pravnim izvorima. Nijedan par nije parafraza.
let fpPrije = [], fpPoslije = [];
for (const p of pravni) {
  for (const x of skup) {
    if (x === p) continue;
    fpPrije.push(usporediParafrazu(p.izvor, x.parafraza));
    fpPoslije.push(pravnaSlicnost(p.izvor, x.parafraza).postotak);
  }
}
const stat = (a) => ({
  n: a.length,
  prosjek: Math.round((a.reduce((s, v) => s + v, 0) / a.length) * 10) / 10,
  max: Math.max(...a),
  iznad40: a.filter((v) => v >= 40).length,
  iznad50: a.filter((v) => v >= 50).length,
});
console.log("FP prije", stat(fpPrije));
console.log("FP poslije", stat(fpPoslije));

writeFileSync(new URL("./rezultati-poboljsanje10.json", import.meta.url),
  JSON.stringify({ pravniRedovi, fpPrije: stat(fpPrije), fpPoslije: stat(fpPoslije) }, null, 1));
