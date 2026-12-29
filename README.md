# Prototip provjere podudarnosti (Ductura-plagijat-cisto)

Ovo je **aktivni repozitorij** provjere podudarnosti za Ducturu. Stariji
`Ductura-plagijat` je osnova iz koje je ovaj nastao i ne razvija se dalje;
novi rad ide ovdje. Prototip je izvan produkcije: bez ugovora s ustanovom,
DPIA-e, kalibracije na njezinim radovima i vlasničke odluke nema deploya,
novih tablica ni migracija u proizvod.

## Za novog čovjeka

1. Počni od [issuea 2](https://github.com/ductura/Ductura-plagijat-cisto/issues/2):
   glavni plan po fazama, dokazi i preostale stavke.
2. Zatim [docs/DNEVNIK.md](docs/DNEVNIK.md): što je napravljeno, redom.
3. [docs/za-nastavnika.md](docs/za-nastavnika.md): što nastavnik i student vide.
4. Pokretanje: Node 24, `npm ci`, `npm test`. Lokalni demo: `npm run demo`
   (treba Postgres s pgvectorom, vidi docs/28-servis-i-demo.md).
   Testovi baze: `npm run test:baza`.

## Što postotak znači, a što ne znači

Postotak u izvještaju je **udio riječi rada koje se podudaraju s izvorima u
zbirci**, nakon izuzimanja urednih citata, literature i predloška kolegija.
To **nije postotak plagijata i nije postotak AI teksta**. Sličnost nije
plagijat: nalaz je razlog za razgovor, nastavnik odlučuje, student vidi isti
izvještaj. Rad koji se ne može pročitati je „nije provjeren” i nema postotak;
nepoznato se ne prikazuje kao 0 %.

Pragovi i mjerenja u ovom repozitoriju dobiveni su na sintetičkim, oglednim i
javnim skupovima. **Nisu validirani na pravim radovima konkretne ustanove** i
ne smiju se prodavati kao dokazana točnost. Prije pilota treba mjerenje na
poštenim radovima istog kolegija te ustanove i prag iz te raspodjele.

Popis modula niže je karta koda, ne prodajni opis. Brojke uz module vrijede
samo za skup na kojem su izmjerene, kako piše u pripadajućem dokumentu.

## Karta koda

Jezgra je TypeScript; ovisnosti su `pg` i `unpdf`, a model značenja je opcionalan i zadano isključen (docs/30-znacenje.md):
- src/plagijat.ts, faza 1: normalizacija, n-gram otisci od 8 riječi, winnowing, indeks u memoriji, izvještaj sličnosti, brisanje iz indeksa
- src/provjera.ts: jedna funkcija za cijelu provjeru, provjeriPodudarnost(tekst, zbirka, opcije): kandidati, poravnanje, kategorija kao na serveru, postotak bez urednih citata
- src/poravnanje.ts: poravnanje rada i izvora iz zajedničkih otisaka, jednaki nizovi i odlomci s manjim izmjenama
- src/citanje/: DOCX, PDF i tekst s položajem u datoteci; sken bez teksta je „nije provjeren” (docs/25)
- src/baza/ i db/: trajna baza u lokalnom Postgresu, otisci s tajnim ključem, odvojene ustanove, rok čuvanja (docs/26); testovi: npm run test:baza
- src/uvoz/: uvoz iz Hrčka i Dabra, samo uz potvrđenu licencu; npm run radovi za preuzimanje iz Dabra uz osobu (docs/27)
- src/servis/: API i red čekanja; demo/: lokalni demo, npm run demo (docs/28)
- prikaz/: izvještaj u pregledniku, rad lijevo i izvori desno, izvoz u PDF (docs/29)
- src/znacenje.ts, src/model-labse.ts, src/baza/znacenje.ts: moguća sličnost po značenju (parafraza i prijevod), izvan postotka, lokalni model, npm run model (docs/30)
- src/navodi.ts: navodnici, navodi izvora, blok-citati i popis literature s mjestom u izvorniku
- src/tekst.ts: priprema teksta za sve slojeve, Unicode, nevidljivi znakovi, slova iz drugog pisma, prijelom na kraju retka, mjesto riječi u izvorniku
- src/javni.ts: OAI-PMH parser za Dabar i repozitorije, Crossref klijent, ograničena pretraga točnih fraza do 20 upita
- src/stop.ts: stop fraze i isključenje bibliografije iz postotka
- src/predlozak.ts: zajednički predložak istog kolegija i ustanove, uklanjanje standardnih dijelova (naslovnica, izjava, zahvale, sadržaj, popisi, naslovi poglavlja), fraze predloška, potiskivanje čestih otisaka po učestalosti u kohorti uz vidljive potisnute segmente i zastavicu za dug zajednički segment, IDF postotak, prag za ustanovu iz raspodjele kohorte
- src/parafraza.ts: korijeni riječi, sinonimi, otisci od 5 korijena, mjerenje na testnim parovima
- src/prijevod.ts: hrvatsko-engleski rječnik od 759 parova, usporedba s engleskim izvorom
- src/cuvanje.ts: rok čuvanja, brisanje s revizijskim zapisom
- src/baza-javnih.ts: baza otisaka javnih izvora, licencna vrata, uklanjanje po zahtjevu
- src/semantika.ts: semantički hibrid, embeddingi rečenica lokalnog modela i otisci
- src/negacija.ts: negacija i suprotne tvrdnje, opseg negacije po rečenici, konkordancija, antonimi uz kontekst, kazna za okrenut zaključak
- src/odlomci.ts: spajanje podudaranja rečenica u odlomke za izvještaj
- src/citati.ts: citati i navodnici isključeni, zastavica za dug citat bez izvora, tablice i formule zasebno
- src/citati-bibliografija.ts: citat bez stavke i obrnuto, navod i doslovan odlomak bez izvora ili navodnika, autor godina naslov i DOI prema dostavljenom katalogu, oblik DOI-ja, dvostruke i nepotpune stavke, udio doslovnog citiranja; bench/mjerenje-citati-bibliografija.mjs, 12 ispravnih oglednih radova bez lažnih nalaza, 19 radova s greškama, 34 od 34 očekivana nalaza; docs/17-citati-bibliografija.md
- src/struktura-rada.ts: struktura rada i redoslijed tvrdnji, kostur bez teksta (naslovi, omjeri odjeljaka, mjesta citata slika i tablica, slijed tvrdnji i sidara brojeva i imena), standardni naslovi i predlozak kolegija iskljuceni, kohorta daje tezinu rijetkosti i izbacuje obveznu literaturu, visoka razina trazi dva neovisna jaka signala od toga jedan sidreni, otisak bez naslova za indeks; bench/mjerenje-struktura-rada.mjs, posteni istog kolegija 552 para bez visoke, prepisan kostur parafraza i prijevod 12 od 12 visoka, djelomicni kostur bez visoke, pravi lokalni dokumenti 276 parova bez visoke, javni clanci hrvatske Wikipedije uz --javni 28 parova svi niska; docs/18-struktura-rada.md
- src/slike-tablice-podaci.ts: slike, tablice i podaci, perceptivni otisak slike na varijantama izreza uz profil tinte (grafikon istog predloska s drugim podacima pada na profilu i udaljenosti), inverzna slika, OCR oznake i brojevi u slici za precrtan grafikon, vrijednosti tablice po stupcima neovisno o redoslijedu redaka i zaglavljima uz zaokruzivanje i promjenu jedinice po stupcu, struktura tablice, nizovi podataka u tekstu, deklaracija izvora priloga, isti citirani izvor i dopustene slike iskljuceni, kohorta daje tezinu ucestalosti, visoka razina trazi dva neovisna jaka signala od toga jedan sadrzajni ili iznimno mnogo prepoznatljivih vrijednosti, sam otisak slike nikad visoka; bench/mjerenje-slike-tablice-podaci.mjs, posteni istog kolegija 276 parova visoka 0 srednja 12, prepisani nacini 11 do 12 od 12 visoka, razlicite slike oblika 66 parova bez jake, prave tablice lokalnih dokumenata 153 para visoka 0, preobrazba najbrojcanije prave tablice visoka; docs/19-slike-tablice-podaci.md
- src/vise-izvora.ts: miješanje izvora, dodjela rečenica izvorima i pokrivenost po izvoru
- src/dugi-rad.ts: dugi radovi u seminarskom stilu, čišćenje naslovnice i sadržaja, asimetrična pokrivenost rečenica bez obzira na redoslijed, premještenost odlomaka, dijalekt i tipfeleri u korijenima, sidra brojeva i imena, procjena udjela prepisanog
- src/kod.ts: programski kod, komentari van, identifikatori i literali svedeni na ulogu, tokenski shingle, funkcije bez obzira na redoslijed, blokovi koda iz teksta
- src/formule.ts: formule kao stablo, kanonizacija komutativnosti i konstanti, LaTeX i Unicode i OCR oblik, preimenovane varijable, podstabla
- src/kod-formule.ts: kod i formule s razinom, normalizirani tokeni po ulozi unutar funkcije uz ekvivalentne konstrukcije i Python prema JavaScriptu, otisci shinglea, kostur upravljanja po funkciji, konstante i stringovi kao potvrdni signal, formule polinomskim kanonskim zapisom uz preimenovanje neovisno o abecedi oznaka, slijed i kostur izvodjenja, rijetke konstante formula, predlozak zadatka i zadane formule iskljuceni, kohorta daje tezinu rijetkosti, visoka razina trazi dva neovisna jaka signala od toga jedan sadrzajni, konstante same ne dizu razinu; bench/mjerenje-kod-formule.mjs, posteni istog zadatka 8 parova niska 8, razliciti zadaci 56 parova niska 56, prepisan kod pet nacina visoka 8 od 8 svaki, isti predlozak s predloskom niska 8 bez njega srednja 8, formule postene niska 6 od 6 prepisane visoka 6 od 6; docs/20-kod-formule.md
- src/ocr.ts: čišćenje OCR teksta, razredi zbunjivih znakova, pokrivenost uz fuzzy korijene, pouzdanost po riječi, aHash i dHash slike iz sivih piksela
- src/brzi-indeks.ts: kotrljajući hash 8-grama, winnowing dequeom, sortirani indeks u tipiziranim poljima (8 bajtova po otisku), centroidi dokumenata za semantički predfilter
- bench/performanse.ts: sintetičko mjerenje indeksa od milijun otisaka, provjera oko 7 ms na tom skupu (docs/06-performanse.md)
- bench/kalibracija.mjs: kalibracija praga na 110 parova, bench/skup-100.mjs
- bench/poboljsanje3.mjs: 230 parova, MiniLM prema mpnet i ansambl, kalibracija po vrsti, citati, tablice, miješanje izvora; bench/skup-veliki.mjs
- bench/poboljsanje4.mjs: 350 parova, popravljena kazna za suprotnost, kalibracija ponovno; bench/skup-negacija.mjs
- bench/poboljsanje5.mjs: 78 seminarskih slučajeva, dugi radovi, premještanje, umetanje, AI parafraza u koracima, dijalekti, tipfeleri, procjena udjela; bench/skup-seminarski.mjs
- bench/poboljsanje6.mjs: AI parafraza pravim modelom lokalno (povratni prijevod NLLB), javni seminarski izvor s licencom, kod, formule, slike i OCR; bench/skup-6.mjs
- bench/poboljsanje7.mjs: 80 AI parafraza, 8 tema, 4 stila, lažno pozitivni na drugom radu iste teme, više izvora s udjelom po izvoru, brzina embeddinga, primjer izvješća za nastavnika; bench/skup-7.mjs, bench/parafraze-7.json, bench/generiraj-parafraze-7.mjs
- bench/brzina-7.mjs: rad od 8.000 riječi prema simuliranom indeksu od 100.000 radova, stari i novi put, centroidi i potvrda kandidata
- src/pravno.ts: pravni jezik, brojevi riječima i složeni brojevi, sidra članka i roka, pravni sinonimi
- src/sidra-domene.ts: domenska sidra i sinonimi za medicinu, statistiku, ekonomiju, tehniku, povijest, psihologiju, pedagogiju, sociologiju, politologiju, marketing, pravo, građevinu, arhitekturu, biologiju, kemiju, fiziku, informatiku, geografiju, kineziologiju, umjetnost, matematiku, agronomiju, promet, turizam, lingvistiku, nutricionizam, geologiju, medije i šumarstvo (ankete i izbori: postotni bodovi, pogreška uzorka, izlaznost, mandati; čl. i st., cm i metar, m2 i m3, kPa, kN/m2, W/m2K, €/m2; µm, mol/L, pH, znanstveni zapis, m/s i km/h, GB i MB, Mb/s, O(n log n); km2 i hektari, VO2max, tempo i trajanje, 1RM, HRmax, BMI, inč, mjera, megapiksel, dpi, vjerojatnost razlomkom, omjer, radijan, log, matrica; t/ha, kg/ha, biljke po hektaru, KS i kW, l/100 km, četvrt sata, polasci, emisija g/km, čvor, soba, ležaj, popunjenost, noćenje, ocjena od 5, riječ i pojavnica, slog, naglasak, samoglasnik, padež, TTR, BLEU; kcal i kJ, vlakna, žličice šećera, natrij, GI, Mohs, magnituda, g/cm3, bar i MPa, volumen lave, primjerci, gledanost i share, posjetitelji, MHz, čitanost, pregledi, kubik drva, godovi, prirast m3/ha, stabala po hektaru); predmemorija sidara, korijena, skupova i bigrama po tekstu, brzi put bez broja i čuvari blokova
- src/predmemorija.ts: LRU predmemorija vektora rečenica po hashu, duplikati se embeddiraju jednom (vektoriUzPredmemoriju)
- src/paket.ts: konačan paket, jedan ulaz za sve module, slojevi i granice
- docs/za-nastavnika.md: što nastavnik vidi, što postotak znači i ne znači, privatnost
- bench/poboljsanje12.mjs: 48 parova, 4 teme, sidra ekonomije i tehnike; bench/skup-12.mjs
- bench/poboljsanje14.mjs: 120 parova, 10 tema, sidra anketa i izbora; bench/skup-14.mjs
- bench/poboljsanje15.mjs: 156 parova, 13 tema, sidra prava, građevine i arhitekture; bench/skup-15.mjs
- bench/poboljsanje16.mjs: 204 para, 17 tema, sidra biologije, kemije, fizike i informatike; bench/skup-16.mjs
- bench/poboljsanje17.mjs: 252 para, 21 tema, sidra geografije, kineziologije, umjetnosti i matematike; bench/skup-17.mjs
- bench/brzina-16.mjs: brzina embeddinga, usporedbe vektora i domenskih sidara prije i poslije optimizacije
- bench/poboljsanje18.mjs: 300 para, 25 tema, sidra agronomije, prometa, turizma i lingvistike; bench/skup-18.mjs
- bench/brzina-18.mjs: brzina domenskih sidara bez predmemorije i s njom, medijan od 5
- bench/poboljsanje19.mjs: 348 para, 29 tema, sidra nutricionizma, geologije, medija i šumarstva; bench/skup-19.mjs
- bench/brzina-19.mjs: brzina domenskih sidara bez predmemorije i s njom, medijan od 5, čuvari ranih blokova
- bench/mjerenje-pravi-radovi.mjs: mjerenje na pravim tekstovima, 15 sažetaka iz Dabra (OAI-PMH, samo otvoreni pristup, PDF vraća 418) i 10 članaka hrvatske Wikipedije; rezultati i indeks ostaju lokalno i nisu u repozitoriju
- bench/mjerenje-isti-kolegij.mjs: isti kolegij i predložak, 56 sažetaka iz Dabra u 4 skupine istog repozitorija, konstruirani predložak na pravom tekstu, prije i poslije istim skupom, kopiranje 15 do 50 riječi, analiza indeksa od 371 zapisa; rezultati i indeks ostaju lokalno i nisu u repozitoriju
- bench/mjerenje-veci-uzorak.mjs: veći uzorak pravih tekstova, 60 sažetaka iz Dabra iz 19 repozitorija i 25 punih članaka hrvatske Wikipedije, kopiranje od 8 do 200 riječi, mehanička parafraza, analiza postojećeg indeksa od 371 zapisa; rezultati i indeks ostaju lokalno i nisu u repozitoriju

- bench/mjerenje-lab.mjs: mjerenje na zaključanom mjernom skupu (skup nije u repozitoriju), mjere PAN 2014 (bench/mjere/); docs/22-mjerenje-na-labovu-skupu.md
- docs/21-pravila-fakulteta-i-turnitin.md: pravila hrvatskih ustanova i Turnitinov izvještaj, s izvorima

Pokretanje testova, Node 24:
npm test

Sličnost nije plagijat. Nastavnik odlučuje, student vidi isti izvještaj.

## Licenca

© 2026 Ductura i Daniel Rišavi. Sva prava pridržana, vidi [LICENSE](LICENSE). Font Literata i ulomci Wikipedije zadržavaju svoje licence.
