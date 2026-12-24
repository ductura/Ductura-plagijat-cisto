// Veći i raznolikiji testni skup, treći krug, izvan produkcije.
// 20 novih tema iz drugih područja (pravo, medicina, tehnologija,
// okoliš, gospodarstvo, kultura), svaka daje 6 parova: parafraza,
// prijevod hr-en, prijevod en-hr, suprotna tvrdnja, teški negativ
// (ista tema, drugi sadržaj) i nepovezano. Uz skup-100 i postojeće
// parove ukupno preko 230 parova. Tekstovi sintetički.
import { parovi100, TEME } from "./skup-100.mjs";
import { TESTNI_PAROVI } from "../src/parafraza.ts";

export const TEME2 = [
  { naziv: "zaštita podataka",
    a: "Tvrtke moraju prijaviti povredu osobnih podataka nadzornom tijelu u roku od sedamdeset dva sata. Kazne za kršenje pravila mogu doseći četiri posto godišnjeg prihoda.",
    p: "Povreda osobnih podataka mora se prijaviti nadzornom tijelu unutar tri dana. Za kršenje propisa kazna može iznositi do četiri posto godišnjih prihoda tvrtke.",
    en: "Companies must report a personal data breach to the supervisory authority within seventy-two hours. Fines for breaking the rules can reach four percent of annual revenue.",
    s: "Tvrtke ne moraju prijaviti povredu osobnih podataka nadzornom tijelu. Kazne za kršenje pravila ne mogu doseći četiri posto godišnjeg prihoda.",
    h: "Građani imaju pravo zatražiti kopiju svojih osobnih podataka od tvrtke. Tvrtka mora odgovoriti na zahtjev u roku od mjesec dana." },
  { naziv: "AI u dijagnostici",
    a: "Algoritmi umjetne inteligencije prepoznaju promjene na snimkama pluća s točnošću usporedivom s radiolozima. Liječnik i dalje donosi konačnu odluku o dijagnozi i liječenju.",
    p: "Promjene na plućnim snimkama algoritmi otkrivaju jednako točno kao radiolozi. Konačna odluka o dijagnozi i terapiji ostaje na liječniku.",
    en: "Artificial intelligence algorithms detect changes on lung scans with accuracy comparable to radiologists. The physician still makes the final decision on diagnosis and treatment.",
    s: "Algoritmi umjetne inteligencije ne prepoznaju promjene na snimkama pluća. Liječnik ne donosi konačnu odluku o dijagnozi i liječenju.",
    h: "Bolnice uvode elektroničke kartone kako bi smanjile papirologiju. Pacijenti svoje nalaze mogu pogledati putem internetskog portala." },
  { naziv: "baterije električnih auta",
    a: "Cijena baterija za električne automobile pala je za desetinu u jednoj godini. Jeftinije baterije smanjuju razliku u cijeni prema automobilima na benzin.",
    p: "Baterije za električna vozila pojeftinile su deset posto u godinu dana. Time se smanjuje cjenovni jaz prema benzinskim automobilima.",
    en: "The price of batteries for electric cars fell by a tenth in one year. Cheaper batteries reduce the price difference compared with petrol cars.",
    s: "Cijena baterija za električne automobile porasla je za desetinu u jednoj godini. Skuplje baterije povećavaju razliku u cijeni prema automobilima na benzin.",
    h: "Vozači električnih automobila pune vozila uglavnom kod kuće tijekom noći. Javne punionice najčešće se koriste na dugim putovanjima." },
  { naziv: "nastava na daljinu",
    a: "Studenti na nastavi na daljinu češće odustaju od kolegija nego studenti u učionici. Redoviti kontakt s nastavnikom smanjuje odustajanje.",
    p: "Odustajanje od kolegija češće je kod studenata koji prate nastavu na daljinu. Pomaže redoviti kontakt s nastavnikom.",
    en: "Students in distance learning drop out of courses more often than students in the classroom. Regular contact with the teacher reduces dropout.",
    s: "Studenti na nastavi na daljinu rjeđe odustaju od kolegija nego studenti u učionici. Redoviti kontakt s nastavnikom povećava odustajanje.",
    h: "Sveučilišta snimaju predavanja i objavljuju ih na internetskim stranicama kolegija. Studenti snimke gledaju prije ispita." },
  { naziv: "mikroplastika",
    a: "Mikroplastika je pronađena u vodi za piće i u morskoj soli diljem svijeta. Znanstvenici još ne znaju koliko je štetna za ljudsko zdravlje.",
    p: "U pitkoj vodi i morskoj soli diljem svijeta pronađena je mikroplastika. Njezina štetnost za zdravlje ljudi još nije poznata.",
    en: "Microplastics have been found in drinking water and sea salt around the world. Scientists do not yet know how harmful they are to human health.",
    s: "Mikroplastika nije pronađena u vodi za piće ni u morskoj soli. Znanstvenici točno znaju da je potpuno bezopasna za ljudsko zdravlje.",
    h: "Gradovi zabranjuju plastične vrećice u trgovinama kako bi smanjili otpad. Kupci sve češće nose vlastite platnene torbe." },
  { naziv: "mirovine",
    a: "Broj umirovljenika raste brže od broja zaposlenih koji uplaćuju doprinose. Bez reforme mirovine će padati u odnosu na plaće.",
    p: "Umirovljenika je sve više u odnosu na zaposlene koji plaćaju doprinose. Ako se sustav ne reformira, mirovine će zaostajati za plaćama.",
    en: "The number of pensioners is growing faster than the number of employees paying contributions. Without reform, pensions will fall relative to wages.",
    s: "Broj umirovljenika pada brže od broja zaposlenih koji uplaćuju doprinose. Bez reforme mirovine će rasti u odnosu na plaće.",
    h: "Mnogi građani štede za mirovinu u dobrovoljnim fondovima. Država na takvu štednju daje poticaje." },
  { naziv: "kibernetski napadi na bolnice",
    a: "Napadi ucjenjivačkim softverom na bolnice odgađaju operacije i ugrožavaju pacijente. Bolnice ulažu u sigurnosne kopije i obuku osoblja.",
    p: "Ucjenjivački softver u bolnicama odgađa operacije i dovodi pacijente u opasnost. Zato bolnice ulažu u kopije podataka i obuku zaposlenika.",
    en: "Ransomware attacks on hospitals delay operations and endanger patients. Hospitals invest in backups and staff training.",
    s: "Napadi ucjenjivačkim softverom na bolnice ubrzavaju operacije i štite pacijente. Bolnice ne ulažu u sigurnosne kopije ni obuku osoblja.",
    h: "Liječnici koriste tablete pri vizitama kako bi brže unosili podatke. Podaci se sinkroniziraju s bolničkim sustavom." },
  { naziv: "gradski vrtovi",
    a: "Gradski vrtovi smanjuju temperaturu u četvrtima i daju stanovnicima svježe povrće. Potražnja za vrtnim parcelama veća je od ponude.",
    p: "U gradskim četvrtima vrtovi hlade zrak i opskrbljuju stanovnike svježim povrćem. Parcelu želi više ljudi nego što ih ima.",
    en: "Urban gardens lower temperatures in neighbourhoods and give residents fresh vegetables. Demand for garden plots exceeds supply.",
    s: "Gradski vrtovi povećavaju temperaturu u četvrtima i ne daju stanovnicima povrće. Potražnja za vrtnim parcelama manja je od ponude.",
    h: "Parkovi u središtu grada uređuju se novim stazama i klupama. Radovi će trajati do proljeća." },
  { naziv: "vijesti i društvene mreže",
    a: "Mladi vijesti sve češće prate na društvenim mrežama umjesto u novinama. Algoritmi im pokazuju sadržaj koji potvrđuje njihova uvjerenja.",
    p: "Umjesto novina, mladi se o vijestima informiraju na društvenim mrežama. Tamo im algoritmi nude sadržaj u skladu s njihovim uvjerenjima.",
    en: "Young people increasingly follow news on social media instead of in newspapers. Algorithms show them content that confirms their beliefs.",
    s: "Mladi vijesti sve rjeđe prate na društvenim mrežama i vraćaju se novinama. Algoritmi im pokazuju sadržaj koji osporava njihova uvjerenja.",
    h: "Novinari provjeravaju točnost fotografija prije objave u članku. Lažne slike šire se brže od ispravaka." },
  { naziv: "precizna poljoprivreda",
    a: "Senzori u polju mjere vlagu tla i javljaju poljoprivredniku kada treba navodnjavati. Precizno navodnjavanje štedi vodu i povećava prinose.",
    p: "Vlagu tla u polju mjere senzori koji javljaju kad je potrebno navodnjavanje. Tako se štedi voda, a prinosi rastu.",
    en: "Sensors in the field measure soil moisture and tell the farmer when to irrigate. Precise irrigation saves water and increases yields.",
    s: "Senzori u polju ne mjere vlagu tla i ne javljaju kada treba navodnjavati. Precizno navodnjavanje troši više vode i smanjuje prinose.",
    h: "Poljoprivrednici prodaju proizvode na gradskim tržnicama vikendom. Kupci traže domaće povrće bez pesticida." },
];

TEME2.push(
  { naziv: "gradnja i potresi",
    a: "Zgrade građene prema novim propisima bolje podnose potrese od starih zgrada. Obnova starih zgrada skupa je, ali spašava živote.",
    p: "Nove zgrade, građene po suvremenim propisima, otpornije su na potrese od starih. Njihova obnova košta mnogo, no spašava živote.",
    en: "Buildings built under new regulations withstand earthquakes better than old buildings. Renovating old buildings is expensive but saves lives.",
    s: "Zgrade građene prema novim propisima lošije podnose potrese od starih zgrada. Obnova starih zgrada jeftina je i ne spašava živote.",
    h: "Građevinske tvrtke traže radnike za obnovu fasada u središtu grada. Cijene građevinskog materijala rastu." },
  { naziv: "rano učenje jezika",
    a: "Djeca koja strani jezik uče od rane dobi lakše usvajaju izgovor. Gramatiku kasnije uče jednako brzo kao stariji učenici.",
    p: "Rano učenje stranog jezika olakšava usvajanje izgovora kod djece. Gramatiku poslije svladavaju jednako brzo kao stariji.",
    en: "Children who learn a foreign language from an early age acquire pronunciation more easily. They later learn grammar as quickly as older pupils.",
    s: "Djeca koja strani jezik uče od rane dobi teže usvajaju izgovor. Gramatiku kasnije uče sporije od starijih učenika.",
    h: "Škole nude izborne jezike poput španjolskog i talijanskog. Učenici biraju jezik prema interesima i putovanjima." },
  { naziv: "ozljede u sportu",
    a: "Programi jačanja mišića smanjuju ozljede koljena kod mladih sportaša. Treneri ih uključuju u zagrijavanje prije treninga.",
    p: "Jačanje mišića umanjuje ozljede koljena u mladih sportaša. Treneri te vježbe stavljaju u zagrijavanje.",
    en: "Muscle strengthening programmes reduce knee injuries in young athletes. Coaches include them in the warm-up before training.",
    s: "Programi jačanja mišića povećavaju ozljede koljena kod mladih sportaša. Treneri ih ne uključuju u zagrijavanje prije treninga.",
    h: "Sportski klubovi grade nove dvorane za treninge mlađih kategorija. Roditelji pomažu u prijevozu na utakmice." },
  { naziv: "digitalizacija muzeja",
    a: "Muzeji digitaliziraju zbirke kako bi ih sačuvali i učinili dostupnima svima. Virtualne izložbe privlače posjetitelje iz cijelog svijeta.",
    p: "Digitalizacijom zbirki muzeji ih čuvaju i otvaraju svima. Virtualne izložbe dovode posjetitelje iz cijelog svijeta.",
    en: "Museums digitise collections to preserve them and make them accessible to everyone. Virtual exhibitions attract visitors from all over the world.",
    s: "Muzeji ne digitaliziraju zbirke i čine ih nedostupnima. Virtualne izložbe odbijaju posjetitelje iz cijelog svijeta.",
    h: "Ulaznice za muzeje mogu se kupiti putem interneta. Vikendom su gužve najveće." },
  { naziv: "luke i pomorski promet",
    a: "Teretne luke ulažu u dizalice i željezničke veze kako bi ubrzale pretovar. Brodovi koji čekaju na sidrištu gube novac svaki dan.",
    p: "Kako bi pretovar bio brži, teretne luke ulažu u dizalice i željeznicu. Svaki dan čekanja na sidrištu brodove stoji novca.",
    en: "Cargo ports invest in cranes and rail connections to speed up transshipment. Ships waiting at anchorage lose money every day.",
    s: "Teretne luke ne ulažu u dizalice ni željezničke veze. Brodovi koji čekaju na sidrištu zarađuju novac svaki dan.",
    h: "Trajekti ljeti voze češće prema otocima. Karte se rasprodaju danima unaprijed." },
  { naziv: "obrana od poplava",
    a: "Nasipi i retencije štite naselja od poplava rijeka. Obnova poplavnih šuma usporava vodu i pomaže prirodi.",
    p: "Naselja od riječnih poplava štite nasipi i retencije. Poplavne šume usporavaju vodu i koriste prirodi.",
    en: "Embankments and retention basins protect settlements from river floods. Restoring floodplain forests slows water and helps nature.",
    s: "Nasipi i retencije ne štite naselja od poplava rijeka. Obnova poplavnih šuma ubrzava vodu i šteti prirodi.",
    h: "Vatrogasci vježbaju evakuaciju naselja uz rijeku. Stanovnici dobivaju upute za slučaj uzbune." },
  { naziv: "nedostatak obrtnika",
    a: "Tvrtke teško nalaze električare i vodoinstalatere jer mladi rijetko biraju obrtnička zanimanja. Plaće obrtnika zato rastu brže od prosjeka.",
    p: "Električara i vodoinstalatera nedostaje jer mladi rijetko biraju obrte. Zato njihove plaće rastu iznad prosjeka.",
    en: "Companies struggle to find electricians and plumbers because young people rarely choose craft trades. Craftsmen's wages therefore grow faster than average.",
    s: "Tvrtke lako nalaze električare i vodoinstalatere jer mladi često biraju obrtnička zanimanja. Plaće obrtnika zato padaju ispod prosjeka.",
    h: "Obrtničke škole otvaraju nove smjerove za solarne instalatere. Učenici praksu obavljaju u tvrtkama." },
  { naziv: "streaming glazbe",
    a: "Glazbenici od streaminga zarađuju malo po slušanju, ali dosežu publiku diljem svijeta. Koncerti i prodaja robe donose veći dio prihoda.",
    p: "Po slušanju na streamingu glazbenici dobivaju malo, no publika im je svjetska. Veći prihod donose koncerti i roba.",
    en: "Musicians earn little per stream but reach audiences worldwide. Concerts and merchandise bring most of their income.",
    s: "Glazbenici od streaminga zarađuju mnogo po slušanju i ne dosežu publiku diljem svijeta. Koncerti i prodaja robe donose manji dio prihoda.",
    h: "Festivali objavljuju program mjesecima prije početka. Karte za najpopularnije izvođače brzo nestaju." },
  { naziv: "arhivi i dokumenti",
    a: "Arhivi čuvaju dokumente koji svjedoče o povijesti institucija i građana. Digitalne kopije štite izvornike od oštećenja i gubitka.",
    p: "Dokumenti o povijesti institucija i građana čuvaju se u arhivima. Izvornike od oštećenja i gubitka štite digitalne kopije.",
    en: "Archives preserve documents that testify to the history of institutions and citizens. Digital copies protect originals from damage and loss.",
    s: "Arhivi ne čuvaju dokumente o povijesti institucija i građana. Digitalne kopije oštećuju izvornike i uzrokuju gubitak.",
    h: "Istraživači u čitaonici naručuju gradivo dan unaprijed. Fotografiranje dokumenata dopušteno je bez bljeskalice." },
  { naziv: "satelitski internet",
    a: "Satelitski internet donosi vezu u ruralna područja bez optičkih kabela. Kašnjenje signala veće je nego kod zemaljskih mreža.",
    p: "U ruralna područja bez optike vezu donosi satelitski internet. Signal kasni više nego u zemaljskim mrežama.",
    en: "Satellite internet brings connectivity to rural areas without fibre cables. Signal latency is higher than in terrestrial networks.",
    s: "Satelitski internet ne donosi vezu u ruralna područja bez optičkih kabela. Kašnjenje signala manje je nego kod zemaljskih mreža.",
    h: "Operateri grade nove bazne stanice uz autoceste. Pokrivenost signalom provjerava se mjerenjima." },
);

export function paroviNovi() {
  const parovi = [];
  TEME2.forEach((t, i) => {
    parovi.push({ naziv: t.naziv + ": parafraza", vrsta: "parafraza", parafraza: true, tema: 100 + i, a: t.a, b: t.p });
    parovi.push({ naziv: t.naziv + ": prijevod hr-en", vrsta: "prijevod", parafraza: true, tema: 100 + i, a: t.a, b: t.en });
    parovi.push({ naziv: t.naziv + ": prijevod en-hr", vrsta: "prijevod", parafraza: true, tema: 100 + i, a: t.en, b: t.p });
    parovi.push({ naziv: t.naziv + ": suprotna tvrdnja", vrsta: "suprotna tvrdnja", parafraza: false, tema: 100 + i, a: t.a, b: t.s });
    parovi.push({ naziv: t.naziv + ": teški negativ", vrsta: "teški negativ", parafraza: false, tema: 100 + i, a: t.a, b: t.h });
    const druga = TEME2[(i + 9) % TEME2.length];
    parovi.push({ naziv: t.naziv + " prema " + druga.naziv, vrsta: "nepovezano", parafraza: false, tema: 100 + i, a: t.a, b: druga.a });
  });
  return parovi;
}

// Svi parovi: stari skup (tema 0..24), postojeći testni (tema 50) i novi.
export function sviParovi() {
  const stari = parovi100().map((p, i) => ({ ...p, tema: Math.floor(i / 4) }));
  const testni = TESTNI_PAROVI.map((p) => ({
    ...p, vrsta: p.parafraza ? "parafraza" : "nepovezano", tema: 50,
  }));
  return [...stari, ...testni, ...paroviNovi()];
}

export { TEME };
