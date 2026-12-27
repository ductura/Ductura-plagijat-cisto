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
| 1.5 | hrWaC, zatim HPLT razredi 8 do 10 | Claude | hrWaC uvezen; od HPLT-a 7,5 milijuna dokumenata, počevši od najboljih razreda. Ostatak je zaustavljen zbog prostora |
| 1.6 | Hrčak, sažeci iz Dabra i `.hr` stranice preko skupljača | Daniel | radi na laptopu |
| 1.7 | Potvrditi da nova inačica skupljača radi na Windowsu i sprema na Drive | Daniel | otvoreno |

Stanje 27. 12. 2026.: 34,6 milijuna dokumenata, 23,6 milijardi riječi, 80 GB u privatnoj arhivi.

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

## Faza 3: cijela provjera na jednom računalu

| # | Zadatak | Tko |
|---|---|---|
| 3.1 | Dijelove indeksa spojiti u jedan. Alat je `alati/spoji-indekse.ts`; 359 dijelova spojeno je za 23 min: 33.007.511 dokumenata, 18 GB, bez 1,6 milijuna ponovljenih. Na 20 objavljenih radova s umetnutim odlomcima nađeno je doslovnih 60 od 60, a s promijenjenom svakom petom riječi 58 od 60 (59 na indeksu od 1,2 milijuna). Provjera traje 28 do 58 s | spojeno i izmjereno, čeka prijenos u arhivu (3.4) |
| 3.2 | Čitanje indeksa iz privatne arhive: na računalu stoje samo dva mala popisa (oko 34 MB). Mjereno iz oblaka: 1,5 do 2,6 s i 2,6 MB po radu, naspram 0,2 s s diska | gotovo |
| 3.3 | Izmjeriti isto s laptopa. Ako je sporo, indeks (oko 25 GB, procjena) ide na vanjski disk | Claude i Daniel |
| 3.4 | Mjesto: arhiva prima 100 GB, a dijelovi (80 GB) i spojeni indeks (18 GB) zajedno prelaze granicu od 95 GB. Nakon spajanja i provjere indeksi pojedinih dijelova više ne trebaju u arhivi | Claude, prije brisanja pita Daniela |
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
