# Poboljšanje semantičkog hibrida, drugi krug

Datum: 16.12.2026. Izvan produkcije, bez novih ovisnosti u prototipu.
Model isti kao u algoritam-bolji-nalaz.md: paraphrase-multilingual-
MiniLM-L12-v2, ONNX kvantiziran, lokalno, hrvatski uključen.
Svi testovi prototipa: 80 od 80 prolazi (bilo 71).

## Što je napravljeno

1. Veći testni skup: bench/skup-100.mjs, 25 tema po 4 para, parafraza,
   prijevod hr-en, suprotna tvrdnja i nepovezano, ukupno 100 parova,
   plus postojećih 10 testnih parova, ukupno 110. Tekstovi su
   sintetički, pisani za mjerenje, nisu pravi studentski radovi.
2. Negacija i suprotne tvrdnje: src/negacija.ts. Polaritet se
   uspoređuje po obostrano najboljim parovima rečenica, ne cijelog
   teksta, jer tekst sadrži oba smjera u različitim rečenicama.
   Negacijske riječi hrvatske i engleske, oko 45 antonimskih parova
   po korijenu, dvostruka negacija ("nije zabranjeno" znači
   dopušteno) okreće antonim, egzistencijalne negacije ("nema jasnih
   pravila") ne okreću pridjev. Hrvatsko "no" znači "ali" i nije
   negacija. Suprotnost kažnjava hibrid do 55 bodova, odlomci ostaju
   vidljivi nastavniku.
3. Hrvatski korijeni prošireni: derivacijske obitelji u rječniku
   sinonima u src/parafraza.ts i dva opća pravila (pridjevi na
   -ački/-ički/-ečki, apstraktne imenice na -ost s kratkim korijenom).
4. Spajanje odlomaka: src/odlomci.ts. Susjedni parovi rečenica
   spajaju se u odlomak, rupa od jedne rečenice ne prekida ga, skok
   unatrag u izvoru počinje novi. Pokrivenost je udio rečenica rada
   u odlomcima.
5. Kalibracija: bench/kalibracija.mjs. Podjela po temama, prag i
   težine biraju se na kalibracijskoj polovici (52 para), ocjenjuju
   na provjernoj (58 parova), da se prag ne bira na istim parovima
   na kojima se mjeri.

## Mjerenje, 110 parova

Prosjeci po vrsti, stari hibrid (60 posto semantika, 40 posto otisci)
prema novom s kaznom za suprotnost:

| vrsta | n | kosinus | otisci | hibrid | hibrid s kaznom | kazna dodijeljena |
|---|---|---|---|---|---|---|
| parafraza | 30 | 0,907 | 55,7 | 80,0 | 76,8 | 2 od 30 |
| prijevod | 25 | 0,898 | 0,9 | 57,5 | 57,5 | 0 od 25 |
| suprotna tvrdnja | 25 | 0,765 | 75,4 | 72,0 | 25,6 | 25 od 25 |
| nepovezano | 30 | 0,221 | 3,1 | 1,3 | 1,3 | 0 od 30 |

Kalibracija i provjera, prag biran na kalibracijskoj polovici:

| metoda | prag | F1 kalibracija | točnost provjera | preciznost | odaziv | F1 provjera | FP | FN |
|---|---|---|---|---|---|---|---|---|
| samo otisci | 17 | 0,500 | 0,569 | 0,567 | 0,586 | 0,576 | 13 | 12 |
| stari hibrid | 8 | 0,800 | 0,793 | 0,707 | 1,000 | 0,829 | 12 | 0 |
| hibrid s kaznom | 37 | 1,000 | 0,948 | 0,906 | 1,000 | 0,951 | 3 | 0 |

Težine semantike od 0,6 do 0,8 i kazna od 35 do 55 na kalibraciji
daju F1 od 0,943 do 1,000, pa izbor nije osjetljiv. Odabrano: težina
semantike 0,6 (kao dosad), kazna do 55, prag 37. Na cijelom skupu
prag 40 daje točnost 0,991, 109 od 110, ali to je prag biran na
istim parovima, pa vrijedi provjerna brojka 0,948.

Preostale 3 pogreške na provjeri sve su suprotne tvrdnje s vrlo
visokom sličnošću (hibrid 84,7 do 92,9), gdje kazna od 46,8 bodova
ne spušta rezultat ispod praga: čitanje i vokabular, san i pamćenje,
knjižnice i ispiti. To je poštena granica: prepisana struktura s
okrenutim zaključkom i dalje izgleda kao parafraza, zato izvještaj
mora pokazati zastavicu suprotne tvrdnje uz odlomke, ne samo postotak.

Korijeni: na 90 jedinstvenih parova oblika iste riječi isti korijen
daje 89 od 90 (prije 40 od 90; jedini promašaj pisanje prema pisac,
jer pisac ide u autor). Drugi probni skup od 30 parova: 19 od 30
prije dopune rječnika, 28 od 30 poslije (promašaji radnik prema
radnički i nastavnik prema nastavnički, jer bi spajanje nastav- u
nastavnik spojilo i nastavu s nastavnikom).

Odlomci: dokument s parafrazama triju tema zaredom među
nepovezanim rečenicama, 10 rečenica svaki, 4 para iznad kosinusa
0,75 spojena u 1 odlomak, rečenice 2 do 7 u oba teksta, prosječna
sličnost 0,909, pokrivenost 0,6, točno udio prepisanog dijela.

Brzina: učitavanje modela oko 3,1 sekunde, mjerenje 110 parova
122 jedinstvena teksta oko 8,5 sekundi s cacheom tekstova.

## Granice i sljedeći koraci

Sintetički skup od dvije rečenice po tekstu lakši je od pravih
radova: parafraze su pisane pošteno, ali ne namjerno teško, a
suprotne tvrdnje okreću zaključak cijelog teksta, dok pravi rad
može okrenuti jednu rečenicu usred prepisanog odlomka. Kazna tada
mora ići po odlomku, ne po cijelom radu, što modul po parovima
rečenica već omogućuje. Prag 37 vrijedi za ovaj skup, ne za
produkciju. Prije produkcije: pravi seminarski radovi, teške
parafraze, prijevodi u oba smjera, odlomci unutar dugih radova,
usporedba s novijim modelom. Produkcija i dalje traži vlasničku
odluku: worker s modelom, tablice vektora, ugovor, GDPR i DPIA.
