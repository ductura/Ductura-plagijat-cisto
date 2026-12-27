// Koliko Brave pronalazi hrvatske izvore? 30 izmišljenih radova, 72 umetnuta
// odlomka s poznatom adresom, 6 čistih kontrola. Opis: docs/31.
//   node bench/mjerenje-web-tocnost.ts izvori      dohvat izvora u podaci/web-tocnost/
//   node bench/mjerenje-web-tocnost.ts proba 1     pretraga prvih N radova
//   node bench/mjerenje-web-tocnost.ts mjeri       sve, najviše 1000 zahtjeva
// Rezultati tražilice se ne spremaju, samo ocjena: nađeno ili ne i na kojem mjestu.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pripremiUpiteZaFraze } from "../src/javni.ts";
import { BravePretraga, PretragaStala } from "../src/pretraga-brave.ts";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { procitajRad } from "../src/citanje/index.ts";
import { dozvolaIzvora } from "../src/uvoz/dozvola.ts";
import { citajKatalog } from "../src/uvoz/katalog.ts";
import { HostOdbio, PristojnaMreza } from "../src/uvoz/mreza.ts";
import { adreseTeksta } from "../src/uvoz/uvoz.ts";
import { hrvatski, istaAdresa, istiNiz, izdvoji, IZVORA_PO_VRSTI, PREINAKE, slozi, slucajni, VRSTE_IZVORA, type Izvor, type VrstaIzvora } from "./mjere/web.ts";

/** Skupovi izvora koji nisu koristeni pri podesavanju: SKUP=novi, a zatim SKUP=treci. */
const SKUP = process.env.SKUP ?? "", NOVI = SKUP !== "";
const MAPA = `podaci/web-tocnost${NOVI ? `-${SKUP}` : ""}`, IZVORI = `${MAPA}/izvori.json`;
const NAJVISE_ZAHTJEVA = 1000, UPITA_PO_RADU = 16;
// Namjerno pomiješane poznate i slabo čitane teme.
const WIKI = ["Karlovac", "Vukovar", "Sinj", "Lastovo", "Medvednica", "Kupa", "Vransko_jezero", "Papuk", "Učka", "Glagoljica", "Marin_Držić", "Ivana_Brlić-Mažuranić",
  "Tin_Ujević", "Andrija_Mohorovičić", "Slavoljub_Penkala", "Banovina_Hrvatska", "Vojna_krajina", "Seljačka_buna", "Sinjska_alka", "Licitar", "Čipka", "Tambura", "Fotosinteza",
  "Inflacija", "Demokracija", "Sociologija", "Potres", "Željeznica", "Pčela", "Maslina", "Hrvatski_sabor", "Dubrovačka_Republika", "Zadarska_županija", "Varaždin"];
// Prvi broj svake godine: oznake su sigurne jer numeracija kreće od 1.
const NN = ({ novi: [2, 5, 9], treci: [3, 6, 10] }[SKUP] ?? [1, 4, 7]).flatMap((c) => Array.from({ length: 14 }, (_, i) => `${2012 + i}_01_1_${c}`));

const entiteti: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", ndash: "-", mdash: "-", bdquo: "„", rdquo: "”", ldquo: "“" };
const bezOznaka = (h: string) => h.replace(/<(style|script|sup)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, "")
  .replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&(\w+);/g, (c, n) => entiteti[n] ?? c).replace(/\s+/g, " ").trim();
const odlomciStranice = (h: string) => [...h.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => bezOznaka(m[1])).filter((x) => x.length > 60).join("\n\n");

async function dohvatiIzvore(): Promise<void> {
  await mkdir(MAPA, { recursive: true });
  const izvori: Izvor[] = await readFile(IZVORI, "utf8").then(JSON.parse, () => []);
  // Svaki host ima svoju mrežu: pauza po hostu ostaje, a hostovi se ne čekaju.
  const mreza = new PristojnaMreza(), mrezaStranica = { wikipedija: new PristojnaMreza(), "narodne-novine": new PristojnaMreza() };
  const ima = (v: VrstaIzvora) => izvori.filter((i) => i.vrsta === v).length;
  const treba = (v: VrstaIzvora) => ima(v) < IZVORA_PO_VRSTI;
  const dodaj = async (i: Izvor) => {
    if (izvori.some((x) => x.id === i.id) || !hrvatski(i.tekst) || PREINAKE.some((p) => !izdvoji(i.tekst, p, slucajni(1)))) { console.log("neupotrebljivo", i.id, i.tekst.length, hrvatski(i.tekst) ? "bez odlomka" : "jezik"); return; }
    izvori.push(i);
    await writeFile(IZVORI, JSON.stringify(izvori));
    console.log(i.vrsta, ima(i.vrsta), i.id);
  };
  const stranica = async (vrsta: keyof typeof mrezaStranica, url: string) => {
    if (!treba(vrsta) || izvori.some((i) => i.id === url)) return;
    try { await dodaj({ id: url, vrsta, adrese: [url], tekst: odlomciStranice(new TextDecoder().decode(await mrezaStranica[vrsta].dohvati(url))) }); }
    catch (g) { if (g instanceof HostOdbio) throw g; console.log("preskočeno", url, (g as Error).message); }
  };
  const hrcak = async () => {
    for (const od of SKUP === "treci" ? ["2023-11-15", "2022-10-12", "2025-06-18", "2021-03-10"] : NOVI ? ["2024-03-05", "2021-11-03", "2025-04-08", "2020-05-06"] : ["2023-06-07", "2024-09-10", "2025-10-01", "2022-03-01"]) {
      if (!treba("hrcak-sazetak") && !treba("hrcak-pdf")) return;
      for await (const s of citajKatalog("hrcak", mreza, { od, najviseStranica: 6 })) {
        for (const z of s.zapisi) {
          const adresa = z.identifikatori?.find((x) => /hrcak\.srce\.hr\/\d+$/.test(x));
          if (!adresa || izvori.some((i) => i.adrese.includes(adresa))) continue;
          const pdf = adreseTeksta(z);
          if (treba("hrcak-pdf") && pdf.length > 0 && dozvolaIzvora(z.prava ?? []).ok) {
            try {
              const c = await procitajRad(await mreza.dohvati(pdf[0]));
              // Odlomak iz sažetka ne bi mjerio čitanje PDF-a, pa početak rada ispada.
              if (c.ok) await dodaj({ id: `pdf:${z.identifikator}`, vrsta: "hrcak-pdf", adrese: [adresa, ...pdf], tekst: c.rad.tekst.slice(Math.floor(c.rad.tijeloDo / 3), c.rad.tijeloDo).replace(/-\n/g, "").replace(/\n/g, " ") });
            } catch (g) { if (g instanceof HostOdbio) throw g; console.log("preskočeno", pdf[0], (g as Error).message); }
          } else if (treba("hrcak-sazetak") && hrvatski(z.sazetak ?? "")) await dodaj({ id: z.identifikator, vrsta: "hrcak-sazetak", adrese: [adresa, ...pdf], tekst: z.sazetak! });
        }
        if (!treba("hrcak-sazetak") && !treba("hrcak-pdf")) return;
      }
    }
  };
  const samo = process.argv[3];
  const poslovi = samo === "hrcak" ? [hrcak] : [
    // Wikipedija je odbila (429), pa se u novom skupu ne dira.
    async () => { if (!NOVI) for (const t of WIKI) await stranica("wikipedija", `https://hr.wikipedia.org/wiki/${encodeURIComponent(t)}`); },
    async () => { for (const c of NN) await stranica("narodne-novine", `https://narodne-novine.nn.hr/clanci/sluzbeni/${c}.html`); },
    hrcak,
  ];
  for (const r of await Promise.allSettled(poslovi.map((p) => p()))) if (r.status === "rejected") console.log("prekinuto:", String(r.reason));
  console.log(Object.fromEntries(VRSTE_IZVORA.map((v) => [v, `${ima(v)}/${IZVORA_PO_VRSTI}`])));
}

type Nacin = "navodnici" | "bez-navodnika";
interface Ocjena { rad: string; odlomak: number; nacin: Nacin; mjesto: number; drugdje: boolean; greska?: string }

async function mjeri(radova: number): Promise<void> {
  const izvori: Izvor[] = JSON.parse(await readFile(IZVORI, "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
  const radovi = slozi(izvori).slice(0, radova);
  const brave = new BravePretraga({ najviseZahtjeva: NAJVISE_ZAHTJEVA });
  const ocjene: Ocjena[] = [];
  let stalo: string | undefined;
  petlja: for (const rad of radovi) for (const { fraza, upit, recenica } of pripremiUpiteZaFraze(rad.tekst, { maxUpita: UPITA_PO_RADU })) {
    const odlomak = rad.odlomci.findIndex((o) => o.tekst.includes(recenica)), o = rad.odlomci[odlomak];
    for (const [nacin, q] of [["navodnici", upit], ["bez-navodnika", fraza]] as [Nacin, string][]) {
      try {
        const r = await brave.trazi(q), adrese = o ? poId.get(o.izvor)!.adrese : [];
        const izvorniTekst = o ? poId.get(o.izvor)!.tekst : rad.tekst;
        ocjene.push({ rad: rad.id, odlomak, nacin, mjesto: r.findIndex((x) => adrese.some((a) => istaAdresa(a, x.poveznica))) + 1,
          drugdje: r.some((x) => !adrese.some((a) => istaAdresa(a, x.poveznica)) && istiNiz(x.sazetak ?? "", o ? sirina(izvorniTekst, recenica, o.preinaka) : recenica)) });
      } catch (g) {
        if (g instanceof PretragaStala) { stalo = g.message; break petlja; }
        ocjene.push({ rad: rad.id, odlomak, nacin, mjesto: 0, drugdje: false, greska: (g as Error).message });
      }
    }
    process.stderr.write(`\r${rad.id} zahtjeva ${brave.zahtjeva}  `);
  }
  const odlomci = radovi.flatMap((r) => r.odlomci.map((o, n) => {
    const z = provjeriPodudarnost(o.tekst, new ZbirkaUMemoriji([{ id: "i", vrsta: "izvor", tekst: poId.get(o.izvor)!.tekst }]));
    const po = (nacini: Nacin[]) => {
      const m = ocjene.filter((x) => x.rad === r.id && x.odlomak === n && nacini.includes(x.nacin));
      return { trazen: m.length > 0, izvor: m.some((x) => x.mjesto > 0), prvih5: m.some((x) => x.mjesto > 0 && x.mjesto <= 5), bilogdje: m.some((x) => x.mjesto > 0 || x.drugdje) };
    };
    return { rad: r.id, vrsta: o.vrsta, preinaka: o.preinaka, motor: z.podudarneRijeci > 0, navodnici: po(["navodnici"]), bez: po(["bez-navodnika"]), oba: po(["navodnici", "bez-navodnika"]) };
  }));
  const zbroj = (x: typeof odlomci) => ({ odlomaka: x.length, trazeno: x.filter((o) => o.oba.trazen).length, motorPotvrduje: x.filter((o) => o.motor).length,
    navodnici: x.filter((o) => o.navodnici.izvor).length, bezNavodnika: x.filter((o) => o.bez.izvor).length, oba: x.filter((o) => o.oba.izvor).length,
    obaPrvih5: x.filter((o) => o.oba.prvih5).length, obaBiloGdje: x.filter((o) => o.oba.bilogdje).length });
  const izmisljene = ocjene.filter((x) => x.odlomak < 0);
  const ishod = { datum: new Date().toISOString().slice(0, 10), radova: radovi.length, zahtjeva: brave.zahtjeva, cijenaUsd: brave.zahtjeva * 0.005, stalo, greske: ocjene.filter((x) => x.greska).length,
    ukupno: zbroj(odlomci), poVrsti: Object.fromEntries(VRSTE_IZVORA.map((v) => [v, zbroj(odlomci.filter((o) => o.vrsta === v))])),
    poPreinaci: Object.fromEntries(PREINAKE.map((p) => [p, zbroj(odlomci.filter((o) => o.preinaka === p))])),
    izmisljene: { upita: izmisljene.length, laznihNizova: izmisljene.filter((x) => x.drugdje).length }, odlomci };
  const put = radova < 30 || stalo ? `${MAPA}/proba.json` : "bench/rezultati-web-tocnost.json";
  await writeFile(put, JSON.stringify(ishod, null, 1) + "\n");
  console.log(`\n${put}`); const { odlomci: _, ...kratko } = ishod; console.log(JSON.stringify(kratko, null, 1));
}

/** Doslovan tekst traži se točno ta rečenica, a kod izmijenjenog bilo koji dio izvora. */
const sirina = (izvor: string, recenica: string, preinaka: string) => (preinaka === "izmijenjeno" ? izvor : recenica);

/** Najdulja rečenica odlomka, najviše 25 riječi. Drugi krug su isti upiti u navodnicima, samo za promašaje. */
async function rucno(naredba: "upiti" | "ocijeni"): Promise<void> {
  const izvori: Izvor[] = JSON.parse(await readFile(IZVORI, "utf8")), poId = new Map(izvori.map((i) => [i.id, i]));
  const odlomci = slozi(izvori).flatMap((r) => r.odlomci), citaj = (k: number): Promise<Record<string, string[]>> => readFile(`${MAPA}/adrese-${k}.json`, "utf8").then(JSON.parse, () => ({}));
  const krug = [await citaj(1), await citaj(2)];
  const mjesto = (k: number, i: number) => (krug[k][i] ?? []).findIndex((a) => poId.get(odlomci[i].izvor)!.adrese.some((b) => istaAdresa(a, b))) + 1;
  if (naredba === "upiti") {
    const drugi = Object.keys(krug[0]).length > 0;
    const upiti = odlomci.map((o, i) => ({ i, q: pripremiUpiteZaFraze(o.tekst, { maxUpita: 1 })[0] })).filter(({ i }) => !drugi || mjesto(0, i) === 0);
    console.log(JSON.stringify(upiti.map(({ i, q }) => ({ id: i, upit: drugi ? q.upit : q.fraza })), null, 1));
    return;
  }
  const ocjene = odlomci.map((o, i) => ({ vrsta: o.vrsta, preinaka: o.preinaka, trazeno: i in krug[0], prvi: mjesto(0, i), drugi: mjesto(1, i),
    motor: provjeriPodudarnost(o.tekst, new ZbirkaUMemoriji([{ id: "i", vrsta: "izvor", tekst: poId.get(o.izvor)!.tekst }])).podudarneRijeci > 0 }));
  const zbroj = (x: typeof ocjene) => ({ odlomaka: x.length, trazeno: x.filter((o) => o.trazeno).length, prviUpit: x.filter((o) => o.prvi > 0).length,
    uzNavodnike: x.filter((o) => o.prvi > 0 || o.drugi > 0).length, prvih5: x.filter((o) => [o.prvi, o.drugi].some((m) => m > 0 && m <= 5)).length, motorPotvrduje: x.filter((o) => o.motor).length });
  const ishod = { datum: new Date().toISOString().slice(0, 10), pretraga: "Claude WebSearch", ukupno: zbroj(ocjene),
    poVrsti: Object.fromEntries(VRSTE_IZVORA.map((v) => [v, zbroj(ocjene.filter((o) => o.vrsta === v))])),
    poPreinaci: Object.fromEntries(PREINAKE.map((v) => [v, zbroj(ocjene.filter((o) => o.preinaka === v))])),
    krizno: Object.fromEntries(VRSTE_IZVORA.map((v) => [v, Object.fromEntries(PREINAKE.map((p) => { const x = zbroj(ocjene.filter((o) => o.vrsta === v && o.preinaka === p)); return [p, `${x.uzNavodnike}/${x.odlomaka}`]; }))])) };
  await writeFile("bench/rezultati-web-claude.json", JSON.stringify(ishod, null, 1) + "\n");
  console.log(JSON.stringify(ishod, null, 1));
}

const [, , naredba, n] = process.argv;
if (naredba === "izvori") await dohvatiIzvore();
else if (naredba === "proba") await mjeri(Number(n ?? 1));
else if (naredba === "mjeri") await mjeri(30);
else if (naredba === "upiti" || naredba === "ocijeni") await rucno(naredba);
else throw new Error("naredba je izvori, proba, mjeri, upiti ili ocijeni");
