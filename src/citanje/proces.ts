// DOCX i PDF citaju se u zasebnom procesu: tudja datoteka ne smije zauzeti
// servis. Proces koji prijedje vrijeme ili memoriju prekida se, a rad ostaje neprovjeren.
import { fork } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { GRANICE, type Citanje, type Dio } from "./rad.ts";

export type Format = "docx" | "pdf";
export type Posao = { format: Format; b: Uint8Array } | { b: Uint8Array; oznake: readonly Dio[] };
export interface GraniceProcesa { vrijemeMs: number; hrpaMb: number; memorijaMb: number }
const ISTODOBNO = 2;
/** Red cekanja nije beskonacan: preko ovoga citanje odmah pada kao preslozeno. */
const NAJVISE_U_REDU = 32;
let slobodno = ISTODOBNO;
const cekaju: (() => void)[] = [];

/** Memorija procesa u MB; izvan Linuxa vrijedi samo granica hrpe. */
const zauzeto = (pid: number): Promise<number> =>
  readFile(`/proc/${pid}/statm`, "utf8").then((t) => Number(t.split(" ")[1]) * 4096 / 1e6, () => 0);

export const uProcesu = async (format: Format, b: Uint8Array, g: GraniceProcesa = GRANICE): Promise<Citanje> =>
  await pokreni<Citanje>({ format, b }, g) ?? { ok: false, razlog: "preslozena-datoteka" };
/** PDF s oznacenim dijelovima; null kad ga nije moguce oznaciti. */
export const oznaciUProcesu = (b: Uint8Array, oznake: readonly Dio[], g: GraniceProcesa = GRANICE): Promise<Uint8Array | null> => pokreni<Uint8Array>({ b, oznake }, g);

async function pokreni<T>(posao: Posao, g: GraniceProcesa): Promise<T | null> {
  if (slobodno > 0) slobodno--;
  else if (cekaju.length >= NAJVISE_U_REDU) return null;
  else await new Promise<void>((r) => cekaju.push(r));
  try {
    return await new Promise((gotovo) => {
      // Bez varijabli okoline: citac ne treba ni kljuceve ni pristup bazi.
      const dijete = fork(fileURLToPath(new URL("./dijete.ts", import.meta.url)), [], {
        env: process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}, execArgv: [`--max-old-space-size=${g.hrpaMb}`], serialization: "advanced", stdio: ["ignore", "ignore", "ignore", "ipc"],
      });
      const zavrsi = (c: T | null) => { clearTimeout(rok); clearInterval(straza); dijete.kill("SIGKILL"); gotovo(c); };
      const prekini = () => zavrsi(null);
      const rok = setTimeout(prekini, g.vrijemeMs);
      const straza = setInterval(async () => { if (dijete.pid && await zauzeto(dijete.pid) > g.memorijaMb) prekini(); }, 100);
      dijete.once("message", (c) => zavrsi(c as T));
      dijete.once("error", prekini);
      dijete.once("exit", prekini);
      dijete.send(posao, (x) => { if (x) prekini(); });
    });
  } finally {
    const iduci = cekaju.shift();
    if (iduci) iduci(); else slobodno++;
  }
}
