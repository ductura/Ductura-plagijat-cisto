// LaBSE na ovom racunalu. Mreza se u radu ne koristi: datoteke unaprijed
// preuzima `npm run model` i provjerava im otisak.
//
// Licenca: kartica modela sentence-transformers/LaBSE navodi Apache-2.0.
// Prije komercijalne uporabe jos treba provjeriti, za tocnu reviziju ispod:
// tekst licence i obavijesti uz model, licence ovisnosti (@huggingface/
// transformers, onnxruntime) i smije li se model isporucivati uz proizvod.
// Zato je usporedba po znacenju zadano iskljucena i ukljucuje se izricito
// varijablom ZNACENJE=1; sama prisutnost datoteka modela nije ukljucenje.
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ModelZnacenja } from "./znacenje.ts";

export const LABSE = {
  ime: "sentence-transformers/LaBSE",
  verzija: "836121a0533e5664b21c7aacc5d22951f2b8b25b",
  datoteke: {
    "config.json": "b6bd83d561db8d2ccb7f44dafcd945e39bea16dc2819072ffb10adb45608b029",
    "tokenizer.json": "d09046654dc5151fc313613f16768b6ecc1e5e3bddbc9c8aca209a5f23fe3cd3",
    "tokenizer_config.json": "9c5867ec63310dc2958daae8ccfabb226a2b6d317f407ade84d50315e7f9e80b",
    "onnx/model.onnx": "2a48ae86b3ef337ea47916915386180fe97ecbb73f0797b6f6b5550bb05c4979",
  },
} as const;
/** Najniza blizina uz koju je na dev dijelu najvise 5 % laznih oznaka; docs/30. */
export const PRAG_LABSE = 0.8;
const PO_SKUPINI = 16;

export const MAPA_MODELA = process.env.MODEL_ZNACENJA ?? resolve(import.meta.dirname, "../model");
export const imaModel = (mapa = MAPA_MODELA): boolean => existsSync(join(mapa, LABSE.ime, "onnx/model.onnx"));
/** Izricito ukljucenje usporedbe po znacenju; zadano je iskljucena. */
export const znacenjeUkljuceno = (okolina: Record<string, string | undefined> = process.env): boolean =>
  okolina.ZNACENJE === "1";

export async function ucitajLabse(mapa = MAPA_MODELA, opcije: { manjaMemorija?: boolean } = {}): Promise<ModelZnacenja> {
  const { pipeline, env } = await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.localModelPath = mapa;
  // Za izolirana mjerenja na računalu s ograničenim RAM-om.
  // Zadani način rada servisa, model i prag ostaju isti.
  const skupina = opcije.manjaMemorija ? 2 : PO_SKUPINI;
  const postavke = opcije.manjaMemorija ? { session_options: {
    graphOptimizationLevel: "disabled" as const,
    intraOpNumThreads: 1, interOpNumThreads: 1, enableCpuMemArena: false,
    extra: { session: { disable_prepacking: "1" } },
  } } : {};
  const f = await pipeline("feature-extraction", LABSE.ime, { dtype: "fp32", ...postavke });
  return {
    oznaka: `LaBSE@${LABSE.verzija.slice(0, 12)}`,
    prag: PRAG_LABSE,
    async vektori(t) {
      // Slicne duljine idu zajedno: manje popune, brzi rad.
      const red = t.map((_, i) => i).sort((a, b) => t[a].length - t[b].length);
      const out: number[][] = new Array(t.length);
      for (let i = 0; i < red.length; i += skupina) {
        const dio = red.slice(i, i + skupina);
        const v = (await f(dio.map((j) => t[j]), { pooling: "cls", normalize: true })).tolist() as number[][];
        dio.forEach((j, k) => { out[j] = v[k]; });
      }
      return out;
    },
  };
}
