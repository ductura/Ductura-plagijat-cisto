// Neovisni pokus bez promjene servisa. Izvorni par uvijek je dostupan.
// Usporedba količine, granice i uvjetnosti nije dokaz jednakosti tvrdnji.
import { kandidatParafraze } from "../src/kandidati-parafraze.ts";

// Dio mjerne jedinice nije postotak promjene. Omjer osoba i predmeta
// dopušta se uskim popisom kako se učestalost ne bi pretvorila u udio.
export function ujednaci(t:string) {
  return t.trim().normalize("NFC").replace(/\s+/gu," ")
    .replace(/(\d)\s*%/gu,"$1 posto")
    .replace(/(?<!\p{L})(?:barem|minimalno)(?=\s+\d)/giu,"najmanje")
    .replace(/(?<!\p{L})(?:najviše|maximalno|maksimalno)(?=\s+\d)/giu,"najviše")
    .replace(/(?<!\p{L})(?:jedino|isključivo) ako /giu,"samo ako ")
    .replace(/(?<!\p{L})za (?:jednu )?(četvrtinu|petinu|polovicu|polovinu|desetinu)(?=$|[.,;:!?])/giu,
      (_,dio:string) => "za "+({ četvrtinu:25, petinu:20, polovicu:50, polovinu:50, desetinu:10 } as Record<string,number>)[dio.toLowerCase()]+" posto")
    .replace(/(?<!\p{L})svak(i|a|o) (drug[iao]|četvrt[iao]|pet[iao]|deset[iao])(?= (?:putnik|putnica|ispitanik|ispitanica|korisnik|korisnica|stanovnik|stanovnica|student|studentica|učenik|učenica|radnik|radnica|kuća|kućanstvo|poduzeće|osoba|dijete)(?!\p{L}))/giu,
      (s:string,r:string,broj:string) => broj.at(-1)?.toLowerCase() !== r.toLowerCase() ? s :
        ({drug:50,četvrt:25,pet:20,deset:10} as Record<string,number>)[broj.toLowerCase().slice(0,-1)]+" posto");
}

function oznake(t:string) {
  const s = ujednaci(t).toLowerCase();
  // Jedini broj s neposrednim kvalifikatorom. Intervali i nizovi ostaju za kontekst.
  const broj = [...s.matchAll(/\d+(?:[.,]\d+)?/gu)];
  const prije = broj.length === 1 ? s.slice(0,broj[0].index).trimEnd() : "";
  const odnos = /(?:^| )(najmanje|najviše|više od|manje od|točno|za|na)$/.exec(prije)?.[1];
  const uvjeti = [...s.matchAll(/(?:^| )(samo )?ako /gu)];
  const uvjet = uvjeti.length === 1 ? (uvjeti[0][1] ? "nužan" : "dovoljan") : null;
  const moguce = /(?:^| )(?:mogao|mogla|mogli|moglo|mogle|možda|vjerojatno|moguće je)(?: |$)/u.test(s);
  const plan = /(?:^| )(?:planira|planiraju|namjerava|namjeravaju|predviđa|predviđaju|očekuje|očekuju)(?: |$)/u.test(s);
  const mora = /(?:^| )(?:mora|moraju|obvezno|dužan|dužna|dužni)(?: |$)/u.test(s);
  const smije = /(?:^| )(?:smije|smiju|dopušteno)(?: |$)/u.test(s);
  return {odnos,uvjet,moguce,plan,mora,smije};
}
export function usporediSmisao(upit:string, izvor:string, izvorna:number, obradena:number, prag:number) {
  const prva = kandidatParafraze(upit,izvor,izvorna,null,prag);
  const druga = kandidatParafraze(ujednaci(upit),ujednaci(izvor),obradena,null,prag);
  if (prva.startsWith("pregled-")) return prva;
  if (druga.startsWith("pregled-")) return druga;
  if (prva === "bez-kandidata" && druga === "bez-kandidata") return "bez-kandidata";
  const a = oznake(upit), b = oznake(izvor);
  if (a.uvjet && b.uvjet && a.uvjet !== b.uvjet) return "pregled-uvjetnosti";
  if (a.odnos && b.odnos && a.odnos !== b.odnos) {
    const promjena = (x:string) => x === "za" || x === "na";
    if (promjena(a.odnos) === promjena(b.odnos)) return "pregled-granice";
  }
  if (a.moguce !== b.moguce || a.plan !== b.plan ||
      (a.mora && b.smije) || (a.smije && b.mora)) return "pregled-modalnosti";
  return "kandidat";
}
