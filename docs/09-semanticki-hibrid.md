# Semantički hibrid: mjerenje na sintetičkom skupu

Datum: 16.12.2026. Izvan produkcije, bez novih ovisnosti u produkciji.
Prototip: prototip-provjera-plagijata/src/semantika.ts, testovi
test/semantika.test.ts, mjerenje bench/semantika-mjerenje.mjs.
Svi testovi prototipa: 71 od 71 prolazi.

## Nalaz ukratko

Na sintetičkom mjernom skupu ovog kruga hibrid od tri sloja bio je bolji od samih otisaka. To nije dokaz točnosti na pravim radovima ustanove; pragovi nisu validirani na takvom skupu.
1. Otisci i korijeni (postojeći): doslovno i blisko prepisivanje,
   dokazivi odlomci za izvještaj.
2. Semantički embeddingi rečenica: parafraza i prijevod, i kad se
   promijene gotovo sve riječi.
3. Nastavnik odlučuje. Nijedan sloj ne daje ocjenu krivnje.

Najveći dobitak je prijevod: otisci ga praktički ne vide (prosjek 0,7
posto), semantika ga vidi jasno (kosinus prosjek 0,907). Teža
parafraza skače s 33,2 na hibrid 59,5 posto.

## Model

paraphrase-multilingual-MiniLM-L12-v2 (sentence-transformers), ONNX
kvantiziran preko @xenova/transformers samo u mjernom prototipu.
- Hrvatski je među podržanim jezicima, ukupno 50+ jezika.
- 384 dimenzije, 117 milijuna parametara, licenca Apache-2.0
  (dopuštena po pravilu o licencama).
- Lokalni cache modela oko 130 MB, radi na CPU-u, tekst ne izlazi van.
- Učitavanje oko 3,4 sekunde kad je model već preuzet, mjerenje
  42 ms po rečenici na ovom stroju. Rad od 60 rečenica oko 2,5 sekunde
  samo za embeddinge, prihvatljivo za pozadinsku provjeru pri predaji.
- Granica: 128 tokena po rečenici u zadanoj postavci, duge rečenice
  treba rezati. Model je iz 2022., noviji veći modeli (npr. bge-m3,
  oko 2,2 GB) vjerojatno su točniji, ali teži za poslužitelj.

U produkciji bi model išao u worker kao zasebna ovisnost s vlasničkom
odlukom, ili se vektori računaju pri predaji i čuvaju uz rad
(384 broja po rečenici, oko 1,5 KB po rečenici u float32, manje u
kvantizaciji). Vektor rečenice nije tekst, ali iz njega se dio značenja
može rekonstruirati, pa za čuvanje vrijede ista pravila kao za otiske:
ugovor, rok čuvanja, brisanje, DPIA.

## Kako hibrid radi

1. Tekst se dijeli na rečenice, kratke se spajaju sa sljedećom.
2. Svaka rečenica dobije vektor od 384 broja.
3. Za svaku rečenicu traži se najsličnija rečenica u izvoru (kosinus).
   Prosjek najboljih podudaranja simetričan je u oba smjera, pa kraći
   tekst ne napuhuje rezultat. Najjači par ide u izvještaj kao odlomak.
4. Semantički kosinus skalira se: 0,45 i niže je 0 posto, 0,90 i više
   je 100 posto, jer nepovezane rečenice istog područja znaju imati
   kosinus 0,4 do 0,6.
5. Hibridni postotak: 60 posto semantika, 40 posto otisci i korijeni.
   Otisci ostaju jer daju dokazive odlomke i hvataju doslovno
   prepisivanje i kad semantika oklijeva.

Za veliku bazu: vektori rečenica traže približno pretraživanje
najbližih susjeda (npr. pgvector u postojećem Postgresu, vlasnička
odluka). Redoslijed u produkciji: prvo otisci suze kandidate, semantika
uspoređuje samo kandidate, ne cijelu bazu.

## Mjerenje

Testni skup 17 parova: 5 parafraza (postojeći skup), 4 prijevoda
hrvatski prema engleskom, 6 nepovezanih, 2 teška negativa (isto
područje i pojmovi, druga tvrdnja ili tema). Mali skup, brojevi su
smjer, ne jamstvo. Prije produkcije treba veći skup s pravim radovima.

Prosjeci po vrsti:

| vrsta | n | kosinus | otisci i korijeni | hibrid |
|---|---|---|---|---|
| parafraza | 5 | 0,911 | 72,1 | 86,1 |
| prijevod | 4 | 0,907 | 0,7 | 58,5 |
| nepovezano | 6 | 0,163 | 1,1 | 0,5 |
| teški negativ | 2 | 0,723 | 35,1 | 50,4 |

Točnost na pragovima: otisci prag 25 daje 12 od 17 (prijevodi padaju),
kosinus prag 0,65 daje 15 od 17, hibrid prag 35 daje 15 od 17.
Najslabiji pozitivan hibrid je 54,9 (prijevod), najjači negativan
51,0 (teški negativ), pa prag oko 53 na ovom malom skupu odvaja sve,
ali razmak je uzak i prag se ne smije birati na 17 parova.

Poštena granica: teški negativi su stvarna slabost. Rečenice s istim
pojmovima i suprotnom tvrdnjom imaju kosinus 0,671, a ista tema s
drugim sadržajem 0,774. Semantika mjeri sličnost značenja, ne istinitost
ni autorstvo. Zato izvještaj mora pokazati parove rečenica nastavniku,
a ne samo postotak, i zato dokaz nastanka ostaje glavni sloj.

## Sljedeći koraci

1. Veći testni skup: pravi seminarski radovi, parafraze pisane
   namjerno teško, prijevodi u oba smjera, teški negativi iz istog
   kolegija. Prag tek na tom skupu.
2. Usporedba s novijim modelom (bge-m3 ili sličan) na istom skupu,
   mjerenje točnosti prema veličini i brzini.
3. Prikaz parova rečenica u HTML izvještaju uz odlomke otisaka.
4. Produkcija tek uz vlasničku odluku: worker s modelom, tablice za
   vektore, ugovor, GDPR i DPIA prije indeksiranja studentskih radova.

Izvori o modelu: kartica modela sentence-transformers/
paraphrase-multilingual-MiniLM-L12-v2 na Hugging Faceu (hrvatski među
jezicima, 384 dimenzije, Apache-2.0), provjereno 16.12.2026.
Mjerenje je vlastito, skripta bench/semantika-mjerenje.mjs.
