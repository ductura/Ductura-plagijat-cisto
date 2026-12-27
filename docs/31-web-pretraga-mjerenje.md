# Mjerenje web-pretrage (Brave)

Pitanje: može li opća web-pretraga zamijeniti vlastiti indeks hrvatskih izvora? Mjereno 26. 12. 2026. pretragom ugrađenom u Claude. **Brave nije mjeren**; klijent postoji, ključa nema.

## Rezultat

Prvi krug, po jedan upit za 72 odlomka iz 24 izmišljena rada: točan izvor nađen je za **13 od 72**.

| Izvor | Nađeno |
|---|---|
| Hrčak, sažeci | 7/18 |
| Hrčak, PDF | 4/18 |
| Narodne novine | 2/18 |
| Hrvatska Wikipedija | 0/18 |

Drugi krug, istih 16 promašaja s doslovnim tekstom:

| Postavka | Nađeno |
|---|---|
| Rečenica u navodnicima | 1/16 |
| Kratak upit od ključnih riječi | 0/16 |
| Pretraga ograničena na tri hrvatske domene | 7/16 |

Naš motor nad indeksom od 55 izvora: **71/72**, bez podudaranja u izmišljenom tekstu.

## Treći krug: agent bez vlastite baze

Istih 16 promašaja. Mali model (Haiku) sam smišlja upite, bira domene i odabire jednu stranicu, a motor je otvori i usporedi. Ništa se ne sprema u zbirku.

| Mjera | Ishod |
|---|---|
| Točan izvor među rezultatima pretrage | 7/16 |
| od toga dulji odlomci (40 do 80 riječi) | 5/8 |
| od toga kratki odlomci (10 do 22 riječi) | 2/8 |
| Agent odabrao stranicu | 8/16 |
| Odabrana stranica je točan izvor i motor ju je potvrdio | 5/16 |

Ukupno 55 upita, prosječno 3,4 po odlomku. Dvije pogrešno odabrane stranice motor je odbacio (0 podudarnih riječi), a jednu nije mogao otvoriti jer mreža okruženja ne dopušta tu domenu. Dva točna izvora bila su među rezultatima, ali ih agent nije odabrao, pa motor treba otvoriti sve kandidate, a ne samo jednoga.

## Četvrti krug: izravna pretraga izvora

Skripta bez modela šalje upite izravno tražilicama samih izvora.

| Izvor | Nađeno |
|---|---|
| Narodne novine, doslovno | 5/6 |
| Narodne novine, kratko | 4/6 |
| Narodne novine, izmijenjeno | 0/6 |
| Narodne novine, izmijenjeno, naknadni upiti | 3/6 |
| DOAJ | 0/96 |

U izmišljenim tekstovima nije bilo lažnih dokaza (0/24, naknadno 0/6). DOAJ pretražuje samo naslove i sažetke, pa ne nalazi tekst rada.

## Peti krug: otvaraju se svi kandidati

Umjesto jedne stranice motor otvara svaku adresu koju pretraga da (`bench/web-svi-kandidati.ts`): 1701 adresa, od toga ih se 1117 otvorilo.

| Izvor | Nađeno |
|---|---|
| Hrčak, sažeci | 10/18 |
| Hrčak, PDF | 7/18 |
| Narodne novine | 9/18 |
| Hrvatska Wikipedija | 0/18 |
| **Ukupno** | **26/72** |

Doslovno 11/24, kratko 11/24, izmijenjeno 4/24. Otvaranje svih kandidata udvostručuje prvi krug (13/72). Kad motor dobije pravi izvor, nalazi 71/72, pa granica nije usporedba nego pretraga: pravi izvor većinom ne dođe među kandidate ili se ne da otvoriti.

## Šesti krug: cijeli agent bez modela

Agent radi sam, bez modela i s praznim pamćenjem (`bench/web-agent-izravno.ts`). Novi skup ima druge izvore, koji nisu korišteni za ugađanje, i nema Wikipedije.

| Izvor | Prvi skup (za ugađanje) | Novi skup |
|---|---|---|
| Hrčak, sažeci | 13/18 | 8/24 |
| Hrčak, PDF | 11/18 | 20/24 |
| Narodne novine | 7/18 | 11/24 |
| Hrvatska Wikipedija | 0/18 | nije u skupu |
| **Ukupno** | **31/72** | **39/72** |
| **Bez Wikipedije** | **31/54 (57 %)** | **39/72 (54 %)** |

Novi skup po preinaci: doslovno 18/24, kratko 14/24, izmijenjeno 7/24. Lažnih nalaza izvan umetnutih odlomaka nema ni u jednom skupu. Na novom skupu bilo je 1585 upita i 144 otvorene stranice za 30 radova.

- Prvi je skup mjeren prije nego što su dodani upiti po najduljim rečenicama, a novi poslije. Zato razlika među stupcima nije čista usporedba. Na probi sa sažecima prvog skupa ti su upiti našli pravi izvor u 18/18, ali se to na novim sažecima nije ponovilo (8/24). Uzrok još nije utvrđen.
- Nađeno znači da je barem pola odlomka dokazano na nekoj stranici. U 8 od 39 slučajeva to nije adresa iz skupa, nego druga adresa s istim tekstom.
- Radovi su kratki i izmišljeni. Obične web-stranice, parafraza i prijevod nisu mjereni.

## Sedmi krug: treći skup, nakon dorade pretrage

Upiti sada idu po rečenici i traže riječi u blizini. Skup ima nove izvore koji nisu korišteni za ugađanje. Mjereno 27. 12. 2026.

| Izvor | Novi skup, prije dorade | Treći skup, poslije |
|---|---|---|
| Hrčak, sažeci | 8/24 | 19/24 |
| Hrčak, PDF | 20/24 | 1/24 |
| Narodne novine | 11/24 | 8/24 |
| **Ukupno** | **39/72 (54 %)** | **28/72 (39 %)** |

Po preinaci: doslovno 10/24, kratko 11/24, izmijenjeno 7/24 (prije 7/24). Lažnih nalaza: 0. Upita 1571, otvorenih stranica 138.

- Skupovi imaju različite izvore, pa stupci nisu čista usporedba prije i poslije. Učinak dorade time nije dokazan: sažeci su bolji, a izmijenjeni tekst nije.
- PDF-ovi trećeg skupa većinom su prikazi knjiga iz jednog časopisa. Pod adresom Hrčka OpenAlex ima 4 od 11 tih članaka. Ostale agent bez opće tražilice i bez vlastite zbirke teško može naći.
- Rezultat zato najviše ovisi o tome je li izvor u otvorenim popisima. To je razlog za zbirku uz agenta.
- Osam radova išlo je istodobno i dijelilo pauze po hostu; medijan od 500 s nije vrijeme jednog rada.

### Vrijeme jednog rada

Jedan rad trećeg skupa (407 riječi, 10 odlomaka), sam na računalu, bez zbirke. Po jedno mjerenje, 27. 12. 2026.

| Pamćenje | Prvi rezultat | Cijela provjera | Izvora |
|---|---|---|---|
| prazno | nema ga (pamćenje je prazno) | 103 s | 6 |
| puno, bez teksta stranica (prije) | 30 s, 2 izvora | 67 s | 6 |
| puno, s tekstom stranica (sada) | 0,6 s, svih 6 izvora | 69 s | 6 |

- Prije je prvi rezultat stizao tek na granici od 30 s jer je agent svaku poznatu stranicu ponovno otvarao, uz pauzu od 5 s po hostu. Otkad čuva tekst, mreža u prvom koraku ne treba.
- S punim pamćenjem nema novih upita. Cijela provjera nije brža jer drugi korak ponovno otvara stranice s podudaranjem.
- Puno pamćenje ovdje znači da je isti rad već provjeren. Za novi rad vrijedi samo za izvore koje je agent već otvorio.
- Radovi u jednom procesu pretražuju internet jedan za drugim. Prvi rezultat drugih radova to ne zadržava.

## Granice

- Prva ocjena drugog kruga bila je 6/16. Hrčak isti članak nudi na više adresa s nepovezanim brojevima; `bench/web-hrcak-zapisi.ts` ih sada razrješava. Prvi krug se time nije promijenio.
- Treći krug je mjeren samo na prijašnjim promašajima i na malom uzorku, a agentu je u uputi navedeno nekoliko hrvatskih domena, među njima domene svih vrsta izvora iz mjerenja.

- Indeks od 55 izvora sadrži sve tražene izvore, pa 71/72 mjeri motor, a ne pokrivenost weba.
- Broji se samo točna adresa. Isti tekst na drugoj adresi vodi se kao promašaj.
- Jedan upit po odlomku; neke su kratke rečenice općenite, npr. „Prilozi su sastavni dio pravilnika”.
- Drugi krug nema prethodne pogotke, pa ne pokazuje pogoršava li neka postavka ono što je prije radilo.
- Wikipedija je zbog odgovora 429 dala 6 članaka, a PDF-ova je 12; ti izvori daju po više odlomaka.
- Parafraza i prijevod nisu mjereni. Lažni pogoci pretrage nisu mjereni jer ona vraća samo adrese.

## Postupak

- Odlomci: doslovno (40 do 80 riječi), kratko (10 do 22 riječi) i mehanički izmijenjeno, po 24.
- Upit je najdulja rečenica odlomka, najviše 25 riječi. Pretragu izvršava model koji ne zna točan izvor, a ocjenjuje skripta.
- Tekstovi izvora ostaju u `podaci/`, izvan repozitorija.

    node bench/mjerenje-web-tocnost.ts izvori
    node bench/mjerenje-web-tocnost.ts upiti
    node bench/mjerenje-web-tocnost.ts ocijeni
    node bench/web-hrcak-zapisi.ts <mapa s krugovima>
    node bench/web-drugi-krug.ts <mapa s adresama>
    node bench/web-agent.ts <mapa s adresama>
    SKUP=novi node bench/mjerenje-web-tocnost.ts izvori
    node bench/web-agent-izravno.ts [novi|treci]

Za Brave: naredbe `proba 1` i `mjeri`, najviše 1000 zahtjeva. Iza proxyja treba `NODE_USE_ENV_PROXY=1`.
