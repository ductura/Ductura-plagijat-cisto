// Svi tekstovi izvjestaja na jednom mjestu. Rijeci iz Rjecnika (Ducturin
// popis nepozeljnih rijeci) ovdje ne smiju postojati; provjerava test.
export const KATEGORIJE = {
  "uncited": { naziv: "Bez navoda izvora", opis: "Riječi se podudaraju, a uz odlomak nema navoda.", broji: true },
  "cited-without-quotes": { naziv: "Navod bez navodnika", opis: "Izvor je naveden, ali doslovan tekst nije u navodnicima.", broji: true },
  "own-earlier": { naziv: "Vlastiti raniji rad", opis: "Podudara se s ranijim radom iste osobe.", broji: true },
  "correctly-cited": { naziv: "Citat s navodom", opis: "U navodnicima je i ima izvor. Ne ulazi u postotak.", opisBroji: "U navodnicima je i ima izvor. Uz ove postavke ulazi u postotak.", broji: false },
};
/** Sto student moze uciniti; ne savjetuje kako promijeniti tekst da se podudaranje ne vidi. */
export const POPRAVAK = {
  "uncited": "Ako je tekst preuzet doslovno, stavite ga u navodnike i navedite izvor. Ako je misao prepričana, uz nju navedite izvor.",
  "cited-without-quotes": "Doslovno preuzet tekst stavite u navodnike. Navod koji već stoji ostaje.",
  "own-earlier": "Navedite raniji rad i s nastavnikom provjerite smije li se isti tekst ponovno predati.",
};
/** Stoji izvan kategorija podudaranja jer se ne broji ni u jedan zbroj. */
export const ZNACENJE = { naziv: "Moguća sličnost po značenju", opis: "Rečenica govori slično kao izvor, drugim riječima ili na drugom jeziku. Ne ulazi u postotak." };
/** Dijelovi rada koji se ne usporedjuju; mjesta se uvijek mogu otvoriti. */
export const IZUZETO = { literatura: "Popis literature", biljeska: "Bilješke samo s podacima o izvoru", predlozak: "Predložak zadatka i stalne fraze", propis: "Tekst propisa", ustaljeno: "Ustaljene formulacije koje stoje na mnogo mjesta", adresa: "Web-adrese i stavke literature u tekstu" };
/** Podudaranje unutar popisa literature; vidi se tek kad se popis ukljuci u postavkama. */
export const U_LITERATURI = { naziv: "U popisu literature", opis: "Isti zapis izvora stoji i u drugom radu." };
export const POSTAVKE = {
  naslov: "Postavke",
  uvod: "Promjena se računa odmah i ne mijenja rad ni spremljenu provjeru. Zadani postotak ostaje zapisan.",
  predlosci: { zadano: ["Zadano", "Bez literature, propisa i urednih citata"], dulji: ["Samo dulje", "Od 15 riječi, izvori od 1 %"], sve: ["Sve", "Ulazi i literatura i citati"] },
  ulazi: "Što ulazi u postotak",
  dijelovi: { literatura: "Popis literature", biljeska: "Bilješke s podacima o izvoru", adresa: "Web-adrese i stavke literature u tekstu", propis: "Tekst propisa", ustaljeno: "Ustaljene formulacije", predlozak: "Predložak zadatka" },
  najmanje: "Najkraće podudaranje",
  odRijeci: (n) => `${n} riječi`,
  najmanjiIzvor: "Izvori s malim udjelom",
  odPostotka: (n) => (n === 0 ? "prikaži sve" : `izostavi ispod ${n} %`),
  vrste: "Koji se izvori gledaju",
  vrsta: { rad: "Znanstveni i završni radovi", stranica: "Internetske stranice" },
  bez: (p) => `bez toga ${p}`,
  sTim: (p) => `s tim ${p}`,
  zadani: (p) => `Uz zadane postavke: ${p}.`,
  vrati: "Vrati zadane postavke",
  oznaceno: "Što je označeno u tekstu",
};
/** Sto je drugacije od zadanog, recenicom koja stoji uz postotak i u ispisu. */
export function opisPostavki(s, zadano) {
  const naziv = (k) => KATEGORIJE[k].naziv.toLowerCase(), popis = [
    [...s.kategorije.filter((k) => !zadano.kategorije.includes(k)).map(naziv), ...s.dijelovi.map((d) => POSTAVKE.dijelovi[d].toLowerCase())],
    [...zadano.kategorije.filter((k) => !s.kategorije.includes(k)).map(naziv), ...s.bezVrsta.map((v) => POSTAVKE.vrsta[v].toLowerCase())],
  ];
  return [popis[0].length > 0 && `Ulazi i: ${popis[0].join(", ")}.`, popis[1].length > 0 && `Ne ulazi: ${popis[1].join(", ")}.`,
    s.najmanje !== zadano.najmanje && `Najmanje ${POSTAVKE.odRijeci(s.najmanje)} u nizu.`, s.najmanjiIzvor > 0 && `Bez izvora ispod ${s.najmanjiIzvor} %.`].filter(Boolean).join(" ");
}
export const RAZLOZI = {
  "bez-teksta": "Datoteka nema čitljiv tekst. Skenirane stranice treba pretvoriti u tekst i učitati ponovno.",
  "nepoznat-format": "Format datoteke nije podržan. Učitajte DOCX, PDF ili običan tekst.",
  "zasticena-datoteka": "Datoteka je zaštićena lozinkom ili je u starom formatu DOC. Spremite je na uređaj kao DOCX ili PDF bez lozinke.",
  "ostecena-datoteka": "Datoteka se ne može otvoriti. Izvezite je ponovno iz programa u kojem je napisana.",
  "preslozena-datoteka": "Datoteka je presložena za provjeru. Spremite je ponovno kao DOCX ili PDF i pokušajte opet.",
  "prevelika-datoteka": "Datoteka je prevelika za provjeru.",
  "premalo-teksta": "U datoteci ima premalo teksta za usporedbu.",
};
export const GRESKE = {
  401: "Prijavite se pa otvorite izvještaj ponovno.",
  409: "Pretraga interneta još traje. Pokušajte kad izvještaj bude potpun.",
  404: "Izvještaj nije pronađen ili nemate pristup.",
};
export const T = {
  naslov: "Provjera podudarnosti",
  nijeProvjeren: "Rad nije provjeren",
  prviRezultat: "Ovo je prvi rezultat. Pretraga interneta još traje, pa se izvještaj može promijeniti. Dopunit će se sam.",
  bezPodudaranjaZasad: "Zasad nema podudaranja. Pretraga interneta još traje.",
  uTijeku: "Provjera je u tijeku. Izvještaj će se prikazati sam.",
  nijeUspjelo: "Provjera nije uspjela. Pokrenite je ponovno.",
  promijenjen: "Rad se promijenio nakon provjere. Pokrenite novu provjeru.",
  raniji: "Zadnji izračun",
  ranijiNapomena: "Vrijedi za inačicu rada koja je tada provjerena, ne nužno za sadašnju.",
  greska: "Izvještaj se nije učitao. Provjerite vezu i pokušajte ponovno.",
  prijePredaje: "Provjera prije predaje. Vidi je samo student.",
  napomena: "Postotak pokazuje koliko se riječi podudara s pronađenim izvorima. Ne govori o autorstvu ni o namjeri. Zaključak donosi nastavnik.",
  izuzetoNapomena: "Ovi dijelovi nisu uspoređeni s izvorima. U tekstu su sivi.",
  bezPodudaranja: "U dostupnim izvorima nema podudaranja.",
  znacenjeNapomena: "Dvoje ljudi može neovisno napisati istu misao. Usporedite oba teksta.",
  znacenjeKasnije: "Ova usporedba dolazi s konačnim izvještajem.",
  znacenjeNijeProvedeno: "Usporedba po značenju nije provedena.",
  bezZnacenja: "Nema rečenica sa sličnim značenjem.",
  uzNavod: "uz rečenicu je navod",
  bezNavoda: "uz rečenicu nema navoda",
  drugiRad: "Drugi rad",
  vlastitiRad: "Raniji rad iste osobe",
  original: "Otvori originalni PDF",
  naMjestu: "Otvori izvornu adresu",
  kopija: "Otvori izvor s crvenom oznakom",
  sviIzvori: "Svi izvori",
  prethodno: "Prethodno",
  sljedece: "Sljedeće",
  pokazi: "Pokaži u radu",
  uRadu: "U radu",
  uIzvoru: "U izvoru",
  zasto: "Zašto je označeno",
  zamijenjeno: "Zamijenjene riječi",
  josZamjena: (n) => `Još zamjena: ${n}.`,
  popravak: "Kako urediti",
  zapisIzvora: "Podaci o izvoru za popis literature",
  zapisPomoc: "Oblik zapisa uskladite s uputama fakulteta.",
  prenesi: "Prenesi u međuspremnik",
  preneseno: "Preneseno",
  prvoPogledajte: "Prvo pogledajte",
  prvoNapomena: "Najdulja podudaranja, s prednošću onih bez navoda. Ostala su u popisu izvora.",
  gdjeTrazeno: "Gdje je traženo",
  gdjeNije: "Nije traženo",
  nijeTrazeno: ["knjige i članci koji nisu slobodno dostupni", "neobjavljeni radovi drugih studenata", "tekst preveden s drugog jezika"],
  nijeTrazenoNapomena: "Podudaranje s tim izvorima ova provjera ne može pokazati.",
  samoOdlomak: "Iz drugog rada vide se samo odlomak, kolegij i akademska godina.",
  filtriNapomena: "Odabir mijenja samo prikaz. Postotak ostaje isti.",
  bezOdlomka: "Odlomak izvora nije dostupan.",
  iskljuci: "Isključi izvor",
  vrati: "Vrati izvor",
  razlog: "Razlog isključenja",
  razlogPomoc: "Najmanje 5 znakova. Razlog vidi i student.",
  potvrdi: "Isključi i izračunaj ponovno",
  odustani: "Odustani",
  literatura: "Navedeni radovi u Hrčku i Dabru",
  literaturaStrani: "Navedeni radovi u Hrčku, Dabru i Crossrefu",
  straniNapomena: "Popisi nemaju sve knjige, zbornike i novije radove. Izvor kojeg ovdje nema može postojati.",
  straniTraje: "Provjera stranih radova još traje.",
  straniNepotpuno: "Crossref nije odgovorio za sve stavke, pa popis nije potpun.",
  obavijest: "Obavijest izdavača",
  prepoznato: "Tekst je pročitan sa slike, pa su moguće pogreške u čitanju. Stranice",
  uLiteraturi: "Izvor je naveden u literaturi ovog rada.",
  uLiteraturiBezNavoda: "Izvor je u literaturi, ali uz ovaj odlomak nije naveden.",
  dohvat: "Usporedba s navedenom literaturom",
  dohvatNapomena: "Traženi su samo besplatno dostupni tekstovi. Izvor koji nije pronađen može postojati. Nedostupnom izvoru može se priložiti vlastita datoteka.",
  literaturaNapomena: "Popis nema knjiga, stranih izvora ni svih novijih radova. Izvor kojeg ovdje nema može postojati.",
};

const broj = new Intl.NumberFormat("hr-HR", { maximumFractionDigits: 1 });
export const vrijeme = (x) => new Intl.DateTimeFormat("hr-HR", { dateStyle: "long", timeStyle: "short" }).format(new Date(x));
export const dan = (x) => new Intl.DateTimeFormat("hr-HR", { dateStyle: "short" }).format(new Date(x));
/** Sto je od interneta pretrazeno; nepretrazeno se nikad ne prikazuje kao cisto. */
export const webOpis = (w) => !w ? "Internet nije pretražen."
  : w.traje ? "Pretraga interneta još traje."
  : w.nepretrazeno === w.odlomaka && !w.cijeliWeb ? "Internet nije pretražen. Uspoređene su samo stranice koje je sustav već čitao."
  : w.cijeliWeb ? `Na internetu je pretraženo ${w.odlomaka - w.nepretrazeno} od ${w.odlomaka} odlomaka rada.${neotvoreni(w)}`
  : `Od interneta su pretražene samo znanstveni radovi, Narodne novine i stranice koje je sustav već čitao.${neotvoreni(w)}`;
/** Vrijeme je isteklo prije nego sto su procitani svi rezultati pretrage; to se ne precuti. */
const neotvoreni = (w) => (w.neprocitano ? ` Mogući izvori koji zbog isteka vremena nisu otvoreni: ${broj.format(w.neprocitano)}.` : "");
export const postotak = (x) => `${broj.format(x)} %`;
/** 1 riječ, 2 riječi, 21 riječ. */
export const rijeci = (n) => `${broj.format(n)} ${n % 10 === 1 && n % 100 !== 11 ? "riječ" : "riječi"}`;

/** 1 rečenica, 2 rečenice, 5 rečenica, 21 rečenica. */
export const recenice = (n) => `${n} rečenic${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "e" : "a"}`;

/** Navedeni radovi pronadjeni u popisu; nista se ne zakljucuje o ostalima. */
export const literaturaOpis = (l) => `Pronađeno: ${l.nadeno.length} od ${l.stavki} stavki popisa literature.`;
/** Stanje svake stavke popisa literature, redom od uspoređenih prema nedostupnima. */
export const DOHVAT = { tekst: "Uspoređeno s cijelim tekstom ili navedenom stranicom", sazetak: "Uspoređeno samo sa sažetkom", "bez-teksta": "Bez dostupnog teksta, nije uspoređeno", "nije-nadeno": "Nije pronađeno", "nije-stiglo": "Nije provjereno do kraja" };
export const povlacenje = (p) => `${{ povucen: "Rad je povučen", djelomicno: "Rad je djelomično povučen", upozorenje: "Izdavač je objavio upozorenje o radu" }[p.vrsta]}${p.datum ? `, ${dan(p.datum)}` : "."}`;
export const drugaGodina = (g) => `U popisu je godina ${g}, a u radu druga.`;

export function mjesto(m) {
  if (!m) return "";
  return m.vrsta === "stranica" ? `stranica ${m.stranica}` : m.vrsta === "biljeska" ? "bilješka" : `odlomak ${m.odlomak}`;
}
