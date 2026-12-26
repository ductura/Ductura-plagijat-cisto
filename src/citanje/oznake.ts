// Oznake u izvorniku: PDF izvora ostaje kakav jest, a preko podudarnih redaka
// dolazi prozirna crvena napomena. Vidi se u svakom pregledniku PDF-a.
import { getResolvedPDFJS } from "unpdf";
import type { Dio } from "./rad.ts";

const BOJA = [255, 59, 48], PROZIRNOST = 0.35, ISTICANJE = 9;

export async function oznaciPdf(b: Uint8Array, dijelovi: readonly Dio[]): Promise<Uint8Array> {
  const { getDocument } = await getResolvedPDFJS();
  const zadatak = getDocument({ data: Uint8Array.from(b), useSystemFonts: false, disableFontFace: true, useWasm: false, useWorkerFetch: false, maxImageSize: 1, verbosity: 0 });
  try {
    const dok = await zadatak.promise;
    dijelovi.forEach(({ mjesto: m }, n) => {
      if (m.vrsta !== "stranica") return;
      // Mjesto je osnovna crta retka; slova idu malo ispod nje.
      const [x1, x2, y1, y2] = [m.x, m.x + m.sirina, m.y - 0.25 * m.visina, m.y + 0.85 * m.visina];
      dok.annotationStorage.setValue(`pdfjs_internal_editor_${n}`, {
        annotationType: ISTICANJE, color: BOJA, opacity: PROZIRNOST, pageIndex: m.stranica - 1, rotation: 0, rect: [x1, y1, x2, y2],
        quadPoints: new Float32Array([x1, y2, x2, y2, x1, y1, x2, y1]), outlines: [[x1, y1, x2, y1, x2, y2, x1, y2]],
      });
    });
    return await dok.saveDocument();
  } finally { await zadatak.destroy(); }
}
