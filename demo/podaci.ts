// Izmisljeni tekstovi za lokalni demo. Nijedan stvarni rad, osoba ni izvor.
import type { JavniIzvor } from "../src/baza/pg-zbirka.ts";

export const JAVNI: (JavniIzvor & { pdf?: string; tekst?: string })[] = [{
  id: "demo:promet-1", naslov: "Javni prijevoz i navike građana u srednje velikim gradovima", autori: "Horvatić, Lada; Perković, Niko", godina: 2021,
  poveznica: "https://primjer.hr/promet-1", licenca: "CC BY 4.0",
  // Tekst se cita iz PDF-a, kao kod pravog uvoza.
  pdf: "promet-1.pdf",
}, {
  id: "demo:promet-2", naslov: "Gradska mobilnost: pregled europskih iskustava", autori: "Barišić, Tena", godina: 2019,
  poveznica: "https://primjer.hr/promet-2", licenca: "CC BY-SA 4.0",
  tekst: `Zasebna traka za autobuse najjeftiniji je način da se skrati vrijeme putovanja u gradskom središtu. Ondje gdje je uvedena, prosječna brzina autobusa porasla je za petinu, a broj kašnjenja prepolovljen je već u prvoj godini.`,
}, {
  id: "demo:promet-3", naslov: "Waiting for the Bus: Reliability and Satisfaction", autori: "Whitcombe, Alda", godina: 2020,
  poveznica: "https://primjer.hr/promet-3", licenca: "CC BY 4.0",
  tekst: `Passengers forgive a slow journey far more easily than an unpredictable one. Showing real arrival times at bus stops raises satisfaction even when the journey takes just as long.`,
}];

export const LITERATURA = [{
  id: "demo:udzbenik", naslov: "Uvod u planiranje prometa", autori: "Matošević, Ivo", godina: 2017,
  tekst: `Prometna potražnja izvedena je potražnja: ljudi ne putuju radi samog putovanja, nego da bi obavili neku aktivnost na drugome mjestu. Zato se plan prometa uvijek izrađuje zajedno s planom namjene prostora.`,
}];

export const RANIJI = [{
  id: "raniji-kolega", student: "drugi", kolegij: "Prometna politika", godina: "2025./2026.",
  tekst: `Parkirališna politika pokazala se učinkovitijom od poziva na odgovorno ponašanje. Kada je grad smanjio broj parkirnih mjesta u središtu i povisio njihovu cijenu, dio vozača prešao je na bicikl, a dio na autobus.

Prije uvođenja takve mjere grad mora dobro objasniti stanovnicima zašto je potrebna i saslušati njihove primjedbe.`,
}, {
  id: "raniji-vlastiti", student: "student", kolegij: "Uvod u promet", godina: "2025./2026.",
  tekst: `Anketa je provedena na uzorku od sto dvadeset prolaznika na tri lokacije u središtu grada, a ispitanici su odgovarali na deset pitanja zatvorenog tipa o učestalosti i razlozima putovanja.`,
}];

export const PRIMJER = `Javni prijevoz u srednje velikim gradovima

1. Uvod

Ovaj seminarski rad bavi se pitanjem zašto se stanovnici srednje velikih gradova rijetko odlučuju za javni prijevoz i što bi grad mogao učiniti da se to promijeni. Rad polazi od dostupne literature i kratke ankete.

U planiranju prometa polazi se od toga da je „prometna potražnja izvedena potražnja: ljudi ne putuju radi samog putovanja, nego da bi obavili neku aktivnost na drugome mjestu” (Matošević, 2017).

2. Razlozi za manje korištenje

Građani srednje velikih gradova sve rjeđe koriste autobus za svakodnevne odlaske na posao, a najčešći razlog koji navode jest nepouzdan vozni red. To se vidi i u gradovima s novim vozilima, pa sama obnova voznog parka očito nije dovoljna.

Cijena karte ima manju ulogu nego što se obično pretpostavlja, jer su ispitanici spremni platiti skuplju kartu ako znaju da će stići na vrijeme (Horvatić i Perković, 2021).

3. Moguće mjere

Zasebna traka za autobuse najjeftiniji je način da se skrati vrijeme putovanja u gradskom središtu. Takvu mjeru lako je uvesti na širokim avenijama, dok uske ulice traže drukčija rješenja. Prosječna se brzina autobusa povećala za dvadeset posto, a kašnjenja su se u prvoj godini smanjila za polovicu.

Prikaz stvarnog vremena dolaska na stajalištima povećava zadovoljstvo putnika čak i kad vožnja traje jednako dugo (Whitcombe, 2020).

Kada je grad smanjio broj parkirnih mjesta u središtu i povisio njihovu cijenu, dio vozača prešao je na bicikl, a dio na autobus. Slična bi mjera u manjem gradu tražila dobru pripremu i razgovor sa stanovnicima. Prije nego što se mjera uvede, građanima treba jasno objasniti zašto je potrebna i čuti njihove primjedbe.

4. Anketa

Anketa je provedena na uzorku od sto dvadeset prolaznika na tri lokacije u središtu grada, a ispitanici su odgovarali na deset pitanja zatvorenog tipa. Većina ih je kao glavni razlog navela kašnje\u200Bnje, a tek nekolicina cijenu.

5. Zaključak

Pouzdan raspored važniji je od niske cijene. Grad bi zato najprije trebao urediti raspored i dati autobusu prednost na raskrižjima, a tek onda razmišljati o popustima.

Literatura

Barišić, T. (2019). Gradska mobilnost: pregled europskih iskustava.
Horvatić, L. i Perković, N. (2021). Javni prijevoz i navike građana u srednje velikim gradovima.
Matošević, I. (2017). Uvod u planiranje prometa.
Whitcombe, A. (2020). Waiting for the Bus: Reliability and Satisfaction.
`;
