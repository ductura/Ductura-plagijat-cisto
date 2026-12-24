# 01 Javni izvori: Dabar/repozitoriji, Crossref, točne fraze

Zadatak 1 iz plana provjere plagijata. Izvan produkcije, bez novih tablica,
migracija i deploya. Kod: `src/javni.ts`, testovi: `test/javni.test.ts`
(lažni fetch i primjer XML-a, bez stvarnih mrežnih poziva).

Pokretanje: `node --test test/*.test.ts` (Node 24, bez novih ovisnosti).

## Što radi

Sva tri dijela vraćaju istu strukturu `JavniIzvor`: naslov, autori, datum,
godina, identifikator, poveznica, sažetak ako postoji, vrsta. Tako se javni
izvor kasnije indeksira istim otiscima kao studentski rad, s poveznicom u
izvještaju, ne kopijom tuđeg teksta.

a) `parseOaiPmh(xml)` parsira OAI-PMH ListRecords/GetRecord odgovor s
oai_dc metapodacima (Dabar i repozitoriji): naslov, autori, datum,
identifikator, poveznica, sažetak. Bez vanjskog XML parsera: entiteti,
CDATA i prefiksi imenskih prostora rješavaju se u modulu. Obrisani zapisi
(status="deleted") preskaču se, `resumptionToken` vraća se za sljedeću
stranicu, OAI greška vraća se kao `greska`, ne kao zapis. Sažetak je
najdulji `dc:description` (hr/en), poveznica preferira landing stranicu
repozitorija pred URN-om.

b) `CrossrefKlijent` s ubrizgavanim fetchom: `trazi({ naslov, autor, rows })`
ili slobodan bibliografski upit. `parseCrossrefOdgovor(json)` čisto parsira
odgovor (DOI, autori, datum iz date-parts, sažetak bez JATS oznaka).
Opcija `mailto` ulazi u Crossref polite pool. HTTP greška i prazan upit
bacaju grešku, ne vraćaju tiho prazan rezultat.

c) `pripremiUpiteZaFraze(tekst, opcije)` bira najdulje rečenice (zadano
najmanje 8 riječi, fraza se reže na 25 riječi) i radi upite u navodnicima.
Tvrdi strop je 20 upita po radu (`MAX_UPITA_FRAZA`), i ako se traži više.
Isključenje: `omoguceno: false` globalno, ili `fakultet` +
`iskljuceniFakulteti` po fakultetu. `pretraziTocneFraze(tekst, pretrazivac,
opcije)` izvršava upite redom preko ubrizganog pretraživača; kad je
pretraga isključena, pretraživač se uopće ne zove, a greška jednog upita
ne ruši ostale. Dijeljenje rečenica čuva kratice (npr., prof., dr.),
inicijale i decimalne brojeve.

## Granice i pravila

- Samo javno dostupni izvori, bez zaobilaženja paywalla i bez struganja
  stranica koje to zabranjuju. Pri preuzimanju iz repozitorija poštovati
  uvjete korištenja i robots pravila, uz razumnu brzinu zahtjeva.
- Pretraga fraza je jedini trošak po radu: najviše 20 upita, samo kad
  indeks ne nađe ništa, isključivo po fakultetu (dizajn, t. 3 i 5).
- Sličnost nije plagijat. Nastavnik odlučuje.

## Sljedeći koraci (nisu ovaj zadatak)

- Stvarno preuzimanje iz Dabara: ListRecords po setu i datumu uz
  resumptionToken, pa indeksiranje sažetaka i javnih punih tekstova.
- Odabir pretraživača s ugovorenim pristupom i cijena po upitu.
- Spajanje s indeksom otisaka i izvještajem, tek uz ugovor s fakultetom,
  pravnu osnovu i vlasničku odluku o tablicama.
