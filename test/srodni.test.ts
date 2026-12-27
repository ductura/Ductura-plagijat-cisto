import assert from "node:assert/strict";
import { test } from "node:test";
import { kaoSrpski, prilagoditelj, srodan, uLatinicu } from "../src/srodni.ts";
import { zasto } from "../prikaz/objasni.js";
import { podaciIzvjestaja } from "../src/agent/izvjestaj.ts";

const HR = "Općina je u to vrijeme imala oko tisuću stanovnika, a na njezin razvoj najviše je utjecala suradnja s europskim gradovima. Znanstvenici navode da su uvjeti života bili teški gdje god nije bilo škole, vode ni ceste, pa su ljudi odlazili u druga mjesta.";
const SR = "Opština je u to vreme imala oko hiljadu stanovnika, a na njen razvoj najviše je uticala saradnja s evropskim gradovima. Naučnici navode da su uslovi života bili teški gde god nije bilo škole, vode ni puta, pa su ljudi odlazili u druga mesta.";
const broj = (t: string) => t.match(/[\p{L}\p{N}]+/gu)!.length;
const cir = (t: string) => { const m: Record<string, string> = { lj: "љ", nj: "њ", dž: "џ", a: "а", b: "б", v: "в", g: "г", d: "д", đ: "ђ", e: "е", ž: "ж", z: "з", i: "и", j: "ј", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п", r: "р", s: "с", t: "т", ć: "ћ", u: "у", f: "ф", h: "х", c: "ц", č: "ч", š: "ш" }; return t.toLowerCase().replace(/lj|nj|dž|[a-zčćžšđ]/g, (x) => m[x]); };

test("cirilica se cita kao latinica, a pojedino cirilicno slovo u latinicnom tekstu ostaje", () => {
  assert.equal(uLatinicu(cir(SR)), SR.toLowerCase());
  assert.equal(uLatinicu("Običan tеkst na latinici."), "Običan tеkst na latinici.");
  assert.equal(uLatinicu("Његош и Љубав"), "Njegoš i Ljubav");
});
test("srpski izvor dobiva rijeci rada, a broj rijeci ostaje isti", () => {
  for (const izvor of [SR, cir(SR)]) {
    const p = prilagoditelj(HR)(izvor);
    assert.equal(broj(p), broj(izvor));
    for (const w of ["općina", "vrijeme", "tisuću", "suradnja", "europskim", "uvjeti", "gdje", "mjesta"]) assert.ok(p.toLowerCase().includes(w), w);
  }
});
test("hrvatski izvor ostaje nepromijenjen", () => {
  assert.equal(srodan(HR), false);
  assert.equal(prilagoditelj(SR)(HR), HR);
});
test("rad prilagoden iz srpskog izvora ima podudaranje, a pokazuje se izvorni tekst", () => {
  const rad = `Ovo je uvod koji nema veze s izvorom. ${HR} Ovo je kraj ogledne provjere.`;
  for (const tekst of [SR, cir(SR)]) {
    const [p] = podaciIzvjestaja(rad, [{ url: "https://primjer.rs/a", tekst }], "1. 1. 2026.").izvjestaj.podudaranja;
    assert.ok(p.rijeci >= 25, `rijeci: ${p?.rijeci}`);
    assert.ok(tekst.includes(p.odlomakIzvora));
    assert.ok(p.jednakoIzvora.length > 0 && p.jednakoIzvora.every(([a, b]) => a >= 0 && b <= p.odlomakIzvora.length));
    assert.equal(p.srodniJezik, true);
    assert.match(zasto(rad, p), /srpskom ili bosanskom/);
  }
});
test("rad se za trazenje pise i ekavicom", () => {
  const e = kaoSrpski(HR);
  assert.equal(broj(e), broj(HR));
  for (const w of ["opština", "vreme", "hiljadu", "saradnja", "gde", "mesta"]) assert.ok(e.includes(w), w);
  assert.ok(kaoSrpski("Objekt i subjekt").toLowerCase().includes("objekt i subjekt"));
});
