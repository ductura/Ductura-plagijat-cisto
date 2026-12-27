// 180 urednih radova u kojima nema neoznacenog preuzimanja: svaki nalaz izvan urednog citata je lazna uzbuna.
import { podijeliRecenice } from "../../src/javni.ts";
import { normalizeWords } from "../../src/plagijat.ts";
import { izmisljenaRecenica, slucajni } from "./web.ts";

export const SKUPINE = ["vlastiti", "citat", "fraze"] as const;
export interface UredanRad { id: string; skupina: (typeof SKUPINE)[number]; tekst: string }

/** Ustaljeni izrazi akademskog i pravnog jezika koje dijele nepovezani radovi. */
const FRAZE = [
  "U ovom radu prikazani su rezultati istraživanja provedenog na prigodnom uzorku ispitanika.",
  "Na temelju dobivenih rezultata može se zaključiti da postoji potreba za daljnjim istraživanjima.",
  "Cilj ovog rada bio je utvrditi postoji li statistički značajna razlika između promatranih skupina.",
  "Republika Hrvatska je jedinstvena i nedjeljiva demokratska i socijalna država.",
  "Ovaj Zakon stupa na snagu osmoga dana od dana objave u Narodnim novinama.",
  "S druge strane, važno je napomenuti da navedeno istraživanje ima određena ograničenja.",
  "Rezultati su prikazani kao aritmetička sredina i standardna devijacija, a razina značajnosti iznosila je 5 %.",
  "U skladu s odredbama Zakona o visokom obrazovanju i znanstvenoj djelatnosti studenti imaju pravo na mentora.",
];

export function uredniRadovi(izvori: readonly string[], sjeme = 20261227): UredanRad[] {
  const sl = slucajni(sjeme), svoje = (n: number, k: number) => Array.from({ length: k }, (_, i) => izmisljenaRecenica(n + i, sl)).join(" ");
  const recenice = izvori.flatMap((t) => podijeliRecenice(t).filter((r) => { const n = normalizeWords(r).length; return n >= 12 && n <= 40 && /^\p{Lu}/u.test(r) && /\.$/.test(r) && !/[„“”"»«()]/.test(r); }));
  if (recenice.length < 60) throw new Error("premalo recenica za citate");
  return SKUPINE.flatMap((skupina, s) => Array.from({ length: 60 }, (_, n): UredanRad => {
    const umetak = skupina === "citat" ? `Autor navodi: „${recenice[Math.floor(sl() * recenice.length)].replace(/\.$/, "")}” (Horvat, 2020, str. ${n + 3}).`
      : skupina === "fraze" ? `${FRAZE[n % 8]} ${FRAZE[(n + 3) % 8]}` : svoje(n + 5, 2);
    return { id: `${skupina}-${n + 1}`, skupina, tekst: [svoje(n + s, 4), umetak, svoje(n + s + 7, 4)].join("\n\n") };
  }));
}
