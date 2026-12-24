# Zadatak 3: parafraza

Gotovo 16.12.2026. Modul src/parafraza.ts, testovi test/parafraza.test.ts, 11 od 11 prolazi. Cijeli test set prototipa u trenutku mjerenja: 54 od 54 prolazi, node --test test/*.test.ts. Izvan produkcije, bez novih ovisnosti, postojeće datoteke nisu dirane.

## Kako radi

- Svođenje na korijen, korijenRijeci: skidaju se dijakritici i uobičajeni nastavci, padežni, glagolski, pridjevski na -ski i -čki, komparativ i superlativ, nepostojano a, sibilarizacija (nastavnici i nastavnik). Kratke riječi do 3 slova se ne diraju, korijen ne smije pasti ispod 3 slova. Drugi prolaz skida samo zadnji samoglasnik, inače se reže preduboko. Pravila imaju zaštite da imenice ne režu kao glagole: fakulteti, ankete, koristi, rezultati, bolesti, pravila i pravo daju različite korijene.
- Mali rječnik sinonima za akademske riječi, SINONIMI, spaja korijene: istraživanje i studija, pokazati i ukazati, uporaba i korištenje, kvaliteta i kakvoća, rezultati i nalazi, nastavnik i profesor, ocjenjuju i vrednuju, pisac i autor, znanje i znanost i slično. Rječnik radi nad korijenima, pa pokriva sve padeže i oblike odjednom.
- Stop riječi izbacuju se prije usporedbe, korijeniTeksta. Negacija se time gubi, vidi ograničenja.
- Otisci nad korijenima, otisciParafraze: n-gram od 5 korijena, kraći nego 8 riječi kod doslovnog prepisivanja, winnowing prozor 4. Dijeljeni niz od 8 korijena uvijek se hvata.
- Usporedba, usporediParafrazu i detaljiParafraze: postotak je težinski zbroj, 55 posto Dice nad korijenima, 30 posto Dice nad bigramima korijena, 15 posto podudaranje otisaka od 5 korijena. Detalji vraćaju i zajedničke korijene, da nastavnik vidi zašto je sličnost visoka. Napomena u rezultatu: sličnost parafraze nije plagijat, nastavnik odlučuje.
- Mjerenje, izmjeriParove: par se označava kao parafraza kad je postotak barem prag, zadano 25, prag je podesiv.

## Mjerenje

Testni parovi su u modulu, TESTNI_PAROVI, 5 parafraza i 5 nepovezanih tekstova. Četiri parafraze bliske su originalu, jedna je namjerno teža, s drugim redom i drugim riječima. Tri nepovezana para iz istog su područja, obrazovanje, da mjerenje ne bude prelagano.

| Par | Vrsta | Postotak | Dice korijena | Dice bigrama | Otisci |
|---|---|---:|---:|---:|---:|
| pravila o umjetnoj inteligenciji | parafraza | 83,5 | 95,5 | 78,3 | 50,0 |
| anketa o digitalnim alatima | parafraza | 79,6 | 97,9 | 69,4 | 33,3 |
| kvaliteta obrazovanja | parafraza | 80,6 | 95,5 | 72,7 | 42,1 |
| tjelesna aktivnost i zdravlje | parafraza | 83,7 | 91,3 | 80,0 | 63,2 |
| provjera izvornosti, teža parafraza | parafraza | 33,2 | 48,3 | 22,2 | 0,0 |
| rukomet i vrtlarstvo | nepovezano | 0,0 | 0,0 | 0,0 | 0,0 |
| vrijeme i kamatne stope | nepovezano | 0,0 | 0,0 | 0,0 | 0,0 |
| knjižnica i laboratorij | nepovezano | 0,0 | 0,0 | 0,0 | 0,0 |
| stipendije i radionice pisanja | nepovezano | 0,0 | 0,0 | 0,0 | 0,0 |
| upisi i ispitni rokovi, isto područje | nepovezano | 6,7 | 12,1 | 0,0 | 0,0 |

- Točnost na pragu 25: 10 od 10, 100 posto.
- Prosjek parafraza 72,1, prosjek nepovezanih 1,3.
- Najmanja parafraza 33,2, najveći nepovezani 6,7. Razmak je velik, prag 25 sjedi između, bliže težoj parafrazi nego nepovezanima.
- Prag je podesiv i to se vidi u testovima: na pragu 90 nijedan par nije označen kao parafraza, na pragu 0 svi jesu.

## Ograničenja

- Parovi su mali i ručno napravljeni. Četiri parafraze dijele većinu riječi s originalom, zato su postoci visoki. Teža parafraza, s drugim redom i riječima izvan rječnika sinonima, pada na 33,2. Prava parafraza s još više prepisivanja može pasti ispod praga 25 i proći neopaženo.
- Rječnik sinonima je malen. U težem paru čestitost i poštenje te jednaki uvjeti i ravnopravan položaj nisu spojeni jer ih rječnik nema. Svaka nova domena traži dopunu rječnika ili drugi pristup.
- Negacija se izbacuje sa stop riječima, pa tekst suprotnog značenja može izgledati slično. Sličnost ovdje mjeri riječi i korijene, ne značenje.
- Svođenje na korijen griješi na rubovima: dativ množine tipa sestrama i biljkama, nepravilni glagoli, homografi poput more i mora koji daju isti korijen. Dio se krpa rječnikom, dio ostaje.
- Uspoređuju se cijeli tekstovi, ne odlomci. Za cijeli rad treba usporedba po odlomcima ili klizećem prozoru i indeks otisaka nad korijenima, inače kratka parafraza u dugom radu nestaje u prosjeku. Kratki tekstovi daju nestabilan postotak.
- Postotak nije dokaz. Zajednički korijeni u detaljima služe nastavniku da sam prosudi.

## Sljedeći korak

Veći skup parova iz stvarnih studentskih radova i izvora, pa prag mjeriti na tom uzorku, ne na ovih 10. Tek onda ima smisla spajati otiske nad korijenima na indeks izvora i uspoređivati po odlomcima. Semantička sličnost izvan rječnika sinonima, primjerice embedding, traži odluku o novoj ovisnosti ili vanjskoj usluzi, ovdje nije rađena.
