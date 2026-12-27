# Agent koji traži izvore i pamti ih

Stanje: radi izvan produkcije. Kod je u `src/agent/`, naredba je `npm run agent -- rad.docx`. Isti agent radi i u aplikaciji, vidi „Izvori s interneta” u `docs/28-servis-i-demo.md`.

## Kako radi

1. **Podjela.** Rad se bez popisa literature dijeli na odlomke od 30 do 80 riječi.
2. **Pamćenje.** Otisci cijelog rada uspoređuju se sa svim stranicama koje su agenti ikad otvorili. To ne traži mrežu ni model.
3. **Izravna pretraga, bez modela.** Skripta pita javna sučelja, redom od najjeftinijeg:
   - **OpenAIRE** (besplatno, bez ključa, do 7200 upita na sat): sažeci iz Hrčka, CROSBI-ja, Dabra i stranih repozitorija. Upit čine četiri najdulje riječi odlomka, pa prežive preslagivanje rečenice. Sažetak stiže s odgovorom, a stranica se otvara samo kad se tekst podudara.
   - **OpenAlex**: puni tekst dijela radova u otvorenom pristupu. Upit traži četiri najdulje riječi iste rečenice blizu jedna drugoj, bilo kojim redom, pa nađe i tekst u kojem su riječi ispuštene ili premještene. Vraća adrese, a članak se otvara na izvoru: prvo Hrčak, zatim druge stranice i DOI, a tek onda poslužitelji koji odbijaju automate (DOAJ, PubMed, CROSBI). Upit stoji 0,001 USD iz dnevne kvote, zato su najviše tri po odlomku.
   - **Narodne novine**, samo za odlomke pravnog jezika: prvo točan niz od sedam riječi, zatim do 14 najduljih riječi rečenice bez reda. Odgovor s više od 60 propisa se odbacuje.
4. **Haiku.** Samo preostali odlomci idu modelu koji smišlja upite i pretražuje web. Od njega se uzimaju jedino adrese iz rezultata.
5. **Dokaz.** Svaku stranicu motor uspoređuje s cijelim radom. U izvještaj ulazi samo tekst koji je motor podudario, pa model ne može izmisliti izvor.

**Kad je poznata stranica nestala.** Ako stranica javlja 404 ili 410, ili poslužitelj ne radi, agent čita njezinu zadnju snimku iz javne arhive Common Crawl (tri najnovija izdanja). Naslov izvora tada kaže da je riječ o arhivi i navodi datum snimke. Imenik arhive sortiran je po adresi, pa se traži binarno preko mreže, bez lokalne baze i bez slanja teksta rada. Jedna adresa traži oko 15 zahtjeva i 15-ak sekundi. Arhiva se ne može pretraživati po tekstu, pa ne služi za pronalaženje izvora. Stranica koja nas odbije (401, 403, 429) ili to zabrani u robots.txt ne čita se ni iz arhive.

Agent se umnožava brojem (`--agenata 8`). Svi primjerci rade isto i uzimaju odlomke iz istog reda. Različite stranice otvaraju usporedno, isti host jedan po jedan uz robots.txt i pauzu od 5 sekundi, a istu adresu samo jednom. Granice upita, poziva modela i stranica vrijede za sve primjerke zajedno, a odlomci do kojih se nije stiglo broje se kao nepretraženi, ne kao čisti.

## Punjenje baze unaprijed

Od 27. 12. 2026. skupljač uz hrvatske web-stranice čita i Hrčak i Dabar (`--katalozi`, [docs/34](34-windows-skupljac.md)).

- `npm run wikipedija` upisuje cijelu hrvatsku Wikipediju iz službene kopije (oko 560 MB, treba Python). Stranice Wikipedije se ne obilaze, ni pri osvježavanju dokaza. Uz izvor piše datum kopije i licenca CC BY-SA.
- `npm run skupi-web -- --minuta 600` obilazi hrvatske hostove. Polazni popis je `alati/hr-domene.txt`, a ostali se nalaze iz poveznica. Prekid je siguran i idući put se nastavlja.

- `npm run knjiznica` prenosi radove s Hrčka i iz Dabra iz zajedničke knjižnice Katedre i Ducture (Neon, preko servisa na Renderu). Traži `LIBRARY_SEARCH_URL` i `LIBRARY_READ_TOKEN` u okolini. Svaki tekst se provjerava otiskom, a idući put se čita samo novo, uz preklop od deset minuta. Servis ne javlja obrisane radove ni ostale izvore iz knjižnice, pa se oni ne prenose. Prvi prijenos 27. 12. 2026.: 102 rada, svi otisci ispravni.

Pravila skupljača:

1. Različiti hostovi idu usporedno, a isti host jedan po jedan zahtjev, uz `robots.txt` i pauzu od najmanje 5 sekundi.
2. Host koji odbije više se ne dira. Host koji strojno pridrži rudarenje teksta (`tdmrep.json` ili oznaka `tdm-reservation`) preskače se, kao i stranica s `noindex` ili `noarchive`.
3. Obilazak weba preskače Hrčak, Dabar i repozitorije (oni idu kroz katalog), forume, oglasnike i poštu.
4. Sprema se samo hrvatski tekst od barem 60 riječi, bez izbornika i podnožja. Host koji traži pauzu dulju od 90 sekundi se preskače.
5. Prvo ide širina, ali ne jednako za sve. Ustanove, fakulteti, propisi i enciklopedije dobiju pet obilazaka prije nego što običan host dobije prvi. Nakon obilaska host s dugim tekstovima (prosječno 350 riječi po otvorenoj stranici) dolazi češće, a host s kratkima (ispod 120) posljednji.
6. Košarice, proizvodi i računi web-trgovina ne otvaraju se, kao ni adrese koje same sebe produljuju (`/cjenik/cjenik/cjenik`). Vrijedi i za adrese koje su već u redu.

Stalni rad na poslužitelju: [docs/33](33-posluzitelj.md). Windows računalo i Google Drive: [docs/34](34-windows-skupljac.md).

Izmjereno 27. 12. 2026.:

| Mjera | Rezultat |
| --- | --- |
| Hrvatska Wikipedija | 215.431 članak, 79 milijuna riječi, 666 MB, uvoz 12,7 minuta (prije skupnog upisa otisaka 21,6) |
| Odlomci s Wikipedije u 30 radova, samo iz baze (`node bench/wikipedija.ts`) | 17/18, lažnih 0, medijan 38 ms po radu, najviše 526 ms |
| Skupljač, 8 minuta, 100 hostova usporedno | 3.784 stranice; do prekida ukupno 4.997 sa 107 hostova, oko 10 KB po stranici |
| Red nakon probe | 557.000 poznatih adresa i oko 1.640 hostova |

Ograničenja: mjerenje je na skupu na kojem je agent razvijan. Dio državnih stranica (`vlada.gov.hr`, `mzom.gov.hr`, `dzs.gov.hr`) ne javlja se s računala u oblaku, pa ih treba probati s računala u Hrvatskoj. Dio hostova odbija (403), među njima `slobodnadalmacija.hr` i `www.fpzg.unizg.hr`, i to se ne zaobilazi.

Osvježavanje već skupljenih stranica još ne postoji.

## Dohvat navedene literature

Svaku stavku popisa literature agent pokušava nabaviti, usporediti s radom i zapamtiti za sljedeće radove (`src/agent/literatura.ts`).

1. Prvo gleda priložene datoteke (`--prilozi mapa`) i pamćenje.
2. Zatim otvara poveznicu iz stavke, a DOI i naslov traži u OpenAlexu, do osam naslova u jednom upitu.
3. Otvara samo ono što je javno dostupno i provjerava da je na početku teksta baš naslov navedenog rada. Datoteke iz repozitorija Dabra ne preuzima, a knjižnice s neovlaštenim kopijama ne otvara ni kad ih rad navodi.
4. Tekst i podaci o radu idu u pamćenje. Isti izvor ne preuzima se dvaput, a neuspjeh se ponovno pokušava nakon 30 dana.

U izvještaju uz svaku stavku piše je li uspoređen puni tekst, samo sažetak, ili teksta nema. Kad je izvor prepisanog odlomka naveden u literaturi, a uz odlomak nije, izvještaj to kaže. `--bez-dohvata` isključuje ovaj dio. OpenAlexu se šalju samo naslov i DOI.

Skenirane stranice rada i izvora čitaju se prepoznavanjem teksta na istom računalu (najviše 40 stranica, oko 4,5 s po stranici). Slika unutar inače čitljive stranice i sken u DOCX-u ne čitaju se.

## Skupni upiti

Tražilice dobivaju više odlomaka u jednom upitu: OpenAlex 16, OpenAIRE 5. Rezultat je isti kao za zasebne upite. Prvo ide po jedan upit za svaki odlomak rada, pa tek onda drugi, da kraj rada ne ostane nepretražen kad ponestane vremena. OpenAlex veće skupne upite prima jednom u sekundi, i toga se agent drži. S istog poslužitelja čita se jedna stranica svakih nekoliko sekundi, pa prvo ide ona koju je vratilo najviše upita. Pretraga interneta staje nakon pet minuta (`--najdulje`), a izvještaj kaže koliko mogućih izvora nije otvoreno. Sažetak iz odgovora uspoređuje se prije otvaranja stranice zapisa.

## Provjera literature

Agent popis literature uspoređuje s popisom radova iz Hrčka i Dabra (`src/popis-radova.ts`) i u izvještaju navodi pronađene radove s poveznicom. Rad je pronađen kad mu naslov stoji u stavci (ili je gotovo jednak) i kad je uz njega prezime barem jednog autora. Kad se godina razlikuje za više od jedne, izvještaj to napiše. Za ostale stavke ne tvrdi ništa: u popisu nema knjiga, stranih izvora ni svih novijih radova.

Popis dolazi iz jednog od dva izvora:

- **Lektina baza**, samo za čitanje, kad su u okolini `LEKTA_URL` i `LEKTA_KLJUC`. Ima oko 525.000 radova. Poziva se postojeća funkcija `corpus_search_many`, a šalju se samo naslovi iz literature, nikad tekst rada. Funkciju smije zvati samo servisni ključ, koji otvara cijelu bazu, pa mu je mjesto isključivo na poslužitelju.
- **Vlastita datoteka** `podaci/popis-radova.sqlite` (opcija `--popis`), koju puni skupljač.

Bez oba izvora i pri kvaru popisa taj se dio ne prikazuje. Ugrađeno je u agentovu naredbu, u aplikaciju još nije.

Izmjereno 27. 12. 2026.: 51 od 51 stvarnog zapisa pronađen u svakom od pet načina navođenja, uz 525.000 izmišljenih zapisa u istom popisu, 1 do 2 ms po stavci; s krivim autorom prihvaćen nijedan. Popravci su rađeni na istom skupu. Izravan poziv s poslužitelja na Lektinu bazu nije isprobavan jer ključ nije u ovoj okolini; upit je provjeren u samoj bazi.

## Izvještaj

Naredba u istu datoteku najprije zapiše prvi rezultat (samo pamćenje, najviše 30 sekundi čekanja), a na kraju konačni izvještaj. Otvorena stranica s prvim rezultatom osvježava se sama i piše da pretraga interneta još traje.

Naredba sprema `podaci/izvjestaj.html`: isti prikaz kao u aplikaciji (`docs/29-izvjestaj.md`), u jednoj datoteci koja se otvara bez mreže. Za svaki nalaz stoje odlomak rada (crveno), odlomak izvora s okolnim tekstom (također crveno) te adresa i datum čitanja.

- **Otvori izvor s crvenom oznakom** otvara stranicu ili PDF kako ih je agent pročitao, s crvenim riječima koje su jednake u radu. Web-stranica zadržava svoj izgled: stilovi i slike učitavaju se s izvorne adrese, a skripte, oglasi i okviri su uklonjeni. Na vrhu stoje adresa i datum čitanja. Kad se stranica promijeni ili nestane, tekst i oznake ostaju, ali slika i stilova tada možda nema. Ako HTML nije dostupan (propis iz pamćenja), kopija je samo tekst.
- **Kratka podudaranja.** Nalaz do 12 riječi ne prikazuje se kad ga u cijelosti pokriva neprekinut nalaz iste kategorije iz drugog izvora, dulji barem tri riječi. Postotak ostaje isti, a izvještaj kaže koliko ih je izostavljeno. Takav izvor ipak može biti pravi. U aplikaciji se ovo ne primjenjuje: ondje nastavnik može izuzeti dulji izvor, pa kraći mora ostati u podacima.
- **Otvori izvornu adresu** otvara živu stranicu. Ondje skoči na odlomak, ali boju oznake bira preglednik jer tuđu stranicu ne možemo mijenjati. PDF se otvara na pravoj stranici.

Kopije su u mapi `podaci/izvjestaj-izvori/` pokraj izvještaja, samo za stranice s nalazom. Nova provjera s istim nazivom izvještaja ih zamjenjuje. Izvještaj poslan bez te mape radi, ali gumb za kopiju tada nema što otvoriti. Kopije su tuđi tekst za vlastitu provjeru dokaza: ne ulaze u zajedničku bazu ni u git, a pamćenje od njih čuva samo tekst. PDF sa skriptom ne sprema se kao PDF, nego kao tekst.

## Što ostaje u pamćenju

Jedna SQLite datoteka, bez poslužitelja:

| Podatak | Zašto |
| --- | --- |
| adresa, kontrolni zbroj, broj riječi | prepoznaje nepromijenjenu stranicu |
| rijetki otisci, 32 bita svaki | nalaze svaki zajednički niz od 10 ili više riječi |
| nizovi od tri korijena bez sitnih riječi, svaki treći | nalaze izmijenjen tekst (niže) |
| kontrolni zbroj upita i nađene adrese, 30 dana | isti upit ne plaća se dvaput |
| naslov i cijeli tekst, stisnut | poznati se izvor nađe i dokaže bez ponovnog otvaranja |
| prijašnje verzije: zbroj, broj riječi i razdoblje | vidi se da se stranica promijenila; stari se tekst ne čuva |
| datum uklanjanja | stranica koja javi 404 ili 410, a nema je ni u arhivi, više se ne nudi kao izvor; kad se vrati, upisuje se ponovno |

Pamćenje je tako i baza izvora: raste sa svakom provjerom. Tekst svih otvorenih stranica čuva se po odluci vlasnika od 27. 12. 2026.; pojedine adrese može isključiti postavka `smijeTekst`. Pravila uvoza u `docs/27-uvoz-hrcak-dabar.md` (samo CC licence) vrijede za zajedničku zbirku i ovime se ne mijenjaju.

- **Prvi rezultat** dolazi iz spremljenog teksta i uz izvor nosi datum kad je stranica pročitana.
- **Konačni izvještaj** ponovno otvara samo stranice s podudaranjem, pa je dokaz svjež i zadržava izgled izvornika. Ako se stranica ne da otvoriti ili se promijenila, ostaje spremljeni tekst s njegovim datumom.
- Stranica koju je vlasnik uklonio (404 ili 410) gubi tekst i više se ne nudi, čim je drugi korak ponovno otvori.
- Stranice zapamćene prije ove promjene dobivaju tekst pri sljedećem otvaranju.
- Stranice koje odbijaju automate ili ih zabranjuje `robots.txt` nisu pročitane, pa ih ni u bazi nema.
- O studentskom radu ne ostaje ništa čitljivo.

**Otvoreno prije prodaje:** trajno čuvanje tuđih tekstova bez licence traži pravno mišljenje, a treba i put kojim nositelj prava traži brisanje.

## Mjerenje

Prolazi uživo (`bench/agent-prolazi.ts`), izmišljeni radovi s umetnutim odlomcima:

| Prolaz | Nađeno | Lažnih | Novih upita | Otvoreno | Iz pamćenja | Trajanje |
|---|---|---|---|---|---|---|
| prvi | 3/6 | 0 | 47 | 43 | 0 | 616 s |
| isti rad ponovno | 3/6 | 0 | 0 | 0 | 43 | 1,7 s |
| novi rad, isti izvori | 3/3 | 0 | 33 | 2 | 11 | 244 s |

Uzorak je malen: pokazuje da pamćenje štedi vrijeme i upite, ne kolika je opća točnost.

### Lažne uzbune

`node bench/agent-uredni.ts` uspoređuje 180 urednih radova sa svih 107 stranica oba mjerna skupa, kao da ih je pretraga sve našla: 60 s vlastitim tekstom, 60 s urednim citatom i 60 s ustaljenim izrazima. Radovi su izmišljeni.

| | Prije | Poslije |
|---|---|---|
| radova s lažnom uzbunom | 15/180 | 0/180 |
| dodatnih izvora uz 144 preuzeta odlomka | 100 | 48 |
| pronađen pravi izvor | 143/144 | 143/144 |

Svih 15 uzbuna došlo je od jedne rečenice, „stupa na snagu osmoga dana od dana objave u Narodnim novinama”. Ona je sada među ustaljenim izrazima. Popravak je provjeren na istom skupu na kojem je mana nađena, pa 0/180 ne znači da ih na stvarnim radovima neće biti. Pregledani dodatni izvori koji su ostali doista sadrže isti tekst, npr. usporedne odluke Vlade. Manja inačica skupa vrti se u svakom `npm test`.

### Izmijenjen tekst u bazi

`node bench/baza-izmjene.ts <baza>` uzima 100 odlomaka od 80 riječi sa stvarnih stranica iz baze, mijenja svaku k-tu riječ i traži izvor samo u bazi. „Motor” je gornja granica: koliko se prepoznaje kad se izvor preda izravno.

| Izmjena | Motor | Prije | Poslije |
|---|---|---|---|
| bez izmjene i do svake 6. riječi | 60/60 | 60/60 | 100/100 |
| svaka 5. riječ | 59/60, zatim 100/100 | 18/60 | 98/100 |
| svaka 4. riječ | 57/60, zatim 87/100 | 5/60 | 77/100 |

„Prije” je mjereno na paketu s 7.873 stranice, na kojem su birane i postavke. „Poslije” je mjereno na drugom paketu, s 8.013 stranica, koji pri izboru nije korišten. Baza je zbog drugog indeksa veća za oko 45 %, a pretraga traje oko 1 ms. Izmjene su strojne, a stvarno prepričavanje je teže. Na mnogo većoj bazi i u dugom radu nije mjereno.

## Granice

- Izravna pretraga šalje kratke dijelove teksta rada (do sedam riječi zaredom ili do 14 pojedinačnih iz iste rečenice) službama OpenAIRE, OpenAlex i Narodne novine. Za stvarne radove to mora pisati u obavijesti studentu i u ugovoru o obradi.
- Izravna pretraga ne pokriva obične web-stranice, blogove ni Wikipediju. Wikipediju i skupljene hrvatske stranice nalazi iz baze („Punjenje baze unaprijed”), a za ostalo i dalje treba model ili plaćena tražilica.
- Haiku još nije pokrenut kroz API jer nema ključa; provjeren je samo s lažnim odgovorima. Ručni krug s istim načinom pretrage opisan je u `docs/31-web-pretraga-mjerenje.md`.
- Pamćenje je za jedno računalo. Više poslužitelja tražilo bi postojeću PostgreSQL bazu.
- Parafraza i prijevod nalaze se samo ako ih pretraga nađe, a motor ovdje dokazuje jednake riječi.
- Upis u pamćenje jedan je po stranici i ide redom.

## Ugradnja u glavnu Ducturu

`src/servis/ugradnja.ts` je sučelje koje zove `Institution_server` (`server/external/similarity`): predaja teksta, stanje s izvještajem i preslika izvora s oznakom. Svaki zahtjev nosi zajedničku tajnu, a tekst se ne zapisuje u bazu servisa.

    PODUDARNOST_TAJNA=<najmanje 32 znaka> npm run ugradnja -- --primjeri

Uz izvještaj ide i `literatura`: koje su stavke popisa literature pronađene u popisu radova s Hrčka i iz Dabra (`--popis` ili Lektina baza preko `LEKTA_URL` i `LEKTA_KLJUC`). Kad popisa nema ili ne odgovara, vrijednost je `null`, a izvještaj ostaje isti.

Uz `--web` strani se radovi traže i u Crossrefu (`src/crossref.ts`, besplatno, bez ključa). Šalju se samo naslov, prezime prvog autora, godina i DOI iz literature, nikad tekst rada. Crossref dopušta jednu pretragu u sekundi, pa ovaj dio stiže naknadno (`strani`: `traje`, `gotovo` ili `nepotpuno`). Povučen rad dobiva oznaku `povlacenje` samo kad se naslov, autor i godina poklapaju, a zapis je jedini takav ili ga potvrđuje DOI.

Bez `--web` i Lektine baze ništa ne izlazi na internet; Lekti se šalju samo naslovi iz literature. U Ducturi je provjera zadano isključena (odluka D-260: pravno mišljenje, procjena učinka i ugovor o obradi prije stvarnih radova).
