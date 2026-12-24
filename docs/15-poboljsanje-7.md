# Poboljšanje hibrida, sedmi krug: veći skup parafraza, više izvora, brzina, izvješće za nastavnika

Datum: 16.12.2026. Izvan produkcije, bez novih ovisnosti u prototipu.
Mjerenja: bench/poboljsanje7.mjs i bench/brzina-7.mjs, skupovi
bench/skup-7.mjs i bench/parafraze-7.json, rezultati
bench/rezultati-poboljsanje7.json i bench/rezultati-brzina-7.json.
Svi testovi prototipa: 137 od 137 prolazi (bilo 127).

## Veći skup AI parafraza i lažno pozitivni

80 rečenica, 8 tema (šest iz petog kruga i dvije nove: ugovori i
potrošači, tjelesna aktivnost i zdravlje), 4 stila povratnog
prijevoda NLLB modelom lokalno: hr-en-hr, hr-de-hr, hr-fr-hr i
dvostruki hr-en-de-hr, po 20 rečenica. Generiranje je trajalo
38 minuta na ovom stroju i spremljeno je u bench/parafraze-7.json,
pa se mjerenje ponavlja bez ponovnog generiranja.

Detekcija mpnet embeddingima, kosinus izvor prema parafrazi:

- Prosjek 0,861, medijan 0,940, najmanji 0,107.
- Po stilu na pragu 0,75: hr-de-hr 19/20, hr-fr-hr 18/20,
  hr-en-hr 17/20, dvostruki hr-en-de-hr 17/20, ukupno 71/80.
- Po temi: pet tema 10/10 ili 9/10, ali ugovori i potrošači
  samo 4/10.

Razlog za ugovore nije detekcija nego generiranje: NLLB na pravnom
tekstu degenerira u ponavljanje, primjer "U skladu s člankom 3.
stavkom 1. stavkom 1. stavkom 2. stavkom 2..." i izmišlja sadržaj.
Pokvarenih parafraza (omjer riječi iznad 2 ili više od 30 posto
ponovljenih trigrama) ima 5/80, od toga 4 u temi ugovora. Bez
pokvarenih detekcija na pragu 0,75 je 71/75, odnosno 94,7 posto.
To je granica testnog skupa, ne dokaz da bi pravi AI alat
parafrazirao pravni tekst jednako loše. Za pravne tekstove skup
treba bolji generator parafraza.

Lažno pozitivni, drugi rad iste teme drugog autora, 88 rečenica
prema svim izvornim rečenicama svoje teme:

- Najveći kosinus po rečenici: prosjek 0,543, medijan 0,537,
  maksimum 0,845.
- Na pragu 0,75 lažno pozitivne su 2/88 rečenice, preciznost
  0,973 uz odaziv 0,888. Na pragu 0,85 lažno pozitivnih nema,
  odaziv pada na 0,825.
- Na razini dokumenta: procjena udjela za drugi rad iste teme
  0,8 do 10,5 posto, zastavica 0/8 tema. Jedna slična rečenica
  ne diže zastavicu, što je ispravno ponašanje.

## Više izvora u jednom radu

Novo u src/vise-izvora.ts: ponderiraniUdjeli, udio po izvoru
ponderiran riječima umjesto brojem rečenica, dvosmislene rečenice
dijele se po pola, ostatak je vlastiti ili neprepoznat dio, zbroj
je 1. Kandidati su svih 8 tema, pa dodjela radi i uz distraktore.

- Tri izvora i vlastiti dio, 40 rečenica, 530 riječi: istina
  30,0 / 28,9 / 24,2 posto i 17,0 vlastito, procjena
  27,9 / 28,9 / 24,2 i 19,1 vlastito. Najveća pogreška udjela
  2,1 postotni bod.
- Jedan dominantan izvor, 33 rečenice: procjena točna u svim
  udjelima, pogreška 0.
- Samo vlastiti tekst iz dvaju drugih radova: procjena vlastitog
  95,1 posto, jedna rečenica (4,9 posto riječi) lažno dodijeljena
  izvoru iste teme. To je ista pojava kao lažno pozitivne
  rečenice gore i razlog da se udio čita kao procjena, ne presuda.

## Brzina: rad od 8.000 riječi prema 100.000 radova

Novo u src/brzi-indeks.ts: kotrljajući hash 8-grama umjesto
SHA-256 po gramu, winnowing dequeom, indeks kao sortirana
tipizirana polja (hash i docId, 8 bajtova po otisku), upit
binarnim pretraživanjem, centroidi dokumenata za semantički
predfilter. Hash riječi ne razlikuje dijakritike, pa jedan prolaz
radi ono što je stari put radio dvaput.

Mjereno na ovom stroju (1,5 CPU), bez paralelnog opterećenja:

- Otisci rada od 8.000 riječi: stari put 215,7 ms, novi 7,3 ms,
  ubrzanje 29,5 puta. Broj otisaka sličan, 3.188 prema 3.219.
- Simulirani indeks: 100.000 radova po 600 otisaka (prosječan rad
  1.500 riječi), ukupno 60 milijuna otisaka, 457,8 MB. Radix
  sortiranje gradnje 10,0 sekundi, jednokratno i izvan provjere.
- Upit otiscima rada od 8.000 riječi: 6,5 ms s ugrađenim
  prepisanih dijelom (najbolji kandidat točan, 600 pogodaka,
  ukupno 42 kandidata), 6,6 ms čist rad (39 kandidata od
  slučajnih kolizija 32-bit hasha, svi s malo pogodaka).
- Stari indeks na 200 dokumenata: gradnja 5,7 sekundi, provjera
  107,7 ms. Map hex stringova na 100.000 radova ne stane u
  memoriju, zato se stari put ne mjeri izravno na toj veličini.
- Semantički predfilter centroidima 100.000 dokumenata: 384
  dimenzije 146,5 MB i upit 86,9 ms, 768 dimenzija 293 MB i
  upit 125,9 ms.
- Potvrda kandidata rečenicu po rečenicu, 400 rečenica rada prema
  20 kandidata po 75 rečenica, 600.000 parova: 454,1 ms na 384
  dimenzije, 770,3 ms na 768.
- Embedding rečenica je najsporiji dio: 400 rečenica (5.539
  riječi) mpnet 32,6 sekundi, MiniLM 7,6 sekundi, batch 32, model
  već učitan. Za 8.000 riječi, oko 580 rečenica, to je red
  veličine 47 sekundi mpnet i 11 sekundi MiniLM na ovom stroju.

Zaključak o brzini: indeks i upit nisu usko grlo, ni na 100.000
radova. Usko grlo je embedding na CPU-u. Produkcijski odgovor je
worker s modelom i red čekanja, MiniLM za prvi prolaz i mpnet za
kandidate, ili jači stroj. Provjera se ne mora raditi u sekundi
predaje, može u minuti nakon predaje.

Granice simulacije: indeks je sintetički, hashovi su slučajni s
ugrađenim prepisanih dijelom, pa kolizije i kandidati odgovaraju
računu, ali pravi radovi dijele stop fraze i citate, što diže
broj kandidata. Zato se stop fraze i bibliografija i dalje
izuzimaju prije indeksiranja. Kolizija 32-bit hasha očekivana je
na 60 milijuna otisaka, pogodak zato samo bira kandidate, a
potvrda ide usporedbom teksta.

## Izvješće za nastavnika u 30 sekundi

Novo u src/izvjestaj-nastavnik.ts, primjer
docs/primjer-izvjestaja-nastavnik.html iz slučaja tri izvora.
Redoslijed je: veliki postotak i zaključak u jednoj rečenici
("Treba pogledati: 80,9 % rada slično je izvorima, najviše izvoru
... Sličnost nije dokaz plagijata, odluka je vaša."), trake udjela
po izvoru, tri najjača odlomka jedan uz drugi (u radu, u izvoru),
što nije ušlo u postotak i što dalje. Bez ocjene krivnje i bez AI
postotka, student vidi isto izvješće, mobilni prikaz i ispis.
Tekst se escapea, test pokriva i umetanje skripte u naslov.

## Granice ovog kruga

- Skup je sintetički i malen, teme su pisane za prototip, drugi
  rad iste teme nije pravi studentski rad drugog autora.
- Parafraza je povratni prijevod NLLB modela, ne ChatGPT
  parafraza. Na pravnom tekstu generator degenerira, pa je tema
  ugovora slaba točka skupa, ne nužno detekcije.
- Indeks od 100.000 radova je simuliran, ne pravi. Embedding
  vremena variraju s opterećenjem stroja.
- Produkcija i dalje traži vlasničku odluku: worker s modelom,
  tablice otisaka i vektora, ugovor s fakultetom, GDPR i DPIA
  prije indeksiranja studentskih radova.
