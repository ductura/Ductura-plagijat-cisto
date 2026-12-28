# Cjeloviti hrvatski radovi, prirodne parafraze i odziv

Šesti krug [plana #2](https://github.com/ductura/Ductura-plagijat-cisto/issues/2), 28. 12. 2026. Provjera ovlasti uvedena je u servis. Pragovi izvještaja ostaju isti. U repozitoriju su skripte i zbrojevi, bez tekstova radova ili privatnih nalaza.

## Hrvatski radovi

`node bench/hr-izostavi.ts` provjerava pravila pristupa izdavača, DOI, licencu, poveznicu i otisak svakog PDF-a. Četiri cjelovita PDF-a časopisa AEC 15(2), ukupno 41 stranica. Radovi i njihovi autori navedeni su na stranicama izdavača za DOI [1](https://doi.org/10.69680/ac.15.2.1), [3](https://doi.org/10.69680/ac.15.2.3), [5](https://doi.org/10.69680/ac.15.2.5) i [6](https://doi.org/10.69680/ac.15.2.6), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Za učenje lema koristi se samo train iz [UD Croatian-SET r2.17](https://github.com/UniversalDependencies/UD_Croatian-SET/tree/r2.17), Agić i Ljubešić, CC BY-SA 4.0.

Nakon čitanja izdvaja se glavni tekst od uvoda te heuristički odabiru hrvatski blokovi od 96 riječi. Zaglavlja, tablice i ponovljene fraze mogu ostati. Od 12 središnjih riječi izbacuje se svaka treća. Isti se upit provjerava u punom indeksu, zatim bez svih blokova njegova rada. BM25 vraća do pet kandidata. LCS bira prvog sa šest od osam riječi istim redoslijedom. Stroža varijanta traži svih osam uz najviše jedan preskok po koraku i izdvaja višestruke pogotke za pregled.

| Postupak | Točan blok /68 | Drugi blok istog rada | Drugi rad | Dvojbeno | Kontrole s kandidatom /68 |
|---|---:|---:|---:|---:|---:|
| Oblici i LCS | 66 | 0 | 2 | 0 | 4 |
| Leme i LCS | 64 | 2 | 2 | 0 | 4 |
| Strogo, oblici | 63 | 0 | 0 | 5 | 4 |
| Strogo, leme | 63 | 0 | 0 | 5 | 4 |

Stroži kriterij isproban je na istom uzorku nakon prvog mjerenja. Kontrola broji svaki kvalificirani pogodak na razini upita čak i kad je izvor dvojben. Podudarna fraza može doista postojati u više radova. To nisu četiri presude o plagiranju. Potrebna je nova serija iz drugih časopisa i zasebno označavanje prirodnih hrvatskih parafraza.

## Prirodne parafraze

`node bench/prirodne.ts --preuzmi --labse` uz prethodno instaliran lokalni LaBSE. Opcija manjaMemorija obrađuje po dvije rečenice s jednom dretvom bez optimizacije grafa, predpakiranja i CPU arene. Uobičajene postavke servisa ostaju iste.

[Kanerva i sur., Turku Paraphrase Corpus](https://github.com/TurkuNLP/Turku-paraphrase-corpus/tree/b9e27562a666559c3267d31a27de04d0f55336fe), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Dvije serije iz finskog razvojnog skupa, 160 različitih grupa i 320 različitih rečenica. U svakoj je 40 parafraza s oznakom 4 i 40 srodnih parova s oznakom 2. Prva dopušta 8–45 riječi, druga 3–45 zbog dostupnosti grupa. Službeni test nije otvaran. Ovo je odluka o zadanom paru, bez traženja izvora.

| Kosinus LaBSE | Prva serija, točno / pogrešno označeno | Druga serija, točno / pogrešno označeno |
|---|---|---|
| 0,80 | 40 / 23 | 35 / 14 |
| 0,9181955650243725 | 27 / 2 | 17 / 2 |

Viši prag je odabran na prvoj seriji uz najviše dvije pogrešne oznake i zadržan na drugoj. Gubitak 18 točnih pogodaka na drugoj seriji ne opravdava opće podizanje praga. Na prvom uzorku leksička provjera pronalazi 2/40 uz 0/40 oznaka srodnih parova. Postojeći pokus s jezičnim pravilima pronalazi 36/40 uz 21/40 pogrešnih oznaka i šest dodatnih pregleda. Hrvatska pravila nisu prilagođena finskom. Brojke ne procjenjuju uspješnost na hrvatskim radovima.

## Brzina i kompatibilnost

`node bench/opterecenje-lema.ts 1000000 --mjesoviti --dugo`. Node 24.24.0, jedan sintetički odlomak po dokumentu, 50 milijuna pojava, 100 zagrijavanja i 1 000 ponavljanja po upitu. Isti postupak prije i poslije uz izmijenjen samo broj ponavljanja i zagrijavanja u odnosu na zadanu skriptu. Indeks preskače ponovnu normalizaciju već poznatih ključeva, računa doprinos jednom za jednake duljine kad nema ponavljanja pojma te zadržava opći postupak za ostale slučajeve.

| Upit | Prije p50 / p95 / p99 u ms | Poslije p50 / p95 / p99 u ms |
|---|---|---|
| Tri rijetke leme | 1,220 / 2,277 / 3,243 | 0,562 / 0,849 / 2,373 |
| Uz lemu u 80 % odlomaka | 1,397 / 2,215 / 4,607 | 0,600 / 0,840 / 1,191 |

Gradnja 36,71 → 27,84 s, vršni RSS procesa 787,93 → 783,97 MiB. Oba puta 101/101 provjerenih parova i položaja. Tisuću dodatnih različitih upita dalo je iste rezultate. Pojedinačni prolazi na dijeljenom računalu ne jamče iste dobitke na duljim radovima ili pri istodobnom pristupu.

[Veritas index9](https://github.com/ductura/Veritas/blob/e20e1a21830ee979c36e87cf198e5d5fa1d0012f/index9.md) koristi prikvačenu inačicu 4329d4e. Usporedba 500 upita po oblicima i 500 po lemama na sintetičkim podacima, do 50 kandidata, dala je iste rezultate u svim poljima. Veritas zasebno kontrolira svoj otisak. Nema prijenosa privatnih podataka.

## Pristup iz editora

Dva testa s PostgreSQL-om vraćaju rad na doradu tijekom učitavanja teksta izvora ili izvornog PDF-a. Prije izmjene oba su zahtjeva nastavniku vraćala 200. Nakon ponovne provjere odnosa korisnika i rada prije isporuke oba vraćaju 404 bez sadržaja rada. Testovi obuhvaćaju servis i oglednog domaćina. Ostaju provjera kroz stvarni klijent i zaseban slučaj istodobnog brisanja izvora.
