// HAZU, Zavod za znanstveni i umjetnički rad u Osijeku, Zbornik radova
// Znanstvenog sabora Slavonije i Baranje (2025). Autori i naslovi na str. VII–XII.
// CC BY 4.0, https://creativecommons.org/licenses/by/4.0/
// Za pokus se uklanjaju zaglavlja i tekst dijeli na blokove. Bez izvoza teksta.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { PristojnaMreza } from "../src/uvoz/mreza.ts";

const izdavac = "https://zssib.hr/index.php/hr/zbornik-radova/";
const pdf = "https://zssib.hr/images/zbornik_zssib.pdf";
const verzija = "e257d4ae7806aee255a0d5dacdd183de2295a3249416452cbf7d6b1ae2eb4ec6";

export function podijeliSabor(tekst: string) {
  const stranice = tekst.split("\f");
  if (!stranice.at(-1)?.trim()) stranice.pop();
  if (stranice.length !== 1736) throw Error("Nepotpun zbornik");
  const sadrzaj = stranice.slice(6,12).join("\n");
  const od = Array.from(sadrzaj.matchAll(/\.{2,}\s*(\d+)/g), x => Number(x[1]));
  if (od.length !== 65 || od[0] !== 1 || od.at(-1) !== 1687)
    throw Error("Promjena sadržaja zbornika");
  const otisci = new Set<string>();
  return od.map((prva, i) => {
    const doStranice = od[i+1] ?? 1719;
    // Arapski broj 1 počinje na 19. fizičkoj stranici. Na granici
    // provjeravamo tiskani broj, a na kraju izbacujemo razdjelnike sekcija.
    const dio = stranice.slice(17+prva, 17+doStranice);
    if (!new RegExp("Baranje\\s*\\|\\s*"+prva+"\\b").test(dio[0] ?? ""))
      throw Error("Nepodudarna početna stranica");
    while (dio.length && dio.at(-1)!.trim().length < 120) dio.pop();
    if (dio.length < 3 || dio.some(s => s.trim().length < 120))
      throw Error("Nepročitana stranica unutar rada");
    const s = dio.join("\n").replace(/Zbornik radova Znanstvenog sabora Slavonije i Baranje\s*\|\s*\d+|\d+\s*\|\s*Znanstveni sabor Slavonije i Baranje/g," ")
      .replace(/(\p{L})-\n(\p{Ll})/gu,"$1$2").normalize("NFC").toLowerCase();
    const rijeci = s.match(/\p{L}+/gu) ?? [];
    const hr = rijeci.filter(x => /^(i|je|su|na|u|da|od|za|se|koji|koja|ili|prema|iz)$/.test(x)).length;
    if (rijeci.length < 1000 || hr < rijeci.length * 0.045 || !/[čćžđš]/.test(s))
      throw Error("Nije potvrđen cjelovit hrvatski tekst");
    const otisak = createHash("sha256").update(rijeci.join(" ")).digest("hex");
    if (otisci.has(otisak)) throw Error("Ponovljen rad");
    otisci.add(otisak);
    const blokovi: string[] = [];
    for (let k=0; k<rijeci.length; k+=96) blokovi.push(rijeci.slice(k,k+96).join(" "));
    return { prva, zadnja: prva + dio.length - 1, otisak, blokovi };
  });
}

export function obradiSabor(b: Uint8Array) {
  if (createHash("sha256").update(b).digest("hex") !== verzija)
    throw Error("Nepoznata verzija zbornika");
  const t = execFileSync("pdftotext", ["-enc","UTF-8","-","-"], {input:b, encoding:"utf8", maxBuffer:16*1024*1024, timeout:120000});
  return podijeliSabor(t);
}

export async function sabor() {
  const m = new PristojnaMreza();
  const uvjeti = new TextDecoder().decode(await m.dohvati(izdavac+"o-zborniku-radova"));
  if (!uvjeti.includes("Creative Commons Attribution 4.0 International (CC BY 4.0)"))
    throw Error("Licenca nije potvrđena");
  const popis = new TextDecoder().decode(await m.dohvati(izdavac+"zbornik-i-knjiga-sazetaka"));
  if (!popis.includes('href="'+pdf+'"')) throw Error("Promjena adrese izdanja");
  return obradiSabor(await m.dohvati(pdf));
}
if (import.meta.main) {
  const radovi = await sabor();
  console.log({ radova:radovi.length, stranica:radovi.reduce((n,x)=>n+x.zadnja-x.prva+1,0), verzija });
}
