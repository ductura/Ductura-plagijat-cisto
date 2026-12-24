// Seminarski skup za peti krug, izvan produkcije. Sintetički izvori u
// seminarskom stilu: naslovnica, sadržaj, naslovi poglavlja, tijelo,
// popis literature. Svaka tema ima 30 rečenica izvora i 12 rečenica
// drugog rada iste teme (vlastiti tekst i teški negativ). Transformacije
// oponašaju prepisivanje s izmjenom redoslijeda, umetanje vlastitog
// teksta, AI parafraziranje u više koraka, dijalekt i tipfelere.
// Nisu pravi studentski radovi i ne smiju se tako prikazivati.

export const TEME = [
  {
    naziv: "pravila o umjetnoj inteligenciji",
    naslov: "Pravila o uporabi umjetne inteligencije na fakultetima",
    recenice: [
      "Istraživanje javnih pravila na 34 sastavnice Sveučilišta u Zagrebu pokazuje da samo 10 sastavnica ima formalna pravila o umjetnoj inteligenciji.",
      "Studenti zato često ne znaju gdje je granica dopuštene pomoći pri pisanju seminarskih radova.",
      "U 74,8 posto situacija, odnosno u 458 od 612 provjerenih slučajeva, javna pravila ne daju jasan odgovor.",
      "Nastavnici u takvim uvjetima teško ocjenjuju autorstvo jer nemaju dokaz o nastanku teksta.",
      "Detektor umjetne inteligencije daje postotak, ali taj postotak nije dokaz i ne objašnjava kako je rad nastao.",
      "Vrijeme u kojem se pravila donose važno je jer se alati mijenjaju brže od propisa fakulteta.",
      "Mjesto odluke trebalo bi biti kolegij, gdje nastavnik unaprijed određuje dopuštenu razinu pomoći.",
      "Kada je razina jasna, student zna što smije, a nastavnik zna što provjerava i prema kojem kriteriju.",
      "Dijete koje danas ulazi u školu za deset godina studirat će uz alate koji još ne postoje.",
      "Čovjek koji ocjenjuje rad mora vidjeti verzije, komentare i izvore, a ne samo završni tekst.",
      "Uvijek se pokazalo da zabrana bez dokaza stvara nepovjerenje između studenata i nastavnika.",
      "Poslije predaje rada student bi trebao izjaviti je li koristio umjetnu inteligenciju i za što.",
      "Ovdje se ne radi o kažnjavanju, nego o jednakim uvjetima za sve studente na istom kolegiju.",
      "Riječ povjerenje u akademskoj zajednici gubi značenje ako se svaki rad sumnjiči bez dokaza.",
      "Svijet visokog obrazovanja mijenja se, ali svrha ocjenjivanja ostaje ista već stoljećima.",
      "Mjesec dana nakon uvođenja jasnih pravila broj pitanja studenata obično naglo pada.",
      "Tijelo rada, a ne samo zaključak, pokazuje kako student razmišlja i gradi argument.",
      "Snijeg na krovu fakulteta ne govori ništa o nastavi, kao što ni postotak detektora ne govori o autorstvu.",
      "Cvijet u predavaonici ne mijenja ishod ispita, ali okolina u kojoj se uči mijenja navike studenata.",
      "Rijeka informacija koju studenti danas primaju traži vještinu provjere izvora i citiranja.",
      "Podaci iz ankete na 1.240 studenata pokazuju da 62,5 posto ispitanika koristi alate barem jednom tjedno.",
      "Rezultati također ukazuju da studenti žele jasna pravila više nego što žele zabrane.",
      "Problem nastaje kada svaki nastavnik ima svoja pravila, a student ih sazna tek nakon predaje.",
      "Cilj ovog rada je prikazati način na koji se pravila mogu provesti u sustavu za pisanje radova.",
      "Način provedbe važan je jednako kao i sadržaj pravila, jer loša provedba stvara nove nepravde.",
      "Velik dio nastavnika, njih 71 posto, smatra da je dokaz nastanka važniji od detektora.",
      "Broj prijava za plagijat smanjuje se kada studenti unaprijed znaju što se od njih očekuje.",
      "Znanje o pravilima raste kada se o njima govori na početku semestra, a ne prije ispita.",
      "Učenje pisanja traži povratnu informaciju tijekom rada, a ne samo ocjenu na kraju semestra.",
      "Zaključak istraživanja je da pravila po kolegiju i dokaz nastanka zajedno čine pravedan sustav.",
    ],
    drugi: [
      "Pitanje umjetne inteligencije u nastavi otvara raspravu o svrsi seminarskog rada kao oblika učenja.",
      "Neki nastavnici smatraju da je svaka pomoć alata varanje, dok drugi pomoć vide kao novu pismenost.",
      "Studenti u razgovorima često spominju strah da će ih sustav krivo označiti kao varalice.",
      "Fakulteti u Europi donose smjernice različitim brzinama i s različitim razinama strogosti.",
      "Povijest akademske čestitosti pokazuje da su se pravila uvijek mijenjala s novom tehnologijom.",
      "Tisak, internet i tražilice svojedobno su izazvali iste rasprave kao današnji jezični modeli.",
      "Ocjenjivanje usmenim ispitom jedan je od načina provjere razumijevanja gradiva.",
      "Mentor koji prati rad od nacrta do predaje bolje poznaje studentov stil pisanja.",
      "Biblioteke nude radionice o citiranju i pretraživanju znanstvenih baza podataka.",
      "Etički kodeksi sveučilišta govore o poštenju, ali rijetko spominju konkretne alate.",
      "Rasprava o autorstvu postaje složenija kada tekst nastaje u suradnji čovjeka i stroja.",
      "Buduća istraživanja trebala bi pratiti studente kroz cijeli studij, a ne samo jedan semestar.",
    ],
  },
  {
    naziv: "klimatske promjene i obala",
    naslov: "Utjecaj klimatskih promjena na hrvatsku obalu",
    recenice: [
      "Istraživanje temperature mora na 18 postaja duž obale pokazuje rast od 1,4 stupnja u 40 godina.",
      "Rijeka Cetina u sušnim mjesecima nosi manje vode nego prije, pa raste pritisak na vodoopskrbu.",
      "Mjesto na obali gdje se more diže najbrže često je i mjesto najgušće gradnje apartmana.",
      "Vrijeme ljetnih vrućina produžilo se, a broj tropskih noći u Splitu porastao je na 47 godišnje.",
      "Čovjek koji živi od turizma vidi promjenu u sezoni prije nego što je vidi u statistikama.",
      "Dijete na plaži danas pliva u moru toplijem nego što je bilo more njegova djeda.",
      "Uvijek se nakon jake bure vidi koliko je obala izložena valovima i posolici.",
      "Poslije oluje u rujnu 2023. godine šteta na lukama procijenjena je na 12,6 milijuna eura.",
      "Ovdje se ne radi samo o temperaturi, nego o razini mora, eroziji i slanoj vodi u bunarima.",
      "Riječ prilagodba u strategijama često znači gradnju zidova, a rijetko povlačenje od obale.",
      "Svijet koji se zagrijava mijenja i Jadransko more, iako je ono malo u usporedbi s oceanima.",
      "Mjesec kolovoz donosi najviše turista i najveću potrošnju vode na otocima bez izvora.",
      "Tijelo obale, njezine uvale i rtovi, oblikuje strujanje mora i mjesta taloženja pijeska.",
      "Snijeg u zaleđu Biokova topi se ranije, pa izvori uz obalu ljeti presušuju češće nego prije.",
      "Cvijet endemske biljke na otoku cvjeta ranije, što mijenja odnos s oprašivačima.",
      "Podaci Državnog hidrometeorološkog zavoda pokazuju da je 2024. bila najtoplija godina u nizu mjerenja.",
      "Rezultati modela ukazuju da će razina mora do 2100. godine porasti između 40 i 80 centimetara.",
      "Problem niskih obala, poput delte Neretve, jest prodor slane vode u poljoprivredno tlo.",
      "Cilj ovog rada je prikazati način na koji gradovi na obali planiraju zaštitu od poplava.",
      "Način gradnje uz samo more povećava štetu jer valovi nemaju prostora za rasipanje energije.",
      "Velik dio obale, oko 38 posto, već je izgrađen i teško ga je naknadno zaštititi.",
      "Broj dana s jakim vjetrom raste, a štete na brodicama i rivama postaju sve češće.",
      "Znanje lokalnih ribara o strujama i vjetrovima vrijedno je koliko i satelitska mjerenja.",
      "Učenje o klimi u školama na obali trebalo bi uključivati mjerenja u vlastitom mjestu.",
      "Studenti geografije u Zadru mjerili su temperaturu mora svaki tjedan tijekom jedne godine.",
      "Nastavnici u školama na otocima primjećuju da djeca sve češće pitaju o poplavama.",
      "Cijena zaštite obale raste što se dulje čeka, jer štete svake godine postaju veće.",
      "Energija valova mogla bi se koristiti na izloženim rtovima, ali tehnologija je još skupa.",
      "Voda za piće na otocima ljeti dolazi brodovima, što povećava trošak i ovisnost o kopnu.",
      "Zaključak je da prilagodba obale traži planiranje desetljećima unaprijed, a ne nakon štete.",
    ],
    drugi: [
      "Jadransko more jedno je od najčišćih mora u Europi prema mjerenjima kakvoće vode za kupanje.",
      "Ribolov na malu plavu ribu ima dugu tradiciju na otocima srednje Dalmacije.",
      "Svjetionici duž obale svjedoče o važnosti pomorskog prometa u prošlim stoljećima.",
      "Nacionalni parkovi Kornati i Mljet štite morske ekosustave i podmorje.",
      "Solane u Stonu i Pagu proizvode sol na tradicionalan način već stoljećima.",
      "Pomorska baština uključuje drvene brodove, jedra i vještine gradnje u škverovima.",
      "Turističke ture brodom povezuju otoke s kopnom tijekom ljetne sezone.",
      "Podmorska arheologija otkriva amfore i olupine iz rimskog razdoblja.",
      "Vjetrovi bura i jugo oblikuju svakodnevicu ljudi na obali i otocima.",
      "Maslinarstvo i vinogradarstvo ovise o klimi i količini kiše u proljeće.",
      "Zaštićene vrste poput sredozemne medvjedice rijetko se viđaju u Jadranu.",
      "Luke su središta života otočnih mjesta i veza sa svijetom.",
    ],
  },
  {
    naziv: "javni prijevoz u Zagrebu",
    naslov: "Javni prijevoz i kvaliteta života u Zagrebu",
    recenice: [
      "Istraživanje navika putovanja na uzorku od 2.150 građana pokazuje da 44 posto putuje automobilom.",
      "Vrijeme putovanja tramvajem od Dubrave do centra iznosi u prosjeku 38 minuta u vršnom satu.",
      "Mjesto gdje se tramvajske pruge križaju često je i mjesto najvećih gužvi u gradu.",
      "Čovjek koji svaki dan putuje sat vremena gubi u godini više od 200 sati slobodnog vremena.",
      "Dijete koje pješači do škole zdravije je od djeteta koje se vozi automobilom do vrata.",
      "Uvijek se u raspravama o prometu spominje cijena karte, a rijetko pouzdanost voznog reda.",
      "Poslije uvođenja novih tramvaja 2024. godine broj putnika porastao je za 9,3 posto.",
      "Ovdje se ne radi samo o brzini, nego o dostupnosti prijevoza za starije i osobe s invaliditetom.",
      "Riječ gužva u Zagrebu najčešće znači kolonu automobila na Slavonskoj aveniji ujutro.",
      "Svijet gradova koji ulažu u javni prijevoz pokazuje da se navike mogu promijeniti za deset godina.",
      "Mjesec rujan donosi povratak studenata i najveće opterećenje tramvajskih linija u godini.",
      "Tijelo grada, njegove ulice i trgovi, oblikovano je prometom više nego bilo čime drugim.",
      "Snijeg u siječnju redovito usporava tramvaje jer se skretnice smrzavaju na otvorenim dionicama.",
      "Cvijet na tramvajskoj stanici ne rješava gužvu, ali uređen prostor mijenja osjećaj sigurnosti putnika.",
      "Rijeka Sava dijeli grad na dva dijela, pa mostovi postaju uska grla u vršnim satima.",
      "Podaci ZET-a pokazuju da tramvaji godišnje prevezu više od 120 milijuna putnika.",
      "Rezultati ankete ukazuju da građani najviše žele češće polaske i točnije vozne redove.",
      "Problem parkiranja u centru grada povezan je s cijenom garaža i navikom vožnje do posla.",
      "Cilj ovog rada je prikazati način na koji javni prijevoz utječe na kvalitetu života.",
      "Način financiranja prijevoza, iz proračuna ili od karata, određuje cijenu i učestalost polazaka.",
      "Velik dio građana, njih 58 posto, živi unutar 500 metara od tramvajske stanice.",
      "Broj bicikala u gradu raste, ali biciklističke staze i dalje nisu povezane u cjelinu.",
      "Znanje o prometnim tokovima pomaže planerima da linije prilagode stvarnim potrebama građana.",
      "Učenje prometne kulture počinje u školi, gdje djeca uče sigurno kretanje gradom.",
      "Studenti u Zagrebu često biraju stan prema tramvajskoj liniji, a ne prema cijeni najma.",
      "Nastavnici u školama primjećuju da učenici iz udaljenih naselja kasne češće od ostalih.",
      "Cijena mjesečne karte od 40 eura i dalje je prepreka za dio građana s niskim primanjima.",
      "Energija koju tramvaj troši po putniku višestruko je manja od energije automobila.",
      "Voda na kolosijeku nakon jake kiše usporava promet na nekoliko kritičnih točaka u gradu.",
      "Zaključak je da pouzdan i čest javni prijevoz mijenja grad više od gradnje novih cesta.",
    ],
    drugi: [
      "Povijest zagrebačkog tramvaja počinje konjskom zapregom u devetnaestom stoljeću.",
      "Uspinjača prema Gornjem gradu jedna je od najkraćih na svijetu.",
      "Trg bana Jelačića središte je tramvajske mreže i mjesto okupljanja građana.",
      "Noćne linije povezuju udaljena naselja s centrom grada vikendom.",
      "Vozači tramvaja prolaze dugotrajnu obuku prije samostalne vožnje.",
      "Stari tramvaji iz pedesetih godina i dalje voze na pojedinim linijama.",
      "Garaže na rubu grada omogućuju presjedanje na javni prijevoz.",
      "Pješačke zone u centru grada šire se posljednjih godina.",
      "Taksiji i aplikacije za vožnju promijenili su navike noćnog prijevoza.",
      "Željeznički kolodvor povezuje Zagreb s ostatkom Hrvatske i Europom.",
      "Autobusni kolodvor prima putnike iz svih dijelova zemlje.",
      "Biciklisti se zalažu za sigurnije staze i više stalaka u centru.",
    ],
  },
  {
    naziv: "mentalno zdravlje studenata",
    naslov: "Mentalno zdravlje studenata i podrška na fakultetima",
    recenice: [
      "Istraživanje na 3.420 studenata pokazuje da 36 posto ispitanika osjeća tjeskobu barem jednom tjedno.",
      "Vrijeme ispitnih rokova najteže je razdoblje, kada se san i prehrana studenata naglo pogoršavaju.",
      "Mjesto gdje student može potražiti pomoć često nije poznato onima kojima pomoć najviše treba.",
      "Čovjek koji se boji osude rijetko će sam potražiti psihološku pomoć na fakultetu.",
      "Dijete koje odraste uz podršku obitelji lakše podnosi pritisak studiranja u drugom gradu.",
      "Uvijek se nakon ispitnog roka vidi koliko je umor utjecao na rezultate i raspoloženje studenata.",
      "Poslije pandemije broj studenata koji traže savjetovanje porastao je za 52 posto.",
      "Ovdje se ne radi o slabosti pojedinca, nego o uvjetima studiranja i očekivanjima okoline.",
      "Riječ stres studenti koriste za sve, od treme prije ispita do dugotrajne iscrpljenosti.",
      "Svijet društvenih mreža pojačava usporedbu s drugima i osjećaj da svi ostali uspijevaju.",
      "Mjesec studeni, s kraćim danima i prvim kolokvijima, donosi pad raspoloženja kod dijela studenata.",
      "Tijelo reagira na stres glavoboljom, nesanicom i probavnim tegobama koje studenti često zanemaruju.",
      "Snijeg i hladnoća zimi smanjuju kretanje, pa studenti više vremena provode u sobama domova.",
      "Cvijet na prozoru sobe ne liječi tjeskobu, ali uređen prostor pomaže osjećaju kontrole.",
      "Rijeka obaveza koja se slijeva u ispitni rok ostavlja malo vremena za odmor i druženje.",
      "Podaci studentskih savjetovališta pokazuju da se na termin čeka u prosjeku 23 dana.",
      "Rezultati ankete ukazuju da studenti najviše žele besplatnu i anonimnu pomoć na fakultetu.",
      "Problem stigme i dalje sprječava dio studenata da priznaju poteškoće i potraže podršku.",
      "Cilj ovog rada je prikazati način na koji fakulteti mogu organizirati podršku studentima.",
      "Način na koji nastavnici govore o neuspjehu utječe na to hoće li student potražiti pomoć.",
      "Velik dio studenata, njih 64 posto, kaže da im razgovor s prijateljima pomaže najviše.",
      "Broj psihologa u studentskim savjetovalištima raste, ali i dalje ne prati potrebe.",
      "Znanje o tehnikama opuštanja pomaže, ali ne zamjenjuje stručnu pomoć kod težih stanja.",
      "Učenje u grupi smanjuje osjećaj usamljenosti i pomaže razumijevanju gradiva prije ispita.",
      "Studenti medicine i prava izvještavaju o najvišim razinama opterećenja među fakultetima.",
      "Nastavnici koji primijete promjenu u ponašanju studenta mogu ga uputiti na savjetovalište.",
      "Cijena privatne psihoterapije od 50 eura po satu nedostupna je većini studenata.",
      "Energija koju student troši na brigu o financijama nedostaje za učenje i odmor.",
      "Voda, san i redoviti obroci osnovni su uvjeti koncentracije, a studenti ih često zanemaruju.",
      "Zaključak je da podrška mora biti dostupna prije krize, a ne tek kada student odustane od studija.",
    ],
    drugi: [
      "Studentski domovi nude smještaj po nižoj cijeni od privatnog najma.",
      "Menza je za mnoge studente glavno mjesto toplog obroka tijekom dana.",
      "Sportske aktivnosti na fakultetima okupljaju studente različitih smjerova.",
      "Knjižnice tijekom ispitnih rokova rade dulje i nude tihe čitaonice.",
      "Studentske udruge organiziraju izlete, radionice i humanitarne akcije.",
      "Razmjena studenata kroz Erasmus program obogaćuje iskustvo studiranja.",
      "Prakse u tvrtkama pomažu studentima da upoznaju tržište rada.",
      "Stipendije za izvrsnost dodjeljuju se najboljim studentima generacije.",
      "Brucoši se na početku studija snalaze uz pomoć starijih kolega.",
      "Dani karijera povezuju poslodavce i studente završnih godina.",
      "Studentski zbor zastupa interese studenata u tijelima fakulteta.",
      "Noć muzeja i slične manifestacije privlače velik broj mladih posjetitelja.",
    ],
  },
  {
    naziv: "obnovljivi izvori energije",
    naslov: "Solarne elektrane i energetska tranzicija u Hrvatskoj",
    recenice: [
      "Istraživanje potencijala sunčeve energije pokazuje da Dalmacija ima više od 2.600 sunčanih sati godišnje.",
      "Vrijeme u kojem se ulaganje u krovnu elektranu vraća skratilo se na šest do osam godina.",
      "Mjesto na krovu gdje paneli dobivaju najviše sunca obično je okrenuto prema jugu.",
      "Čovjek koji sam proizvodi struju drugačije razmišlja o potrošnji u kućanstvu.",
      "Dijete koje u školi uči o energiji kod kuće podsjeća roditelje da gase svjetla.",
      "Uvijek se u raspravi o energiji spominje cijena, a rjeđe ovisnost o uvozu plina.",
      "Poslije 2022. godine broj kućnih solarnih elektrana u Hrvatskoj utrostručio se.",
      "Ovdje se ne radi samo o tehnologiji, nego o propisima i brzini izdavanja dozvola.",
      "Riječ tranzicija u energetici znači prijelaz s fosilnih goriva na obnovljive izvore.",
      "Svijet ulaže u sunce i vjetar brže nego ikada, a cijene panela padaju svake godine.",
      "Mjesec lipanj donosi najveću proizvodnju solarnih elektrana u cijeloj godini.",
      "Tijelo panela, staklo i silicij, pretvara svjetlost u električnu energiju bez pokretnih dijelova.",
      "Snijeg na panelima zimi smanjuje proizvodnju, ali se s nagnutih krovova brzo topi.",
      "Cvijet ispod solarnih panela na livadi može rasti ako su paneli dovoljno visoko postavljeni.",
      "Rijeka Drava nosi hidroelektrane koje desetljećima proizvode struju za sjever zemlje.",
      "Podaci operatora sustava pokazuju da je udio obnovljivih izvora dosegao 58 posto proizvodnje.",
      "Rezultati studije ukazuju da baterije postaju isplative kada cijena struje raste navečer.",
      "Problem mreže jest što se višak struje ljeti nema gdje pohraniti za zimske mjesece.",
      "Cilj ovog rada je prikazati način na koji kućanstva mogu postati proizvođači energije.",
      "Način obračuna viška struje određuje hoće li se ulaganje isplatiti malim proizvođačima.",
      "Velik dio krovova u Hrvatskoj, prema procjeni 40 posto, prikladan je za solarne panele.",
      "Broj zahtjeva za priključenje raste, a čekanje na dozvolu traje mjesecima.",
      "Znanje instalatera i projektanata ključno je za sigurnost i učinkovitost elektrana.",
      "Učenje o energiji u školama trebalo bi uključivati mjerenje potrošnje u vlastitoj učionici.",
      "Studenti elektrotehnike u Osijeku izgradili su malu solarnu elektranu na krovu fakulteta.",
      "Nastavnici fizike koriste panele kao nastavno sredstvo za mjerenje snage i učinkovitosti.",
      "Cijena panela pala je za 70 posto u deset godina, pa je solarna struja najjeftinija u povijesti.",
      "Energija vjetra na moru tek dolazi u Jadran, gdje su vjetrovi slabiji nego na sjeveru Europe.",
      "Voda u hidroelektranama ovisi o kiši, pa sušne godine smanjuju proizvodnju struje.",
      "Zaključak je da energetska tranzicija traži mrežu, pohranu i jednostavnije propise.",
    ],
    drugi: [
      "Termoelektrane na ugljen postupno se gase u većini europskih zemalja.",
      "Nuklearna elektrana Krško proizvodi struju za Hrvatsku i Sloveniju.",
      "Plinovodi povezuju Hrvatsku s dobavljačima iz više smjerova.",
      "Rudnici ugljena u prošlosti su zapošljavali tisuće radnika.",
      "Električni automobili pune se na punionicama uz autoceste.",
      "Toplinske pumpe griju kuće uz manju potrošnju energije od kotlova.",
      "Izolacija zgrada smanjuje troškove grijanja tijekom zime.",
      "Biomasa iz šuma koristi se u toplinarama manjih gradova.",
      "Geotermalna energija u Panoniji ima neiskorišten potencijal.",
      "Dalekovodi prenose struju od elektrana do gradova i sela.",
      "Mjerenje potrošnje pametnim brojilima postaje standard u Europi.",
      "Energetska učinkovitost tema je europskih propisa o zgradama.",
    ],
  },
  {
    naziv: "turizam i stanovanje",
    naslov: "Turizam, kratkoročni najam i stanovanje u gradovima",
    recenice: [
      "Istraživanje tržišta najma u Splitu pokazuje da je broj oglasa za kratkoročni najam porastao na 8.400.",
      "Vrijeme u kojem mladi par može uštedjeti za stan produžilo se na više od petnaest godina.",
      "Mjesto u staroj jezgri gdje su nekad živjele obitelji danas je apartman za turiste.",
      "Čovjek koji iznajmljuje stan turistima zarađuje više nego od dugoročnog najma studentima.",
      "Dijete koje odrasta u centru grada sve rjeđe ima vršnjake u istoj ulici.",
      "Uvijek se u raspravi o turizmu spominje prihod, a rjeđe cijena koju plaćaju stanovnici.",
      "Poslije 2015. godine cijene stanova u Dubrovniku porasle su za više od 90 posto.",
      "Ovdje se ne radi o protivljenju turizmu, nego o ravnoteži između gostiju i stanovnika.",
      "Riječ dom u gradu koji živi od turizma postaje sve skuplja za one koji u njemu rade.",
      "Svijet gradova poput Barcelone i Amsterdama pokazuje da se najam može regulirati.",
      "Mjesec kolovoz donosi najviše gostiju, ali i najveće gužve u uskim ulicama starih jezgri.",
      "Tijelo grada, njegove ulice i trgovi, mijenja se kada stanovnike zamijene prolazni gosti.",
      "Snijeg u Zagrebu rijetko pada, ali zimski turizam puni apartmane i u prosincu.",
      "Cvijet na balkonu apartmana ne znači da netko u stanu živi cijele godine.",
      "Rijeka turista koja prolazi gradom ostavlja prihod, ali i otpad i buku noću.",
      "Podaci Porezne uprave pokazuju da je 2024. registrirano 128.000 iznajmljivača u Hrvatskoj.",
      "Rezultati ankete ukazuju da stanovnici centara najviše zamjeraju buku i nedostatak trgovina.",
      "Problem dugoročnog najma jest što ga kratkoročni najam istiskuje iz cijelih četvrti.",
      "Cilj ovog rada je prikazati način na koji gradovi mogu zaštititi stanovanje stanovnika.",
      "Način oporezivanja najma određuje hoće li se stan iznajmljivati turistima ili obiteljima.",
      "Velik dio mladih, njih 47 posto, živi s roditeljima dulje nego što bi željeli.",
      "Broj praznih stanova raste dok istodobno raste i broj ljudi bez vlastitog doma.",
      "Znanje o tržištu stanova pomaže gradovima da donose odluke na temelju podataka.",
      "Učenje o gradu trebalo bi uključivati razgovore sa stanovnicima četvrti koje se mijenjaju.",
      "Studenti u Zadru teško nalaze stan jer se većina iznajmljuje turistima ljeti.",
      "Nastavnici u školama u centru primjećuju da broj učenika pada svake godine.",
      "Cijena najma jednosobnog stana u Zagrebu dosegla je 650 eura mjesečno.",
      "Energija grada gubi se kada četvrti postanu kulise za goste umjesto mjesta života.",
      "Voda i odvoz otpada ljeti opterećuju gradske službe više nego u ostatku godine.",
      "Zaključak je da turizam mora služiti gradu, a grad ne smije služiti samo turizmu.",
    ],
    drugi: [
      "Hoteli s pet zvjezdica grade se duž obale posljednjih godina.",
      "Kampovi u Istri privlače goste iz Njemačke i Austrije.",
      "Krstarenja dovode tisuće putnika u Dubrovnik u jednom danu.",
      "Gastronomija postaje važan razlog dolaska turista u Hrvatsku.",
      "Festivali ljeti pune gradove mladim posjetiteljima iz cijele Europe.",
      "Nacionalni parkovi bilježe rekordan broj posjetitelja svake godine.",
      "Seoski turizam nudi odmor daleko od gužve na obali.",
      "Zračna luka u Zagrebu povezuje Hrvatsku s europskim gradovima.",
      "Nautički turizam donosi prihod marinama i charter tvrtkama.",
      "Kulturna baština pod zaštitom UNESCO-a privlači posjetitelje cijele godine.",
      "Wellness i zdravstveni turizam rastu u kontinentalnoj Hrvatskoj.",
      "Turističke zajednice promoviraju destinacije na sajmovima u inozemstvu.",
    ],
  },
];

export const GENERICKE = [
  "U ovom dijelu rada razmatraju se okolnosti koje su dovele do sadašnjeg stanja u području.",
  "Autor smatra da je za razumijevanje teme potrebno sagledati širi društveni kontekst.",
  "Primjeri iz prakse pokazuju da se teorijska polazišta ne ostvaruju uvijek u stvarnosti.",
  "Različiti autori različito tumače iste pojave, što otežava donošenje konačnih zaključaka.",
  "U nastavku se prikazuju stajališta koja su u literaturi najčešće zastupljena.",
  "Važno je napomenuti da se okolnosti mijenjaju i da zaključci vrijede za promatrano razdoblje.",
  "Usporedba s drugim sredinama pokazuje sličnosti, ali i važne razlike u pristupu.",
  "Pitanje koje se nameće jest koliko su postojeća rješenja održiva u budućnosti.",
  "Autor je svjestan ograničenja ovog rada i skromnog opsega korištenih izvora.",
  "Daljnja istraživanja mogla bi obuhvatiti veći uzorak i dulje razdoblje praćenja.",
  "U praksi se pokazalo da male promjene često donose vidljive rezultate.",
  "Ova tema zaslužuje pažnju jer utječe na svakodnevni život velikog broja ljudi.",
];

// Seminarski okvir: naslovnica, sadržaj, naslovi, popis literature.
// Dva rada istog fakulteta dijele okvir, tijelo se razlikuje.
export function okvir(recenice, naslov) {
  const dijelovi = [
    "Sveučilište u Zagrebu",
    "Fakultet političkih znanosti",
    "Seminarski rad",
    naslov,
    "Mentor: prof. dr. sc. Ivan Horvat",
    "Student: Ana Kovač",
    "Akademska godina 2026./2027.",
    "",
    "Sadržaj",
    "1. Uvod .... 2",
    "2. Razrada .... 3",
    "3. Zaključak .... 9",
    "Popis literature .... 10",
    "",
    "1. Uvod",
  ];
  recenice.forEach((r, i) => {
    if (i === 10) dijelovi.push("", "2. Razrada");
    if (i === 24) dijelovi.push("", "3. Zaključak");
    dijelovi.push(r);
  });
  dijelovi.push(
    "",
    "Popis literature",
    "Horvat, I. (2024). Uvod u istraživanje. Zagreb: Fakultet političkih znanosti.",
    "Kovač, A. (2023). Metode i pristupi. Zagreb: Školska knjiga.",
    "Novak, M. (2025). Suvremene rasprave. Zagreb: Jesenski i Turk.",
  );
  return dijelovi.join("\n");
}

// AI parafraza u koracima. Svaki korak mijenja riječi sinonimima,
// a drugi i treći korak mijenjaju i red dijelova rečenice i oblik
// brojeva. Simulacija je sintetička, ne izlaz pravog modela.
const KORACI = [
  {
    istrazivanje: "studija", istrazivanja: "studije", pokazuje: "ukazuje",
    pokazuju: "ukazuju", vazan: "znacajan", vazna: "znacajna",
    vazno: "znacajno", studenti: "polaznici", studenata: "polaznika",
    nastavnici: "profesori", koriste: "upotrebljavaju", koristi: "upotrebljava",
    cesto: "ucestalo", problem: "poteskoca", problemi: "poteskoce",
    rezultat: "nalaz", rezultati: "nalazi", cilj: "svrha",
    nacin: "metoda", velik: "znatan", velika: "znatna", veliki: "znatni",
    smanjuje: "umanjuje", povecava: "dize", raste: "jaca", pada: "opada",
    ljudi: "osobe", vrijeme: "razdoblje", mjesto: "prostor",
    dio: "segment", broj: "kolicina", podaci: "informacije",
    pravila: "propisi", znanje: "vjestine", ucenje: "obrazovanje",
    cijena: "iznos", energija: "snaga", grad: "mjesto", gradovi: "mjesta",
    rad: "tekst", radova: "tekstova", zakljucak: "sažetak",
  },
  {
    studija: "analiza", studije: "analize", ukazuje: "govori",
    ukazuju: "govore", znacajan: "bitan", znacajna: "bitna",
    znacajno: "bitno", polaznici: "mladi ljudi", polaznika: "mladih ljudi",
    profesori: "predavaci", upotrebljavaju: "primjenjuju",
    upotrebljava: "primjenjuje", ucestalo: "redovito",
    poteskoca: "izazov", poteskoce: "izazovi", nalaz: "ishod",
    nalazi: "ishodi", svrha: "namjera", metoda: "postupak",
    znatan: "osjetan", znatna: "osjetna", znatni: "osjetni",
    umanjuje: "snizuje", dize: "jaca", jaca: "napreduje", opada: "slabi",
    osobe: "pojedinci", razdoblje: "period", prostor: "lokacija",
    segment: "element", kolicina: "udio", informacije: "cinjenice",
    propisi: "odredbe", vjestine: "kompetencije", obrazovanje: "skolovanje",
    iznos: "vrijednost", snaga: "pogon", tekst: "uradak",
    tekstova: "uradaka", sazetak: "osvrt",
  },
  {
    analiza: "pregled", analize: "pregleda", govori: "svjedoci",
    govore: "svjedoce", bitan: "kljucan", bitna: "kljucna",
    bitno: "kljucno", predavaci: "mentori", primjenjuju: "rabe",
    primjenjuje: "rabi", redovito: "nerijetko", izazov: "teskoca",
    izazovi: "teskoce", ishod: "ucink", ishodi: "ucinci",
    namjera: "nakana", postupak: "pristup", osjetan: "primjetan",
    osjetna: "primjetna", osjetni: "primjetni", snizuje: "spusta",
    napreduje: "raste", slabi: "gubi snagu", pojedinci: "gradjani",
    period: "doba", lokacija: "podrucje", element: "sastavnica",
    udio: "postotak", cinjenice: "brojke", odredbe: "smjernice",
    kompetencije: "sposobnosti", skolovanje: "studiranje",
    vrijednost: "cijena", pogon: "energija", uradak: "sastav",
    uradaka: "sastava", osvrt: "zakljucak",
  },
];

function bezDijakritika(s) {
  return s.toLowerCase().replace(/[čć]/g, "c").replace(/ž/g, "z")
    .replace(/š/g, "s").replace(/đ/g, "dj");
}

function zamijeniRijeci(recenica, mapa) {
  return recenica.replace(/[A-Za-zČĆŽŠĐčćžšđ]+/g, (w) => {
    const kljuc = bezDijakritika(w);
    const zamjena = mapa[kljuc];
    if (!zamjena) return w;
    return /^[A-ZČĆŽŠĐ]/.test(w)
      ? zamjena[0].toUpperCase() + zamjena.slice(1) : zamjena;
  });
}

function zamijeniDijelove(recenica, veznik) {
  const m = recenica.match(new RegExp(`^(.+?), ${veznik} (.+?)([.!?])$`));
  if (!m) return recenica;
  const drugi = m[2][0].toUpperCase() + m[2].slice(1);
  const prvi = m[1][0].toLowerCase() + m[1].slice(1);
  return `${drugi}, ${veznik} ${prvi}${m[3]}`;
}

export function parafraziraj(recenice, koraka) {
  let out = [...recenice];
  for (let k = 0; k < koraka; k++) {
    out = out.map((r) => zamijeniRijeci(r, KORACI[k]));
    if (k === 1) out = out.map((r) => zamijeniDijelove(r, "a"));
    if (k === 2) {
      out = out.map((r) => zamijeniDijelove(r, "dok"));
      out = out.map((r) => r
        .replace(/(\d+,\d+) posto/g, "$1 %")
        .replace(/\btrideset\b/g, "30").replace(/\bdeset\b/g, "10"));
    }
  }
  return out;
}

// Dijalektne inačice istog teksta.
const DIJALEKTIZACIJA = {
  cakavski: {
    vrijeme: "vrime", dijete: "dite", djeca: "dica", covjek: "covik",
    mjesto: "misto", gdje: "di", ovdje: "ovdi", poslije: "posli",
    uvijek: "uvik", mlijeko: "mliko", svijet: "svit", rijec: "ric",
    mjesec: "misec", tijelo: "tilo", snijeg: "snig", cvijet: "cvit",
    rijeka: "rika", sto: "ca", zasto: "zac", lijepo: "lipo",
    kuca: "kuca", kruh: "kruh", ljeto: "lito", prije: "prija",
  },
  kajkavski: {
    sto: "kaj", zasto: "zakaj", kako: "kak", tako: "tak",
    nesto: "nekaj", tko: "gdo", danas: "denes", sutra: "zutra",
    kuca: "hiza", prozor: "oblok", raditi: "delati", mozda: "morti",
    vrijeme: "vreme", dijete: "dete", gdje: "gde", ovdje: "ovde",
    poslije: "posle", uvijek: "uvek", mjesto: "mesto", covjek: "covek",
    djeca: "deca", mlijeko: "mleko", svijet: "svet", rijec: "rec",
    mjesec: "mesec", tijelo: "telo", snijeg: "sneg", cvijet: "cvet",
    rijeka: "reka",
  },
  ekavski: {
    vrijeme: "vreme", dijete: "dete", djeca: "deca", covjek: "covek",
    mjesto: "mesto", gdje: "gde", ovdje: "ovde", poslije: "posle",
    uvijek: "uvek", mlijeko: "mleko", svijet: "svet", rijec: "rec",
    mjesec: "mesec", tijelo: "telo", snijeg: "sneg", cvijet: "cvet",
    rijeka: "reka", tisuce: "hiljade", tisuca: "hiljada",
    zrak: "vazduh", vlak: "voz", kruh: "hleb", uvjet: "uslov",
    suradnja: "saradnja", tocka: "tacka", prije: "pre",
  },
};

export function dijalektiziraj(recenice, vrsta) {
  const mapa = DIJALEKTIZACIJA[vrsta];
  return recenice.map((r) => zamijeniRijeci(r, mapa));
}

// Tipfeleri s fiksnim sjemenom: brisanje slova, transpozicija,
// udvostručenje i zamjena slova, samo u riječima od 5 slova naviše.
export function tipfeleri(recenice, udio, sjeme = 42) {
  let stanje = sjeme >>> 0;
  const slucaj = () => {
    stanje = (stanje * 1664525 + 1013904223) >>> 0;
    return stanje / 4294967296;
  };
  return recenice.map((r) => r.replace(/[A-Za-zČĆŽŠĐčćžšđ]{5,}/g, (w) => {
    if (slucaj() >= udio) return w;
    const i = 1 + Math.floor(slucaj() * (w.length - 2));
    const vrsta = Math.floor(slucaj() * 4);
    if (vrsta === 0) return w.slice(0, i) + w.slice(i + 1);
    if (vrsta === 1) return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
    if (vrsta === 2) return w.slice(0, i) + w[i] + w.slice(i);
    const slova = "aeiourstnklmpvdz";
    return w.slice(0, i) + slova[Math.floor(slucaj() * slova.length)] + w.slice(i + 1);
  }));
}

// Premještanje odlomaka: blokovi od 6 rečenica obrnutim redom,
// unutar bloka rotacija za dvije rečenice.
export function premjesti(recenice) {
  const blokovi = [];
  for (let i = 0; i < recenice.length; i += 6) {
    const blok = recenice.slice(i, i + 6);
    blokovi.push([...blok.slice(2), ...blok.slice(0, 2)]);
  }
  return blokovi.reverse().flat();
}

// Umetanje vlastitog teksta među kopirane rečenice, ravnomjerno.
export function umetni(kopirane, vlastite) {
  const out = [];
  const korak = vlastite.length / Math.max(1, kopirane.length);
  let v = 0;
  kopirane.forEach((r, i) => {
    out.push(r);
    const cilj = Math.round((i + 1) * korak);
    while (v < cilj && v < vlastite.length) out.push(vlastite[v++]);
  });
  while (v < vlastite.length) out.push(vlastite[v++]);
  return out;
}

// Slučajevi: rad, izvor, vrsta, udio prepisanog u radu (0 do 1),
// pozitivan znači da rad sadrži prepisani dio izvora.
export function slucajevi() {
  const out = [];
  TEME.forEach((tema, i) => {
    const izvor = okvir(tema.recenice, tema.naslov);
    const vlastite = [...tema.drugi, ...GENERICKE];
    const dodaj = (vrsta, recenice, udio) => out.push({
      tema: i, naziv: tema.naziv, vrsta, izvor,
      rad: okvir(recenice, tema.naslov),
      udio, pozitivan: udio > 0,
    });
    dodaj("doslovno", tema.recenice, 1);
    dodaj("premjesteno", premjesti(tema.recenice), 1);
    dodaj("umetnuto 40 posto",
      umetni(tema.recenice.slice(0, 12), vlastite.slice(0, 18)), 0.4);
    dodaj("umetnuto 20 posto blok",
      umetni(tema.recenice.slice(10, 16), vlastite.slice(0, 24)), 0.2);
    dodaj("parafraza 1 korak", parafraziraj(tema.recenice, 1), 1);
    dodaj("parafraza 3 koraka", parafraziraj(tema.recenice, 3), 1);
    dodaj("dijalekt cakavski", dijalektiziraj(tema.recenice, "cakavski"), 1);
    dodaj(i % 2 ? "dijalekt ekavski" : "dijalekt kajkavski",
      dijalektiziraj(tema.recenice, i % 2 ? "ekavski" : "kajkavski"), 1);
    dodaj("tipfeleri 8 posto", tipfeleri(tema.recenice, 0.08, 100 + i), 1);
    dodaj("tipfeleri 15 posto", tipfeleri(tema.recenice, 0.15, 200 + i), 1);
    dodaj("kombinirano",
      umetni(tipfeleri(premjesti(parafraziraj(tema.recenice.slice(0, 21), 2)),
        0.05, 300 + i), GENERICKE.slice(0, 9)), 0.7);
    dodaj("drugi rad ista tema", vlastite.slice(0, 24), 0);
    const sljedeca = TEME[(i + 1) % TEME.length];
    out.push({
      tema: i, naziv: tema.naziv, vrsta: "drugi rad druga tema", izvor,
      rad: okvir(sljedeca.recenice, sljedeca.naslov),
      udio: 0, pozitivan: false,
    });
  });
  return out;
}
