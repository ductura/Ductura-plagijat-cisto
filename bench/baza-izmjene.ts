// Koliko odlomaka agent nadje samo iz baze: doslovnih i s izmijenjenom svakom k-tom rijeci. Bez mreze.
//   node bench/baza-izmjene.ts put/do/baze.sqlite [radova=60]
// Zasebno se vidi sto bi motor nasao da izvor dobije izravno (gornja granica) i sto nadje pretraga baze.
import { DatabaseSync } from "node:sqlite";
import { brotliDecompressSync } from "node:zlib";
import { provjeriPodudarnost, ZbirkaUMemoriji } from "../src/provjera.ts";
import { Pamcenje } from "../src/agent/pamcenje.ts";

const [put, koliko = "60"] = process.argv.slice(2);
let s = 7; const slucajno = (n: number) => (s = (s * 1_103_515_245 + 12_345) % 2_147_483_648) % n;
const b = new DatabaseSync(put, { readOnly: true }), pam = new Pamcenje(put);
const idevi = (b.prepare("SELECT id FROM stranica WHERE rijeci > 250 AND tekst IS NOT NULL ORDER BY id").all() as { id: number }[]).map((x) => x.id);
const uzmi = b.prepare("SELECT url, tekst FROM stranica WHERE id = ?"), ZAMJENE = "ovdje uglavnom ponekad zatim svakako donekle upravo naime".split(" ");
const stranice: { url: string; tekst: string }[] = [];
while (stranice.length < Number(koliko)) {
  const x = uzmi.get(idevi[slucajno(idevi.length)]) as { url: string; tekst: Uint8Array }, tekst = brotliDecompressSync(x.tekst).toString();
  if ((tekst.match(/[čćžšđ]/gi)?.length ?? 0) > tekst.length * 0.01) stranice.push({ url: x.url, tekst });
}
const vlastiti = "U ovom se poglavlju opisuje postupak kojim su prikupljeni podaci te se obrazlaže zašto je odabran upravo takav uzorak ispitanika.";
for (const k of [0, 12, 8, 6, 5, 4]) {
  let motor = 0, baza = 0, prvi = 0, ms = 0, najvise = 0;
  for (const { url, tekst } of stranice) {
    const r = tekst.split(/\s+/), od = Math.floor((r.length - 80) / 2);
    const odlomak = r.slice(od, od + 80).map((w, i) => (k && i % k === k - 1 ? ZAMJENE[(i / k | 0) % ZAMJENE.length] : w)).join(" "), rad = `${vlastiti}\n\n${odlomak}\n\n${vlastiti}`;
    const ima = provjeriPodudarnost(rad, new ZbirkaUMemoriji([{ id: "x", vrsta: "izvor", tekst }])).podudaranja.length > 0;
    const t = performance.now(), kand = pam.kandidati(rad), d = performance.now() - t;
    ms += d; najvise = Math.max(najvise, d);
    const i = kand.findIndex((x) => x.url === url);
    if (ima) motor++;
    if (ima && i >= 0) baza++;
    if (i === 0) prvi++;
  }
  console.log(`${k ? `svaka ${k}. riječ` : "doslovno"}: motor ${motor}/${koliko}, iz baze ${baza}, prvi ${prvi}, ${(ms / Number(koliko)).toFixed(1)} ms (najviše ${najvise.toFixed(0)})`);
}
pam.zatvori();
