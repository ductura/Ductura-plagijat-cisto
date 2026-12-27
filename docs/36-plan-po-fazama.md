> Snimka od 27. 12. 2026. Mjerodavan je [PLAN-PODUDARNOST.md](https://github.com/ductura/.github/blob/main/docs/plan/PLAN-PODUDARNOST.md) u `ductura/.github`; uređuje se samo ondje.

# Provjera podudarnosti: plan po fazama (ZADATAK)

Stanje 27. 12. 2026. Nalog: Daniel, 27. 12. 2026. („detaljno bi trebalo napraviti plan po fazama, ono točno što treba raditi”).

Cilj je provjera koja u hrvatskim radovima pronađe prepisane i izmijenjene odlomke barem tako dobro kao Turnitin, a radi bez skupih servera i bez plaćanja AI-ja po provjeri.

- Kod i mjerenja: repozitorij [`Ductura-plagijat-cisto`](https://github.com/ductura/Ductura-plagijat-cisto).
- Popis svih izvora s veličinama: [`docs/35-plan-svih-izvora.md`](35-plan-svih-izvora.md) u tom repozitoriju.
- Ranija analiza i odluke: [PROVJERA-PODUDARNOSTI-ISTR](https://github.com/ductura/.github/blob/main/docs/plan/PROVJERA-PODUDARNOSTI-ISTR.md) i D-260 (`DECISIONS.md` u Ductusu).
- Uređuje se samo ovaj dokument. Kopija u `Ductura-plagijat-cisto` je snimka.

## Dvije staze

| Staza | Što je | Smije li sada |
|---|---|---|
| **A. Razvoj i mjerenje** (faze 1 do 7) | motor, privatna zbirka i mjerenja, bez studentskih radova | da |
| **B. Ugradnja u Ducturu** (faze 8 i 9) | studenti i nastavnici je koriste | tek kad se ispune uvjeti iz D-260, popisani u fazi 8 |

Staza A ne ulazi u pilot i ne uzima mu ljude. Ovaj plan ne mijenja D-260.

## Pregled

| Faza | Sadržaj | Stanje |
|---|---|---|
| 0 | Temelj: motor, agent, izvještaj, indeks | gotovo |
| 1 | Hrvatska zbirka | u tijeku |
| 2 | Brzina, ponovljene stranice, šablonski tekst | u tijeku |
| 2b | Bolji agent: navedena literatura, web, prijevod, skenovi | sljedeće |
| 3 | Provjera koja radi na jednom računalu od početka do kraja | nije počelo |
| 4 | Regija: srpski, bosanski, crnogorski, slovenski | nije počelo |
| 5 | Prijevodi s engleskog | nije počelo |
| 6 | Svjetska znanost | nije počelo |
| 7 | Usporedba s Turnitinom | nije počelo |
| 8 | Ugradnja u Ducturu | čeka uvjete |
| 9 | Stalni rad | čeka fazu 8 |

Tko radi: **Claude** motor, agenta, izvještaj i velike zbirke; **ChatGPT** zajedničku knjižnicu, bibliografske podatke i Katedru; **Daniel** skupljač na laptopu, odluke i dogovore. Druga zbirka punih tekstova se ne gradi.

## Faza 0: temelj (gotovo)

- Motor nalazi doslovno prepisan i izmijenjen tekst, bez AI tokena.
- Agent traži po zbirci, katalozima i internetu te sprema stranice koje otvori.
- Izvještaj označava odlomak u radu i isti odlomak u izvoru.
- Vlastiti indeks u običnim datotekama: oko 0,9 bajta po riječi.
- Provjera koristi novi indeks, a tekst zna dohvatiti iz privatne arhive kad nije na disku.

## Faza 1: hrvatska zbirka (u tijeku)

| # | Zadatak | Tko | Stanje |
|---|---|---|---|
| 1.1 | ZNANJE, radovi iz hrvatskih repozitorija | Claude | uvezeno |
| 1.2 | Hrvatska Wikipedija | Claude | uvezeno |
| 1.3 | FinePDFs, hrvatski PDF-ovi | Claude | uvezeno |
| 1.4 | FineWeb-2, zatim CLASSLA-web | Claude | uvezeno |
| 1.5 | hrWaC, zatim HPLT razredi 8 do 10 | Claude | **gotovo**: hrWaC i cijeli HPLT; zadnji dio donio je 7,97 milijuna novih stranica |
| 1.6 | Hrčak, sažeci iz Dabra i `.hr` stranice preko skupljača | Daniel | radi na laptopu |
| 1.7 | Potvrditi da nova inačica skupljača radi na Windowsu i sprema na Drive | Daniel | otvoreno |

Stanje 27. 12. 2026.: 42,6 milijuna dokumenata, 26,3 milijarde riječi, 88 GB u privatnoj arhivi zajedno sa spojenim indeksom. Do granice od 95 GB ostaje oko 7 GB, pa veće nove zbirke traže drugo mjesto ili manji indeks.

**Gotovo kad:** svi dijelovi su u privatnoj arhivi, veličina svake datoteke je potvrđena, a zbroj je ispod 95 GB.

## Faza 2: brzina i točnost (u tijeku)

| # | Zadatak | Stanje |
|---|---|---|
| 2.1 | Izmijenjen tekst: svaka 5. promijenjena riječ, 60 od 60 odlomaka (prije 40) | gotovo |
| 2.2 | Usporedba na više jezgri: s oko 20 na oko 7 sekundi za rad od 5.000 riječi | gotovo, bez interneta |
| 2.3 | Ponovljene stranice među zbirkama prikazati kao jedan izvor | gotovo |
| 2.4 | Šablonski tekst (zakoni, natječaji, obrasci) odvojiti od postotka; mjesta se u izvještaju i dalje vide | gotovo u agentu |
| 2.5 | Izvještaj: najviše tri najbolja izvora po mjestu (sa 109 na 30 izvora u probi) | gotovo; popis ostalih u izvještaju još ne |
| 2.6 | Mjerenje na cijeloj zbirci: nađeni izvori, lažni nalazi, vrijeme | nakon faze 1 |
| 2.7 | Parovi korijena i u bazi poslužitelja, ako prostor dopusti | |
| 2.8 | Proba na 20 objavljenih studentskih radova s po šest ubačenih odlomaka iz zbirke: doslovno 60 od 60, svaka 5. riječ promijenjena 59 od 60, 24 do 84 s po radu. Ne mjeri izvore kojih u zbirci nema | gotovo |
| 2.9 | Srpski i bosanski izvor prilagođen hrvatskom | gotovo, mali uzorak |
| 2.10 | Prijevod s engleskog: usporedba po značenju s navedenim stranim radovima. Proba: 2 od 4 odlomka, bez lažnih | radi, treba bolje |
| 2.11 | Postavke izvještaja: što ulazi u postotak, najkraće podudaranje, mali izvori, vrsta izvora, tri gotove postavke | gotovo u agentu; u Ducturi u izradi |
| 2.12 | Postavke uz zadatak: nastavnik određuje, student ih vidi prije provjere | napravljeno, u PR-ovima poslužitelja i sučelja |
| 2.13 | Postavke uz ustanovu, zaključavanje, isključivanje jednog odlomka s razlogom | prijedlog, čeka Daniela |

**Gotovo kad**, na najmanje 100 umetnutih odlomaka: doslovno 98 %, svaka 5. riječ promijenjena 85 %, lažni nalazi na čistim radovima ispod 5 %, a brzi dio provjere ispod 15 sekundi za 10.000 riječi. Sada je na malom uzorku doslovno 10 od 10, a izmijenjeno 7 od 10.

## Faza 2b: bolji agent

Nalog: Daniel, 27. 12. 2026. („da vidiš gdje su sve rupe” i „da pronađe tu literaturu online, skine ih i da ih možemo zabilježiti za kasnije radove”).

### Gdje su rupe

| Rupa | Što se sada događa | Koliko je važna |
|---|---|---|
| **A. Literatura se ne dohvaća** | agent provjeri postoji li navedeni rad, ali tekst traži samo za radove s DOI-jem, i to za usporedbu s engleskim izvorima. DOI ima 1 % stavki | velika |
| **B. Živa pretraga običnog weba** | bez plaćene tražilice ili AI ključa uživo se pretražuju samo znanstveni katalozi i Narodne novine; blogovi i portali nalaze se samo ako su u zbirci | velika |
| **C. Prijevod i jako prepričan tekst** | zamjena riječi se hvata, prijevod u probi 2 od 4 odlomka, potpuno prepričavanje nije mjereno | velika |
| **D. Skenirani PDF-ovi i slike teksta** | agent ih ne čita; čitač slika postoji u repozitoriju, ali nije spojen s agentom | srednja |
| **E. Knjige i naplatni članci** | besplatnog teksta uglavnom nema, a izvještaj ne kaže koji navedeni izvori nisu uspoređeni | srednja |
| **F. Prepisano iz navedenog izvora bez navodnika** | vidi se kao podudaranje, ali se ne kaže da je baš taj izvor u literaturi | srednja |
| **G. Prepoznavanje popisa literature** | popis je nađen u 54 od 60 radova; u stavke ponekad uđu formule i obična rečenica | srednja |
| **H. Trajanje** | cijela provjera bez interneta traje oko 47 do 63 s po radu | manja |
| **I. Radovi drugih studenata** | ne uspoređuju se; to rješava tek faza 8 | velika, čeka uvjete |

### Mjerenje: koliko se literature može dobiti

Na popisima 54 objavljena rada, ukupno 2.164 stavke (dio je pogrešno izdvojen, vidi G):

- 82 % stavki ima samo opis, 17 % poveznicu, 1 % DOI (dijelom se preklapaju).
- Na uzorku od 40 stavki bez poveznice OpenAlex je prepoznao 11, a otvoreni PDF imalo je 5.
- Procjena: besplatno se može dobiti otprilike petina do četvrtina navedene literature. Ostalo su uglavnom knjige, naplatni članci i nestale stranice.

### Zadaci, ovim redom

| # | Rupa | Zadatak | Gotovo kad |
|---|---|---|---|
| 2b.1 | G | Iz popisa literature izbaciti formule i obične rečenice, a stavku razdvojiti na autora, naslov, godinu i poveznicu | na 200 ručno pregledanih stavki točno je 95 % |
| 2b.2 | A | **Dohvat literature.** Za svaku stavku redom: imamo li je već; poveznica iz stavke; DOI; naslov i autor u OpenAlexu, Europe PMC-u i popisu Hrčka i Dabra. Preuzima se samo ono što je otvoreno | na istim radovima preuzeto je barem 20 % stavki, a na 100 pregledanih nema krivog rada |
| 2b.3 | A | Rad se s preuzetim izvorima uspoređuje u istoj provjeri; prvi rezultat ne čeka preuzimanje | probni odlomci iz navedenih izvora kojih nema u zbirci nađeni su u 95 % slučajeva |
| 2b.4 | A | **Zabilježiti za kasnije.** Tekst, naslov, autori, godina, adresa i licenca idu u pamćenje, zatim u privatnu arhivu i indeks. Isti izvor ne preuzima se dvaput. Neuspjeh se bilježi i pokušava ponovno nakon 30 dana | drugi rad s istom literaturom ne šalje nijedan novi zahtjev za već preuzete izvore |
| 2b.5 | E | U izvještaju uz svaku stavku stoji: uspoređeno, pronađeno bez teksta ili nije pronađeno. Nedostupnom izvoru može se priložiti vlastiti PDF | sve stavke imaju stanje |
| 2b.6 | F | Prepisan odlomak čiji je izvor naveden u literaturi dobiva oznaku „izvor je naveden, navodnici nisu” | bez pogrešne oznake na 100 mjesta |
| 2b.7 | D | Spojiti čitač slika sa skeniranim stranicama, u radu i u izvoru | skenirana kopija probnog rada daje iste izvore |
| 2b.8 | B | Brzi skupljač hrvatskog weba: početni popis svih poznatih `.hr` adresa, preskakanje stranica koje već imamo, više hostova usporedno | izmjerena brzina i broj novih stranica |
| 2b.9 | B | Popis hrvatskih adresa iz Common Crawla kad ponovno odgovori; preuzima se samo ono što nemamo. Odbijanje se ne zaobilazi | popis je spremljen |
| 2b.10 | C | Testni skup za prijevod i stvarno prepričavanje, zatim bolja usporedba po značenju s preuzetom literaturom | prag iz faze 5 |
| 2b.11 | H | Skratiti provjeru: izvori se čitaju i uspoređuju usporedno, a ponovljeni upiti pamte | prvi rezultat ispod 15 s, cijela provjera bez interneta ispod 30 s |

### Stanje faze 2b (27. 12. 2026.)

| # | Stanje | Izmjereno |
|---|---|---|
| 2b.1 | **gotovo** | na novom uzorku od 120 ručno pregledanih stavki točno ih je izdvojeno 116 (97 %; prije 93,5 %), a nijedna nije lažna |
| 2b.2 | **gotovo** | deset novih radova, 431 stavka: tekst ili sažetak za 105 (24 %; puni tekst 65). Pregledano je svih 105 parova: jedan je bio krivi rad (isti naslov, drugi podnaslov) i taj je uzrok popravljen |
| 2b.3 | **gotovo** | 184 od 184 ubačena odlomka iz dohvaćene literature nađena su i na radovima koji pri izradi nisu korišteni |
| 2b.4 | **gotovo** | dohvaćena literatura (100, zatim još 289 izvora) i skupljene stranice (20.734) zapisane su u arhivu alatom `alati/u-ormar.ts`; prvi dio je u zajedničkom indeksu, a zadnjih 289 izvora ulazi pri sljedećem spajanju |
| 2b.5 | **gotovo** | svaka stavka ima stanje, a nedostupnom izvoru može se priložiti datoteka (`--prilozi`) |
| 2b.6 | **gotovo** | 131 mjesto: 126 s oznakom da je izvor naveden. Preostalih 5 rečenica stoji i u drugom navedenom izvoru |
| 2b.7 | **gotovo** | skenirana kopija daje iste izvore; oko 4,5 s po stranici, najviše 40 stranica |
| 2b.8 | izmjereno | 32.465 novih stranica u 15 minuta (oko 130.000 na sat), 2,5 KB po stranici; u redu čeka oko 843.000 adresa |
| 2b.9 | čeka | Common Crawl nas je privremeno odbio; ponovni pokušaj zakazan je za 28. 12. |
| 2b.10 | napravljeno | stvarni prijevodi: 115 od 120, nijedan pripisan drugom radu. Jako prepričavanje: 13 od 24, i to samo prema navedenoj literaturi. Oko polovice tih oznaka na stvarnim radovima govori o istoj stvari, ali ne prepričava izvor |
| 2b.11 | napravljeno, cilj bez interneta još ne | prvi rezultat za 8 do 11 s (prije 20 do 27). Cijela provjera s internetom: 321 s na radu koji je prije trajao 444 s; od toga je 300 s granica pretrage (`--najdulje`). Protiv cijele zbirke bez interneta: 25 do 75 s po radu od 8.000 riječi, a cilj je 30 s |

Novi zajednički indeks (27. 12. 2026.): 466 dijelova, 40.898.034 različita dokumenta (izostavljeno 1.727.027 ponovljenih), 22,8 GB. Na 13 radova s ubačenim odlomcima nađeno je doslovnih 39 od 39, a s promijenjenom svakom petom riječi 36 od 39.

2b.2 do 2b.5 donose najviše: navedena literatura je najvjerojatnije mjesto s kojeg je student prepisao, a zbirka se puni upravo onim što hrvatski studenti koriste.

### Pravila

- Van izlaze samo naslov, autor, godina, DOI i poveznica iz literature, nikad tekst rada.
- Poštuje se robots.txt i pauza po hostu. Naplata, prijava i zabrana se ne zaobilaze; datoteke iz Dabra se ne preuzimaju, nego se navodi poveznica.
- Nepronađen izvor nije dokaz da je izmišljen i izvještaj to tako kaže.
- U razvoju se tekst sprema u privatnu arhivu. U Ducturi za zadanu literaturu vrijedi 8.2: samo otisci.

## Faza 3: cijela provjera na jednom računalu

| # | Zadatak | Tko |
|---|---|---|
| 3.1 | Dijelove indeksa spojiti u jedan. Alat je `alati/spoji-indekse.ts`; 359 dijelova spojeno je za 23 min: 33.007.511 dokumenata, 18 GB, bez 1,6 milijuna ponovljenih. Na 20 objavljenih radova s umetnutim odlomcima nađeno je doslovnih 60 od 60, a s promijenjenom svakom petom riječi 58 od 60 (59 na indeksu od 1,2 milijuna). Provjera traje 28 do 58 s | gotovo |
| 3.2 | Čitanje indeksa iz privatne arhive: na računalu stoje samo dva mala popisa (oko 34 MB). Mjereno iz oblaka: 1,5 do 2,6 s i 2,6 MB po radu, naspram 0,2 s s diska | gotovo |
| 3.3 | Izmjeriti isto s laptopa. Ako je sporo, indeks (oko 25 GB, procjena) ide na vanjski disk | Claude i Daniel |
| 3.4 | Mjesto: indeksi pojedinih dijelova maknuti su iz arhive uz Danielovo odobrenje, a spojeni je spremljen. Zauzeto je 75 od 100 GB; svih 359 dijelova teksta je ostalo | gotovo |
| 3.5 | Druga kopija tekstova na Danielovu Google Driveu (400 GB slobodno) | Claude i Daniel |
| 3.6 | Pokretanje provjere na dvoklik: ubaci `.docx` ili PDF, otvori izvještaj | Claude |
| 3.7 | Probni prolaz s vlastitim Danielovim radom | Daniel |

Indeks se ne smanjuje dalje. Mjereno na 60 odlomaka, sa svakim trećim nizom u indeksu predložen je pravi izvor za 17 od 20 odlomaka s promijenjenom svakom šestom riječi, sa svakim šestim 12, a sa svakim dvanaestim samo 7. Tekst se ne izbacuje: iz njega se pokazuje cijeli izvor s označenim odlomkom i kad stranica više ne postoji.

**Gotovo kad** Daniel sam provjeri rad na svom računalu, bez pomoći i bez plaćanja.

## Faza 4: regija

| # | Zadatak |
|---|---|
| 4.1 | Ćirilica u latinicu, u radu i u izvoru |
| 4.2 | Ekavica i ijekavica te česti parovi riječi (hiljada i tisuća, opština i općina) |
| 4.3 | Testni skup: srpski i bosanski odlomci prilagođeni hrvatskom |
| 4.4 | Uvoz redom: srpski i crnogorski radovi, bosanski i srpski PDF-ovi, slovenski radovi, web-stranice |
| 4.5 | Prije uvoza odluka o prostoru: zbirka tada prelazi besplatnih 100 GB (**Daniel**) |

**Gotovo kad** na testnom skupu nađe 80 % prilagođenih odlomaka, a rezultat na hrvatskima ne padne. Zadaci 4.1 do 4.3 idu prije uvoza, jer indeks bez njih takav tekst ne bi našao.

## Faza 5: prijevodi s engleskog

| # | Zadatak |
|---|---|
| 5.1 | Testni skup iz otvorenih parova rečenica (OPUS, engleski i hrvatski) |
| 5.2 | Usporediti tri načina: rječnik stručnih pojmova, lokalni višejezični model i pretragu po prevedenim ključnim riječima |
| 5.3 | Nalaz prikazati odvojeno, kao „moguć prijevod”, izvan postotka podudarnosti |
| 5.4 | Za Ducturu: usporedba po značenju AI modelom traži novu odluku (D-260 t. 4) (**Daniel**) |

**Gotovo kad** nađe barem 60 % prevedenih odlomaka uz najviše 5 % lažnih nalaza. Ako ni jedan način to ne postigne, faza 6 se odgađa.

## Faza 6: svjetska znanost

| # | Zadatak |
|---|---|
| 6.1 | PubMed Central, peS2o, arXiv i DOAB, samo otvoreni dijelovi |
| 6.2 | PLOS i engleska Wikipedija |
| 6.3 | Iz Europe PMC-a i eLifea samo ono čega nema u PubMed Centralu |
| 6.4 | CORE i Zenodo tek nakon provjere uvjeta korištenja |
| 6.5 | Cijeli Common Crawl i FineWeb se ne spremaju; taj dio pokriva pretraga uživo |

**Gotovo kad** su zbirke uvezene, a mjerenje iz faze 2 ponovljeno bez pada točnosti i brzine.

## Faza 7: usporedba s Turnitinom

| # | Zadatak | Tko |
|---|---|---|
| 7.1 | Prikupiti 20 radova uz pisani pristanak autora; radovi ne ulaze u repozitorij | Daniel |
| 7.2 | Naći ustanovu koja iste radove smije provjeriti Turnitinom | Daniel |
| 7.3 | Unaprijed zapisati pravila brojenja | Claude |
| 7.4 | Provjeriti radove kroz oba alata i za svaki izvor zapisati tko ga je našao | Claude |
| 7.5 | Propuste razvrstati: nema izvora u zbirci, nije predložen, motor ga nije prepoznao | Claude |

**Gotovo kad** postoji tablica s oba rezultata. Do tada se ne tvrdi da smo bolji od Turnitina.

## Faza 8: ugradnja u Ducturu (čeka uvjete)

Uvjeti iz D-260. Bez svih ispunjenih ne uključuje se ništa:

- [ ] pilot je završen (val 2)
- [ ] upisan je tekst Ustava v1.6
- [ ] pravno mišljenje, uključujući pohranu tekstova i zbirke koje smiju u proizvod
- [ ] DPIA
- [ ] dogovor s FPZG-om za usporedbu s predanim radovima
- [ ] ugovor o obradi za svaku pretragu weba koja prima odlomke rada

| # | Zadatak |
|---|---|
| 8.1 | Za svaku zbirku upisati dopuštenje; zbirka bez dozvole za indeksiranje ne ulazi u proizvod, i kad postoji u razvojnoj |
| 8.2 | Za zadanu literaturu spremaju se samo otisci, ne tekst |
| 8.3 | Usporedba s predanim radovima: nastavnik vidi samo podudarni odlomak, kolegij i godinu |
| 8.4 | Student i nastavnik vide isti izvještaj; postotak ne blokira predaju i ne pokreće sankciju |
| 8.5 | Povezivanje poslužitelja i sučelja: nacrti [Institution_server#2106](https://github.com/ductura/Institution_server/pull/2106) i [Institution_front_web_chrome#3326](https://github.com/ductura/Institution_front_web_chrome/pull/3326), spajaju se zajedno i tek nakon uvjeta |
| 8.6 | Postupak za uklanjanje izvora na zahtjev |
| 8.7 | Neovisni sigurnosni pregled |

**Gotovo kad** su svi uvjeti označeni, a nastavnik na probnom kolegiju prođe cijeli tok.

## Faza 9: stalni rad

| # | Zadatak |
|---|---|
| 9.1 | Jedan poslužitelj koji provjerava stalno, uz red čekanja |
| 9.2 | Redovito dodavanje novih radova i stranica |
| 9.3 | Druga kopija arhive na odvojenom mjestu i proba povrata |
| 9.4 | Mjerenje nakon svake veće promjene zbirke ili motora |

Drugi poslužitelj dolazi kad jedan ne stigne obraditi provjere, kad indeks ne stane na jedan disk ili kad traženje kandidata traje dulje od 5 sekundi. OpenSearch dolazi samo ako zatreba pretraga radova po temi, npr. u Katedri.

## Odluke koje čekaju Daniela

| Odluka | Potrebna za |
|---|---|
| Prostor iznad 100 GB: vlastiti disk ili plaćena arhiva | fazu 4 |
| Dvadeset radova uz pristanak i pristup Turnitinu | fazu 7 |
| Smije li Ductura koristiti usporedbu po značenju (dopuna D-260) | fazu 8 |

## Kako se plan održava

Nakon svake završene stavke mijenja se njezino stanje i upisuje mjerenje. Ako mjerenje ne dosegne prag, faza ostaje otvorena. Stavke izvan ovog popisa prvo ulaze ovamo, zatim se rade.
