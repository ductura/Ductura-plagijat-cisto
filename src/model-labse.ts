// LaBSE (Apache-2.0) na ovom racunalu. Mreza se u radu ne koristi: datoteke
// unaprijed preuzima `npm run model` i provjerava im otisak.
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

export async function ucitajLabse(mapa = MAPA_MODELA): Promise<ModelZnacenja> {
  const { pipeline, env } = await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.localModelPath = mapa;
  const f = await pipeline("feature-extraction", LABSE.ime, { dtype: "fp32" });
  // Brzu inacicu na ovom racunalu slozi `alati/brzi-model.py`; bez nje sve radi isto, samo sporije.
  const brzi = existsSync(join(mapa, LABSE.ime, "onnx/model_quantized.onnx")) ? await pipeline("feature-extraction", LABSE.ime, { dtype: "q8" }) : undefined;
  const racunaj = async (g: typeof f, t: readonly string[]): Promise<number[][]> => {
    // Slicne duljine idu zajedno: manje popune, brzi rad.
    const red = t.map((_, i) => i).sort((a, b) => t[a].length - t[b].length);
    const out: number[][] = new Array(t.length);
    for (let i = 0; i < red.length; i += PO_SKUPINI) {
      const dio = red.slice(i, i + PO_SKUPINI);
      const v = (await g(dio.map((j) => t[j]), { pooling: "cls", normalize: true })).tolist() as number[][];
      dio.forEach((j, k) => { out[j] = v[k]; });
    }
    return out;
  };
  return {
    oznaka: `LaBSE@${LABSE.verzija.slice(0, 12)}`,
    prag: PRAG_LABSE,
    vektori: (t) => racunaj(f, t),
    ...(brzi && { sito: (t: readonly string[]) => racunaj(brzi, t) }),
  };
}
