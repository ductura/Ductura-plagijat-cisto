// Ručni mrežni pokus: node bench/hr-leme.ts [--test]. Node 24, bez pohrane korpusa.
// UD Croatian-SET r2.17, Agić i Ljubešić (2015), https://aclanthology.org/W15-5301/
// https://github.com/UniversalDependencies/UD_Croatian-SET/tree/r2.17
// CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
// Koristimo samo parove oblika i leme. Nema izvoza redaka ni naučenog rječnika.
import { createHash } from "node:crypto";
import { HrLeme, type NacinLeme } from "../src/hr-leme.ts";

const verzija = "r2.17";
const izvor = "https://raw.githubusercontent.com/UniversalDependencies/UD_Croatian-SET/" + verzija;
const otisci = {
  train: "132fec0ccbcb4ec8fb6679b6a25b9f4d4eb1ccc5a68a71f9ce8bb419aee4a7a8",
  dev: "141588f338d70a8c4b1aa8e3c70db2ec4e65b848a44fe61ea1151d2b29c8913f",
  test: "9b380c6c2e4486427d051df98fda0ea6903a486f27423c8be457aed9e61a4ff0",
};
export async function dohvati(dio: keyof typeof otisci) {
  const r = await fetch(izvor + "/hr_set-ud-" + dio + ".conllu", {
    redirect: "error", signal: AbortSignal.timeout(90000),
  });
  if (!r.ok) throw new Error("Nije dohvaćen skup " + dio + " HTTP " + r.status);
  const bytes = await r.arrayBuffer();
  if (createHash("sha256").update(new Uint8Array(bytes)).digest("hex") !== otisci[dio])
    throw new Error("Promjena podataka za " + dio);
  const recenice: { oblik: string; lema: string }[][] = [];
  let preskoceno = 0;
  for (const odlomak of new TextDecoder("utf-8", { fatal: true }).decode(bytes).split(/\r?\n\r?\n/)) {
    const rijeci = [];
    for (const red of odlomak.split(/\r?\n/)) {
      if (!red || red.startsWith("#")) continue;
      const polja = red.split("\t");
      if (polja.length !== 10 || !/^\d+$/.test(polja[0])) throw new Error("Nepodržan zapis CoNLL-U");
      const [oblik, lema] = polja.slice(1,3).map(x => x.normalize("NFC").toLowerCase());
      if (![oblik,lema].every(x => /^\p{L}[\p{L}\p{M}]*$/u.test(x))) { preskoceno++; continue; }
      rijeci.push({ oblik, lema });
    }
    if (rijeci.length) recenice.push(rijeci);
  }
  return { recenice, preskoceno };
}

if (import.meta.main) {
  if (process.argv.length > 3 || (process.argv[2] && process.argv[2] !== "--test"))
    throw new Error("Pokrenuti bez argumenta za dev ili s --test za test.");
  const skup = process.argv[2] === "--test" ? "test" : "dev";
  const train = await dohvati("train");
  const parovi = train.recenice.flat();
  const pocetak = performance.now();
  const model = new HrLeme(parovi);
  const ucenjeMs = Math.round(performance.now() - pocetak);
  const kljuc = (r: typeof parovi) => r.map(x => x.oblik).join(" ");
  const vidjeno = new Set(train.recenice.map(kljuc));
  const evalSkup = await dohvati(skup);
  const nove = evalSkup.recenice.filter(r => !vidjeno.has(kljuc(r)));
  const primjeri = nove.flat();
  if (!primjeri.length) throw new Error("Nema primjera za provjeru");
  function mjere() { return { n: 0, oblik: 0, samoRjecnik: 0, sNastavcima: 0 }; }
  const sve = mjere(), promijenjene = mjere();
  const nacini: Record<NacinLeme, ReturnType<typeof mjere>> = {
    rjecnik: mjere(), nastavak: mjere(), izvorno: mjere(),
  };
  const start = performance.now();
  for (const { oblik, lema } of primjeri) {
    const x = model.lematiziraj(oblik);
    function pribroji(m: ReturnType<typeof mjere>) {
      m.n++;
      if (oblik === lema) m.oblik++;
      if ((x.nacin === "rjecnik" ? x.lema : oblik) === lema) m.samoRjecnik++;
      if (x.lema === lema) m.sNastavcima++;
    }
    pribroji(sve);
    pribroji(nacini[x.nacin]);
    if (oblik !== lema) pribroji(promijenjene);
  }
  console.log(JSON.stringify({
    korpus: "UD Croatian-SET " + verzija, licenca: "CC BY-SA 4.0", skup,
    train: { tokena: parovi.length, oblika: model.oblika, pravila: model.pravila, ucenjeMs },
    izostavljenoNeslovnihParova: evalSkup.preskoceno,
    izostavljenoRecenicaIzTreninga: evalSkup.recenice.length - nove.length,
    provjeraMs: Math.round(performance.now() - start),
    sve, promijenjene, nacini,
    granice: "Učenje samo iz train. Broje se točne leme na zadanim granicama riječi bez obzira na veličinu slova. Bez POS-a i bez procjene plagijata.",
  }, null, 2));
}
