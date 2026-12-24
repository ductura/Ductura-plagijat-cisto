# Poboljšanje semantičkog hibrida, četvrti krug: kazna za suprotnost

Datum: 16.12.2026. Izvan produkcije, bez novih ovisnosti u prototipu.
Mjerenje: bench/poboljsanje4.mjs, rezultati bench/rezultati-poboljsanje4.json.
Svi testovi prototipa: 98 od 98 prolazi (bilo 90).

## Problem iz trećeg kruga

Kazna za suprotnost lažno je okidala na parafrazama s negacijom na
obje strane, 4 pozitivna para s jakošću 0,8 i više. Dijagnoza po
paru dala je pet uzroka, svi u src/negacija.ts:

1. Opseg negacije: "ne znaju što smiju" negacija je okretala "smiju"
   (korijen dopusten) u zabranjeno, jer se gledala udaljenost do 3
   riječi bez granice zavisne rečenice.
2. Paritet cijelog teksta: "nema pravila, ne znaju" (2 negacije) prema
   "pravila nedostaju, ne znaju" (1) izgledalo je kao suprotnost.
3. "Sigurnosne kopije" hvatale su se kao tvrdnja o sigurnosti nasuprot
   "opasnost", jer je antonim dopuštao razliku korijena do 3 slova.
4. Implicitna oskudica: "teško nalaze" i "struggle to find" nisu se
   brojili kao negacija, pa je "nedostaje" na drugoj strani izgledalo
   kao negacija samo u jednom tekstu.
5. Hrvatska negativna konkordancija: "ne ulažu ni u dizalice" brojilo
   se kao dvije negacije, paritet paran, suprotna tvrdnja promašena.

## Što je napravljeno

1. Opseg negacije po segmentu rečenice: segment se diže na
   interpunkciji i veznicima zavisne rečenice (što, da, jer, koji...).
   Negacija okreće antonim samo u istom segmentu, do 3 riječi daleko,
   i samo ako između stoje pomoćni glagoli ili prilozi. "Ne smije"
   i dalje znači zabranjeno, "ne znaju što smiju" više ne.
2. Negacija na obje strane: razlika pariteta tada je slaba zastavica
   0,35, ne jaka kazna 0,8. Zajedničke negacije poništavaju se prije
   pariteta, pa "bez kabela nemaju internet" prema "bez kabela imaju
   internet" i dalje hvata razliku.
3. Konkordancija: ni, niti, nitko, nikad i englesko nor ne dodaju
   broj kad u segmentu već postoji negacija. Englesko "no" ispred
   imenice (has no access, there is no evidence) i neither broje se
   kao negacija, hrvatsko "no" (ali) ne.
4. Implicitna oskudica: teško, teže, struggle, difficult i oskudica
   broje se kao negacija tvrdnje, kao nedostaje i manjka.
5. Antonimi po kontekstu: točan korijen ili jedan nastavak viška,
   pa sigurnosne kopije više nisu sigurnost. Puna jakost 0,85 samo uz
   zajedničko sidro konteksta (zajednički sadržajni korijen), bez
   sidra slaba zastavica 0,4. Novi parovi po dimenzijama: smjer
   promjene, zaštita (štit/ugrožav), privlačenje, dokazivanje,
   zarada, poboljšanje, uspjeh/propast, pristajanje/odbijanje,
   brzina/kašnjenje, hrabrost/oprez, nastavljanje/prekidanje.
   Negativni pridjevi (nedostupni, nejasni) i okrenuti antonimi
   (nije važna) vrijede kao negacija kad drugi tekst taj par nema.
6. Jakost kazne je sličnošću ponderiran prosjek po obostranim
   parovima rečenica, ne najjači par. Jedna okrenuta rečenica među
   prepisanima kažnjava razmjerno. Najjača ostaje za zastavicu.
7. Veći skup: bench/skup-negacija.mjs, 30 tema s negacijom, svaka
   parafraza s negacijom u drugom obliku, prijevod, suprotna tvrdnja
   i nepovezano. Ukupno 350 parova: parafraza 80, prijevod 95,
   suprotna tvrdnja 75, nepovezano 80, teški negativ 20.
8. Kalibracija ponovno na polovici po temama (172 para), ocjena na
   provjernoj (178). Parametri zapisani kao KALIBRACIJA_4 u
   src/semantika.ts.

## Mjerenje kazne same

Po rečenici, usklađenoj po redu, na svih 350 parova: parafraza
0 od 80 s jakošću barem 0,5, prijevod 0 od 95, suprotna tvrdnja
75 od 75. U hibridu, ponderirana jakost: lažne kazne iznad 0,3
nula od 175 pozitivnih parova kod oba modela i ansambla, prosječna
jakost pozitivnih 0,004, suprotnih 0,70 do 0,74. Suprotnih tvrdnji
s ponderiranom jakošću barem 0,5 je 59 do 61 od 75, ostale imaju
jednu jako okrenutu i jednu slabu rečenicu, pa kazna iznosi oko
26 do 33 boda umjesto punih 55 do 65, što je razmjerno.

## Mjerenje hibrida, provjerna polovica 178 parova

| metoda | prag | točnost | preciznost | odaziv | F1 | FP | FN |
|---|---|---|---|---|---|---|---|
| MiniLM, fiksni parametri 2. kruga | 39 | 0,961 | | | 0,961 | 5 | 2 |
| MiniLM, kalibrirano | 59 | 0,994 | 1,000 | 0,989 | 0,994 | 0 | 1 |
| mpnet, fiksni parametri | 34 | 0,966 | | | 0,967 | 5 | 1 |
| mpnet, kalibrirano | 61 | 1,000 | 1,000 | 1,000 | 1,000 | 0 | 0 |
| ansambl oba modela, kalibrirano | 55 | 0,994 | 1,000 | 0,989 | 0,994 | 0 | 1 |

Kalibrirani parametri: skaliranje kosinusa 0,30 do 0,80 (ansambl
0,85), težina semantike 0,8, kazna do 55 (MiniLM) odnosno 65 bodova.
U trećem krugu najbolje je bilo 0,975 točnosti uz 3 lažno negativna
na 118 parova; sada je provjera veća (178) i teža (negacije), a
lažno pozitivnih nema. Jedina pogreška MiniLM i ansambla je prijevod
gradskih vrtova en-hr, kosinus 0,625, hibrid 52 ispod praga 59.

Prosjeci po vrsti na provjeri, hibrid MiniLM prema mpnet: parafraza
89,8 prema 90,0, prijevod 78,8 prema 79,5, suprotna tvrdnja 34,0
prema 21,8, teški negativ 16,1 prema 17,1, nepovezano 1,8 prema
3,4. Brzina: MiniLM 29,7 ms po rečenici, mpnet 59,9 ms.

## Preporuka i granice

Za produkciju, kad vlasnik odluči: mpnet sam s kalibracijom 4.
kruga daje savršenu provjeru na ovom skupu, MiniLM je dvostruko
brži i gotovo jednak. Kazna za suprotnost više ne kažnjava
parafraze s negacijom, a suprotne tvrdnje spušta ispod praga.
Izvještaj i dalje pokazuje zastavicu i parove rečenica, ne samo
postotak, jer prepisana struktura s okrenutim zaključkom traži
pogled nastavnika.

Granice: sintetički skup, dvije rečenice, teme i negacije pisane
za ovaj skup, nema pravih seminarskih radova, nema njemačkog ni
drugih jezika osim hrvatskog i engleskog. Savršen rezultat mpneta
na 178 parova ne znači savršenstvo u produkciji, pragovi vrijede
za ovaj skup. Produkcija i dalje traži vlasničku odluku: worker s
modelom, tablice vektora, ugovor, GDPR i DPIA.
