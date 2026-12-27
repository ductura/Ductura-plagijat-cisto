// Zaseban proces za citanje jedne datoteke; pokrece ga proces.ts.
import { procitajDocx } from "./docx.ts";
import { procitajPdf } from "./pdf.ts";
import { oznaciPdf } from "./oznake.ts";
import type { Posao } from "./proces.ts";

process.once("message", async (p: Posao) => {
  process.send!("oznake" in p ? await oznaciPdf(p.b, p.oznake) : p.format === "docx" ? procitajDocx(p.b) : await procitajPdf(p.b, p.slika));
});
process.once("disconnect", () => process.exit());
