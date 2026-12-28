// Izolirani pokus za par već dohvaćenih hrvatskih rečenica. Nema bodovanja,
// potiskivanja nalaza ni odluke o preuzimanju. Poziciju vršitelja zaključujemo
// samo iz jednoznačnih oblika u podržanim obrascima jednine, nikad iz redoslijeda.
interface Odnos {
  tip: "uloge" | "uvjet" | "uzrok";
  veza: string;
  od: string;
  do: string;
}

const osobe = new Map<string,{ ime:string; rod:"m"|"ž"; padez:"N"|"A"|"G"|"AG" }>();
for (const ime of ["student","mentor","profesor","učenik","nastavnik","urednik","ravnatelj","radnik",
  "istraživač","autor","recenzent","novinar","liječnik","trener","predstavnik"]) {
  osobe.set(ime,{ime,rod:"m",padez:"N"});
  osobe.set(ime+"a",{ime,rod:"m",padez:"AG"});
}
for (const ime of ["studentica","mentorica","profesorica","učenica","nastavnica","urednica","ravnateljica",
  "radnica","istraživačica","autorica","recenzentica","novinarka","liječnica","trenerica","predstavnica"]) {
  osobe.set(ime,{ime,rod:"ž",padez:"N"});
  osobe.set(ime.slice(0,-1)+"u",{ime,rod:"ž",padez:"A"});
  osobe.set(ime.slice(0,-1)+"e",{ime,rod:"ž",padez:"G"});
}
const glagoli = [
  ["pohvalio","pohvalila","pohvaljen"], ["pozvao","pozvala","pozvan"],
  ["prijavio","prijavila","prijavljen"], ["odabrao","odabrala","odabran"],
  ["preporučio","preporučila","preporučen"], ["zaposlio","zaposlila","zaposlen"],
  ["upozorio","upozorila","upozoren"], ["podržao","podržala","podržan"],
  ["ispitao","ispitala","ispitan"], ["odbio","odbila","odbijen"],
  ["imenovao","imenovala","imenovan"], ["kritizirao","kritizirala","kritiziran"],
];

function uloge(t:string): Odnos | undefined {
  const r = t.split(" ");
  const pasiv = r.length === 6 && r[3] === "od" && r[4] === "strane";
  if ((!pasiv && r.length !== 4) || !["je","nije"].includes(r[1])) return;
  const x = osobe.get(r[0]), y = osobe.get(r[r.length-1]);
  if (!x || !y || x.ime === y.ime) return;
  const akter = pasiv || x.padez !== "N" ? y : x;
  const objekt = akter === x ? y : x;
  if (pasiv ? (objekt.padez !== "N" || !akter.padez.includes("G"))
            : (akter.padez !== "N" || !objekt.padez.includes("A"))) return;
  const v = glagoli.find(([m,z,p]) =>
    r[2] === (pasiv ? p+(objekt.rod === "ž" ? "a" : "") : akter.rod === "ž" ? z : m));
  if (v) return { tip:"uloge", veza:r[1]+" "+v[0], od:akter.ime, do:objekt.ime };
}

// Samo dvije doslovno očuvane surečenice i jedan jednoznačan veznik.
// "Ako A, B" i "B ako A" označavaju isti smjer. Slično vrijedi za uzrok.
// Ne tumačimo nužne uvjete ("samo ako"), dvosmislene i višestruke veze.
function zavisna(t:string): Odnos | undefined {
  if (!/^[\p{L}\p{M}\d ,]+$/u.test(t) ||
      /(?:^| )(?:samo ako|jedino ako|ako i samo ako|ali|osim|premda|iako|ukoliko|ili|možda|navodno)(?: |$)/u.test(t)) return;
  const veze = [...t.matchAll(/(?:^| )(ako|jer|zato što|zbog toga što) /gu)];
  if (veze.length !== 1) return;
  const m = veze[0], tip = m[1] === "ako" ? "uvjet" : "uzrok";
  const ostatak = t.slice(m.index + m[0].length);
  let od:string, do_:string;
  if (m.index === 0) {
    if (m[1] === "jer" || ostatak.split(",").length !== 2) return;
    [od, do_] = ostatak.split(",").map(x => x.trim());
    if (tip === "uvjet") do_ = do_.replace(/^onda /,"");
  } else {
    od = ostatak;
    do_ = t.slice(0,m.index).replace(/,$/,"");
  }
  if ([od,do_].some(x => x.includes(",") || x.split(" ").length < 2) || od === do_) return;
  return {tip,veza:tip,od,do:do_};
}

function odnos(tekst:string) {
  const t = tekst.normalize("NFC").trim().toLowerCase().replace(/\.$/,"").replace(/\s+/gu," ");
  return uloge(t) ?? zavisna(t);
}

export function obrati(upit:string, izvor:string) {
  const a = odnos(upit), b = odnos(izvor);
  const usporedivo = a && b && a.tip === b.tip && a.veza === b.veza;
  const obrat = usporedivo && a.od === b.do && a.do === b.od;
  const isti = usporedivo && a.od === b.od && a.do === b.do;
  return { upit, izvor, pregled: obrat ? a.tip : null, istiSmjer: !!isti };
}
