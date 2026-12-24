# Poboljšanje semantičkog hibrida, treći krug

Datum: 16.12.2026. Izvan produkcije, bez novih ovisnosti u prototipu.
Mjerenje: bench/poboljsanje3.mjs, rezultati bench/rezultati-poboljsanje3.json.
Svi testovi prototipa: 90 od 90 prolazi (bilo 80).

## Što je napravljeno

1. Veći i raznolikiji skup: bench/skup-veliki.mjs, 20 novih tema iz
   prava, medicine, tehnologije, okoliša, gospodarstva i kulture.
   Svaka daje parafrazu, prijevod hr-en, prijevod en-hr, suprotnu
   tvrdnju, teški negativ (ista tema, drugi sadržaj) i nepovezano.
   Ukupno 230 parova: parafraza 50, prijevod 65, suprotna tvrdnja 45,
   nepovezano 50, teški negativ 20. Sintetički tekstovi od dvije
   rečenice, nisu pravi radovi.
2. Jači model: paraphrase-multilingual-mpnet-base-v2 (768 dimenzija,
   cache 283 MB) prema MiniLM-L12-v2 (384 dimenzije, 130 MB), oba
   ONNX kvantizirana, lokalno, Apache-2.0 obitelj. Plus ansambl,
   prosjek kosinusa oba modela.
3. Kalibracija skaliranja kosinusa, težine semantike, kazne i praga
   na kalibracijskoj polovici po temama (112 parova), ocjena na
   provjernoj (118), i prag po vrsti.
4. Citati i navodnici: src/citati.ts. Citirano izlazi iz sličnosti,
   dug citat bez izvora u blizini (preko 15 riječi) diže zastavicu.
   Blok-citati, oznake izvora (Autor, 2021), [3] također van.
5. Tablice i formule: izlaze iz tekstualne sličnosti, uspoređuju se
   zasebno. Tablica otiscima ćelija (shingle od 3 ćelije), formula
   normalizacijom simbola i strukturnom varijantom s varijablama V.
6. Miješanje izvora: src/vise-izvora.ts. Svaka rečenica rada
   dodjeljuje se najboljem izvoru iznad praga, pokrivenost se zbraja
   po izvorima, dvosmislene rečenice se označavaju.

## Mjerenje, provjerna polovica 118 parova

| metoda | prag | točnost | preciznost | odaziv | F1 | FP | FN |
|---|---|---|---|---|---|---|---|
| MiniLM, fiksni parametri 2. kruga | 39 | 0,941 | | | 0,942 | 5 | 2 |
| MiniLM, kalibrirano | 52 | 0,966 | 1,000 | 0,932 | 0,965 | 0 | 4 |
| mpnet, fiksni parametri | 43 | 0,975 | | | 0,974 | 1 | 2 |
| mpnet, kalibrirano | 50 | 0,958 | 0,966 | 0,949 | 0,957 | 2 | 3 |
| ansambl oba modela, kalibrirano | 54 | 0,975 | 1,000 | 0,949 | 0,974 | 0 | 3 |

Kalibrirani parametri: MiniLM i ansambl skaliranje 0,45 do 0,80,
težina semantike 0,8, kazna do 55. Upozorenje: kod mpneta
kalibracija na 112 parova preuči, fiksni parametri su bolji na
provjeri. Zato se parametri ne mijenjaju u produkciji na temelju
ovog skupa, zapisani su kao KALIBRACIJA_3 u src/semantika.ts.

Brzina: MiniLM 24,3 ms po rečenici, učitavanje 3,5 s. mpnet
49,7 ms po rečenici, učitavanje 5,1 s, dvostruko sporiji i dvostruko
veći vektor za čuvanje. Ansambl plaća oboje.

Prosjeci po vrsti na provjeri, kosinus MiniLM prema mpnet:
parafraza 0,881 prema 0,906, prijevod 0,869 prema 0,915, suprotna
tvrdnja 0,760 prema 0,715, teški negativ 0,394 prema 0,394,
nepovezano 0,187 prema 0,206. Jači model najviše dobiva na
prijevodu i suprotnoj tvrdnji, što je točno gdje treba.

Prag po vrsti biran na kalibraciji: mpnet parafraza 65, prijevod 50;
MiniLM obje vrste 52. Na provjeri prag po vrsti ne diže točnost
iznad globalnog (0,977 za obje vrste kod oba modela), pa se zasad
ne uvodi, samo se prati.

Preostale pogreške ansambla: 3 lažno negativna, nijedan lažno
pozitivan. Dva su parafraze o pravilima o AI gdje kazna za
suprotnost lažno okida (jakost 0,85, negacija na obje strane:
"nema jasnih pravila" prema "pravila nedostaju"). Ukupno 4
pozitivna para imaju lažnu jakost 0,8 i više. Kazna samo kad je
jakost barem 0,5 ne mijenja rezultat. Sljedeći popravak je
polaritet po tvrdnji, ne po negacijskoj riječi.

## Citati, tablice, formule

Citati, 20 dokumenata s citiranim odlomkom izvora i vlastitim
tekstom: sličnost otisaka prije isključenja prosjek 63,6 posto,
poslije 0,3 posto. Isti citati bez izvora: zastavica 20 od 20.
Tablice: ista tablica pokrivenost 1,0, dvije izmijenjene ćelije
0,692, druga tablica 0,154. Formule: od 3 formule 2 točne
(E = m c^2 i razlomak s korijenom), 1 strukturna (F = m a prema
Q = x y). Ista formula sama nije plagijat, signal vrijedi uz tekst.

## Miješanje izvora

10 dokumenata, svaki parafraze 3 teme po 2 rečenice plus 4 vlastite
rečenice, 5 kandidata (3 prava izvora, 2 mamca), prag kosinusa 0,7:
MiniLM točne dodjele 57 od 60, vlastite slobodne 40 od 40,
pokrivenost 0,57 prema pravoj 0,6. mpnet 58 od 60, pokrivenost
0,58. Prag 0,75 i 0,8 gubi dodjele, 0,7 je bolji za dokument.

## Preporuka i granice

Za produkciju, kad vlasnik odluči: mpnet sam s fiksnim parametrima
ili ansambl ako worker podnosi dvostruki trošak, prag oko 43 do 54
ovisno o modelu, citati isključeni uz zastavicu, tablice i formule
zasebno, dodjela rečenica izvorima prag 0,7. MiniLM kalibrirano je
blizu, uz pola brzine i pola prostora.

Granice: sintetički skup, dvije rečenice, parafraze nisu namjerno
teške, nema pravih seminarskih radova, nema njemačkog ni drugih
jezika osim hrvatskog i engleskog, tablice i formule na malim
primjerima. Pragovi vrijede za ovaj skup, ne za produkciju.
Produkcija i dalje traži vlasničku odluku: worker s modelom,
tablice vektora, ugovor, GDPR i DPIA.
