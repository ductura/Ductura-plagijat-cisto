// Zamjena za jezicni model u testovima: zadane recenice istog znacenja dobivaju
// isti vektor, a svaka druga recenica svoj. Stvarni model mjeri bench.
import { createHash } from "node:crypto";
import type { ModelZnacenja } from "../src/znacenje.ts";

const ISTO = [/prosječna brzina autobusa porasla|prosječna se brzina autobusa povećala/i, /showing real arrival times|prikaz stvarnog vremena/i,
  /skuplje parkiranje potaknulo je|viša cijena parkinga navela je/i, /potrebna su daljnja istraživanja/i, /plan prometa uvijek izrađuje|prometni se plan ne radi/i];

export const lazniModel = (): ModelZnacenja => ({
  oznaka: "lazni", prag: 0.8,
  vektori: async (t) => t.map((x) => {
    const v = new Array<number>(768).fill(0), i = ISTO.findIndex((r) => r.test(x));
    if (i >= 0) v[i] = 1;
    else for (const [j, b] of createHash("sha256").update(x).digest().entries()) v[10 + ((b * 31 + j * 97) % 750)] = 1;
    const duljina = Math.hypot(...v);
    return v.map((x) => x / duljina);
  }),
});
