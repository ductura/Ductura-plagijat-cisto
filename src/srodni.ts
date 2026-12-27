// Srpski i bosanski izvori. Tekst prilagodjen hrvatskom ima iste recenice, a druge oblike ("vreme", "hiljada", "opština").
// Rijeci izvora zamjenjuju se rijecima samog rada, jedna za jednu, pa redni broj rijeci ostaje isti i u izvjestaju se
// uvijek pokazuje izvorni tekst. Rijec koje u radu nema ostaje kakva jest. Ovdje se nista ne prevodi po smislu.

const SLOVA: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ", е: "e", ж: "ž", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "ć", у: "u", ф: "f", х: "h", ц: "c", ч: "č", џ: "dž", ш: "š" };
const RIJEC = /[\p{L}\p{N}\p{M}\p{Cf}]+/gu;
/** Srpska cirilica u latinicu, samo u tekstu koji je na cirilici; zamijenjena slova u latinicnom radu prepoznaje tekst.ts. */
export function uLatinicu(t: string): string {
  const pocetak = t.slice(0, 20_000), cirilice = (pocetak.match(/[\u0400-\u04ff]/g) ?? []).length;
  if (cirilice * 2 < (pocetak.match(/\p{L}/gu) ?? []).length || cirilice === 0) return t;
  return t.replace(/[\u0400-\u04ff]/g, (z) => { const m = SLOVA[z.toLowerCase()]; return m === undefined ? z : z === z.toLowerCase() ? m : m[0].toUpperCase() + m.slice(1); });
}

/** Hrvatska i srpska ili bosanska osnova. Nastavak ostaje, pa par vrijedi za sve padeze koji ga dijele. */
const OSNOVE: readonly (readonly [string, string])[] = `tisuć hiljad|općin opštin|opć opšt|uopće uopšte|uvjet uslov|utjecaj uticaj|utječ utič|povijest istorij|povijesn istorijsk|povijes histori|europ evrop|sveučiliš univerzitet|sustav sistem|glazb muzik|tijek tok|zrak vazduh|tvrtk firm|tvornic fabrik|obitelj porodic|stoljeć vek|točk tačk|točn tačn|također takođe|tjed nedelj|znanstven naučn|proračun budžet|prosvjed protest|izvješć izveštaj|priopćenj saopštenj|suradnj saradnj|surad sarad|sudjelov učestvov|skupin grup|unatoč uprkos|tko ko|nitko niko|svatko svako|netko neko|kemij hemij|kršćan hrišćan|demokracij demokratij|financij finansij|milijun milion|postotk procent|postotak procenat|inozem inostran|poduzeć preduzeć|poduze preduze|nogomet fudbal|redovit redovn|siječ januar|veljač februar|ožuj mart|travnj april|svibnj maj|lipnj jun|srpnj jul|kolovoz avgust|rujn septemb|listopad oktob|studen novemb|prosin decemb|kazališt pozorišt|vlak voz|kruh hleb|otok ostrv|susta sistem|promidžb propagand|prijenos prenos|osob lic|što šta|vjerojatn verovatn|točka tačka|stajališt stanovišt|primjer primer|odgoj vaspitanj|nazočn prisutn|glede povodom|izravn direktn|neizravn indirektn|usporedb poređenj|usporedi uporedi|udžbeni udžbeni|promatra posmatra|promatr posmatr|vanjsk spoljn|unutarnj unutrašnj|sigurnos bezbednos|sigurnosn bezbednosn|gospodarstv privred|gospodarsk privredn|tijelo telo|zakonodavstv zakonodavstv|stupanj stepen|stupnj stepen|duljin dužin|uporab upotreb|rabi koristi|nakon posle`
  .split("|").map((x) => x.split(" ") as [string, string]).filter(([a, b]) => a !== b);

/** Moguci srpski oblici hrvatske rijeci. Neki nisu prave rijeci; takvi se u izvoru ne pojave, pa ne smetaju. */
function oblici(r: string): string[] {
  const o = new Set<string>(), dodaj = (x: string): void => { if (x !== r && x.length > 1) o.add(x); };
  const jat = [r.replace(/ije(?=.)/g, "e"), r.replace(/([bcčdfghklmnprsštvzž])je/g, "$1e"), r.replace(/ije(?=.)/g, "e").replace(/([bcčdfghklmnprsštvzž])je/g, "$1e"), r.replace(/ije$/, "e"), r.replace(/io$/, "eo"), r.replace(/([bcdmpstvz])je/g, "$1e").replace(/io$/, "eo")];
  for (const x of jat) dodaj(x);
  for (const [a, b] of [["irati", "ovati"], ["irati", "isati"], ["iran", "ovan"], ["iran", "isan"], ["iranj", "ovanj"], ["iranj", "isanj"], ["ira", "uje"], ["iraju", "uju"], ["irao", "ovao"], ["irala", "ovala"], ["irali", "ovali"]]) if (r.includes(a)) dodaj(r.replace(a, b));
  return [...o];
}
const mala = (t: string): string[] => [...t.matchAll(RIJEC)].map((m) => m[0].toLowerCase());

/** Rijeci kojih u hrvatskom standardu nema. "Vremena", "neko" i "rečenica" su i hrvatske, pa ih ovdje nema. */
const BILJEZI = /^(?:gde|ovde|negde|uvek|vreme|posle|ceo|cela|čovek\p{L}*|reč|reči|rečima|uslov\p{L}*|uticaj\p{L}*|opšt\p{L}*|uopšte|takođe|hiljad\p{L}*|saradnj\p{L}*|evrop\p{L}*|istorij\p{L}*|tačn\p{L}*|procen(?:at|ta|ata|tu)|veka|vekova|niko|finansij\p{L}*|hemij\p{L}*|primer|primera|primeri|bezbednos\p{L}*|naučni(?:ci|ka|k)|mesto|mesta|sprovod\p{L}*|sproveden\p{L}*|zahtev\p{L}*|verovatno|obezbed\p{L}*|poslednj\p{L}*|sledeć\p{L}*|deca|dece|uspeh\p{L}*|promen[aeiu]|podel[aeiu]|zavis[ie]|telo|tela|kancelarij\p{L}*|organizovan\p{L}*|definisan\p{L}*|realizovan\p{L}*)$/u;
const NAJMANJE_BILJEGA = 4;
/** Je li izvor na srpskom ili bosanskom: barem cetiri razlicita biljega (u kratkom tekstu manje) i barem tri na tisucu rijeci. */
export function srodan(tekst: string): boolean {
  const r = mala(uLatinicu(tekst.slice(0, 120_000))), razlicitih = new Set<string>();
  let n = 0;
  for (const x of r) if (BILJEZI.test(x)) { n++; razlicitih.add(x); }
  return n > 0 && razlicitih.size >= Math.min(NAJMANJE_BILJEGA, Math.ceil(r.length / 60)) && n * 1000 >= r.length * 3;
}

/** Vraca izvor s rijecima rada; hrvatski izvor vraca nepromijenjen. Broj i red rijeci uvijek su isti. */
export function prilagoditelj(rad: string): (tekst: string) => string {
  const rjecnik = new Set(mala(rad)), par = new Map<string, string>(), poOsnovi: [string, string][] = [];
  for (const r of rjecnik) for (const x of oblici(r)) if (!rjecnik.has(x) && !par.has(x)) par.set(x, r);
  for (const [hr, sr] of OSNOVE) for (const r of rjecnik) if (r.startsWith(hr)) { const x = sr + r.slice(hr.length); if (!rjecnik.has(x)) par.set(x, r); if (sr.length > 3) poOsnovi.push([sr, r]); }
  return (izvor) => {
    if (!srodan(izvor)) return izvor;
    return uLatinicu(izvor).replace(RIJEC, (w) => {
      const m = w.toLowerCase();
      if (rjecnik.has(m)) return w;
      const z = par.get(m) ?? poOsnovi.find(([o]) => m.startsWith(o) && m.length <= o.length + 4)?.[1];
      return z === undefined ? w : w === m ? z : z[0].toUpperCase() + z.slice(1);
    });
  };
}

/** Mjesto u prilagodenom tekstu prevodi u mjesto u izvornome, preko rednog broja rijeci. */
export function mjestaIzvornika(izvorni: string, prilagoden: string): (r: readonly [number, number]) => [number, number] {
  if (izvorni === prilagoden) return ([a, b]) => [a, b];
  const a = [...izvorni.matchAll(RIJEC)], b = [...prilagoden.matchAll(RIJEC)], pocetak = new Map(b.map((m, i) => [m.index, i])), kraj = new Map(b.map((m, i) => [m.index + m[0].length, i]));
  return ([x, y]) => {
    const i = pocetak.get(x), j = kraj.get(y);
    return i === undefined || j === undefined ? [0, 0] : [a[i].index, a[j].index + a[j][0].length];
  };
}

/** Rad kakav bi vjerojatno stajao u srpskom izvoru; sluzi samo trazenju kandidata u indeksu. */
export function kaoSrpski(rad: string): string {
  return rad.replace(RIJEC, (w) => {
    const m = w.toLowerCase(), par = OSNOVE.find(([hr]) => m.startsWith(hr) && (hr.length > 3 || m === hr));
    if (par) return par[1] + m.slice(par[0].length);
    return m.replace(/ije(?=.)/g, "e").replace(/^prije$/, "pre").replace(/(?<!^ob|^sub|^in)([bcčdmpsštvzž])je(?!kt)/g, "$1e").replace(/iran/, "ovan").replace(/irati$/, "ovati");
  });
}
