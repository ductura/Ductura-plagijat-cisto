# Kod i formule

Modul `src/kod-formule.ts`, jedanaesti sloj paketa, povrh starijih
modula `kod.ts` (tokeni, funkcije, blokovi) i `formule.ts` (stablo
formule). Prema dokumentu plagijat-drugi-nacini.md, odjeljak Kod i
formule. Izvan produkcije.

## Signali

- kod-otisci: normalizirani tokeni. Komentari, razmaci, viticaste
  zagrade, tocka-zarez i dvotocka van, tipovi i deklaracije van,
  identifikatori po ulozi unutar funkcije (ID1, ID2), literali po
  vrsti, pozivi biblioteka zadrzavaju ime. Ekvivalentne
  konstrukcije svode se: === i ==, ** i ^, x++ i x += 1, and i &&,
  not i !, def i function, in i of, zagrade zaglavlja for i if van,
  console.log i print, length i len. Python i JavaScript oblik
  istog rjesenja daju gotovo iste tokene. Otisci su shingle od pet
  tokena po funkciji, redoslijed funkcija ne utjece. Najdulji
  zajednicki slijed tokena samo pojacava ocjenu, ne nosi je sam,
  jer zajednicki predlozak daje dug slijed i postenim radovima.
  Jak signal trazi ocjenu najmanje 0,55 i najmanje 10 zajednickih
  shinglea, a kod kraci od 30 tokena izvan predloska ne boduje se.
- kod-struktura: kostur upravljanja po funkciji (grananje, petlje,
  pozivi, dodjele, usporedbe, povratci), bez operatora i imena,
  funkcije sortirane pa premjestanje ne utjece. Hvata prepisivanje
  u kojem su izrazi prepisani drugim operatorima. Jak trazi ocjenu
  najmanje 0,78 i najmanje 14 dogadjaja, jednostavan zadatak ima
  isti kostur za sve.
- kod-konstante: prepoznatljive konstante i stringovi.
  Uobicajene vrijednosti (0, 1, 2, 10, 100, 0,5) nose malu tezinu,
  decimale i stringovi veliku. Potvrdni signal: sam ne dize
  razinu, jer konstante mogu biti zadane u tekstu zadatka.
- formule-slijed: kanonski zapis formule. Komutativnost, LaTeX,
  Unicode i obican zapis, nadpisane znamenke, decimalni zarez,
  x*x i x^2, (a+b)^2 i razvijeni polinom, x/2 i 0,5x, sqrt(x) i
  x^(1/2), strane jednakosti sortirane. Preimenovanje varijabli
  uzima najmanji zapis medu svim preimenovanjima do sest
  varijabli, pa zapis ne ovisi o abecedi oznaka. Slijed se
  usporedjuje kao redoslijed koraka izvodjenja, ponderiran
  slozenoscu formule. Jak trazi najmanje tri netrivijalne uparene
  formule, jedna poznata formula iz udzbenika nije signal.
- formule-struktura: kostur izvodjenja, obrasci eksponenata i
  clanova po koraku bez koeficijenata i oznaka. Jak trazi
  najmanje cetiri koraka i ocjenu najmanje 0,75.
- formule-konstante: rijetke brojcane konstante u formulama,
  potvrdni signal kao kod-konstante. Indeks varijable (v0) nije
  konstanta, konstante se citaju iz stabla, ne regexom.

Visoka razina trazi najmanje dva jaka neovisna signala, od toga
najmanje jedan sadrzajni (otisci, konstante ili slijed formula).
Nema iznimke za jedan signal. Srednja je jedan jak signal osim
konstanti samih, ili ukupna ocjena najmanje 0,5 uz najmanje dva
dostupna signala. Nema ocjene krivnje i nema AI postotka.

Predlozak: pocetni kod zadatka i zadane formule iskljucuju se
prije bodovanja (shingle, grami kostura, konstante, formule) i
iskljucenje je vidljivo u izvjestaju. Kohorta istog kolegija daje
tezinu rijetkosti: shingle, konstante, formule i grami cesti u
kohorti nose manje, a ocjena otisaka i slijeda mnozi se
prosjecnom rijetkoscu zajednickih dijelova, pa pocetni kod koji
nije dan kao predlozak, a ima ga cijela kohorta, ne dokazuje
nista.

Ulaz je `KodFormuleRada`: kod kao tekst ili blokovi, formule kao
popis, ili tekst rada iz kojeg se citaju blokovi koda i formule.

## Mjerenje

`bench/mjerenje-kod-formule.mjs`, rezultati
`bench/rezultati-kod-formule.json`. Ogledni skup sastavio je isti
autor kao modul, pa je hvatanje gornja procjena.

- Posteni parovi istog zadatka, 8 zadataka, drugo rjesenje drugim
  algoritmom: niska 8 od 8, najveca ocjena 0,332, i s kohortom i
  bez nje. Jedan zadatak (racun) ima jake konstante iz teksta
  zadatka, ali konstante same ne dizu razinu.
- Razliciti zadaci: 56 parova, niska 56, najveca ocjena 0,183.
- Prepisan kod, po 8 parova: preimenovanje i komentari visoka 8,
  premjestene funkcije visoka 8, ekvivalentne konstrukcije
  visoka 8, promijenjene konstante i stringovi visoka 8, sve
  zajedno visoka 8. Jaki signali su otisci i struktura, konstante
  kad nisu promijenjene.
- Djelomicno prepisana jedna od dvije funkcije: visoka 4,
  srednja 3, niska 1 od 8. Pola koda prepisanog vidi se, manji
  udio slabije.
- Isti predlozak uz postena razlicita rjesenja: s predloskom
  niska 8 od 8, bez predloska srednja 8 od 8. Predlozak je
  obavezan ulaz u pilotu.
- Formule, 6 izvodjenja: posteno drugo izvodjenje iste teme
  niska 6 od 6, najveca ocjena 0,179. Prepisano izvodjenje s
  drugim oznakama i ekvivalentnim zapisom visoka 6 od 6, jaki
  signali slijed i struktura. Djelomicno, dva koraka od pet uz
  ostatak drugog izvodjenja: niska 6 od 6. Jedna poznata formula
  na obje strane: niska.
- Brzina oko 1,4 ms po usporedbi s kohortom.

Popravci iz mjerenja: najdulji zajednicki slijed nosio je ocjenu
otisaka i kroz predlozak, sada samo pojacava. Konstante iz
teksta zadatka dizale su posten par na srednju, sada su potvrdni
signal. Kostur koda ovisio je o redoslijedu funkcija, sada je po
funkciji sortiran. Preimenovanje varijabli ovisilo je o abecedi
oznaka kad se clanovi polinoma sortiraju, sada se uzima najmanji
zapis medu preimenovanjima. Dijeljenje s brojem i korijen nisu
davali isti zapis kao mnozenje koeficijentom i potencija 1/2,
sada polinomski kanonski oblik to svodi.

## Granice

- Ogledni skup je malen i sastavio ga je isti autor kao modul.
  Pravi studenti istog zadatka cesto pisu isti algoritam, ne
  drugi, pa ce posteni parovi u pilotu biti blizi nego ovdje.
  Kohorta istog kolegija i predlozak tada odlucuju, pragove treba
  kalibrirati na pravim rjesenjima u tihom pilotu.
- Student koji prepise algoritam vlastitim konstrukcijama,
  promijeni konstante i stringove i premjesti korake brise
  vecinu signala. Ostaju trag nastanka i obrana.
- Standardno izvodjenje zadano cijelom kolegiju bez predloska i
  bez kohorte moze izgledati kao prepisano. Zadani postupak ide
  u predlozak, kao i zadane formule.
- Normalizacija je gruba, bez pravog parsiranja jezika. Pokriva
  Python, JavaScript i C obitelj. Makroi, generatori i
  metaprogramiranje mogu zavarati tokene.
- Formule slozenije od polinoma (integrali, sume s granicama,
  matrice) usporedjuju se zapisom stabla, ne polinomski, pa
  ekvivalentan zapis takvih formula moze promaknuti.
- Produkcija trazi vlasnicku odluku, ugovor s fakultetom, GDPR i
  DPIA. Nista od ovoga nije u produkciji.
