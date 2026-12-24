# Poboljšanje hibrida, peti krug: seminarski stil i dugi radovi

Datum: 16.12.2026. Izvan produkcije, bez novih ovisnosti u prototipu.
Mjerenje: bench/poboljsanje5.mjs, skup bench/skup-seminarski.mjs,
rezultati bench/rezultati-poboljsanje5.json.
Svi testovi prototipa: 105 od 105 prolazi (bilo 98).

## Što je bio problem

Četvrti krug mjerio je parove od dvije rečenice simetrično: prosjek
najboljih podudaranja u oba smjera i Dice nad korijenima. Kod dugog
rada u seminarskom stilu to puca na četiri mjesta:

1. Umetanje vlastitog teksta i prepisivanje dijela izvora: simetričan
   postotak ne govori koliki je udio rada prepisan. U mjerenju je stari
   hibrid za rad s 40 posto prepisanog davao 76,4, a za 20 posto 53,2.
2. Izmjena redoslijeda odlomaka lomi spajanje odlomaka koje traži isti
   red u izvoru.
3. AI parafraza u više koraka gubi doslovne nizove: otisci od 8 riječi
   padaju na 57,2 posto, iako je sadržaj isti.
4. Dijalekt i tipfeleri lome korijene i otiske: tipfeleri u 15 posto
   riječi spuštaju otiske na 60,6 posto.
5. Seminarski okvir vara u drugom smjeru: naslovnica, sadržaj i popis
   literature dijele svi radovi istog fakulteta. Usput je nađen pravi
   bug: redak sadržaja "Popis literature .... 10" odrezivao je cijelo
   tijelo rada u ukloniBibliografiju, jer je sadržaj prije tijela.
   Sada se redci s točkicama preskaču i uzima se zadnji pravi naslov.
   Dijeljenje rečenica također je lomilo "2024. godine" i "prof. dr.
   sc." u lažne rečenice; kratice, redni brojevi i inicijali sada se
   štite prije dijeljenja.

## Što je napravljeno

Novi modul src/dugi-rad.ts, asimetrična procjena iz perspektive rada:

1. Čišćenje seminarskog stila: naslovnica, sadržaj, naslovi poglavlja,
   brojevi stranica, potpisi slika i tablica, bibliografija i citati
   izlaze iz usporedbe. Dva rada istog fakulteta više ne dijele okvir.
2. Pokrivenost rečenica bez obzira na redoslijed: svaka rečenica rada
   traži najbolje podudaranje u izvoru, pokrivenost se ponderira
   riječima, segmenti se spajaju po položaju u radu. Premještenost je
   udio obrnutih parova podudaranja: 0 isti red, oko 0,92 u mjerenju
   premještenih odlomaka. Udio izvora pokazuje je li prepisan dio
   dugog izvora.
3. Korijeni po rečenicama bez modela: najbolje fuzzy podudaranje
   korijena svake rečenice rada prema jednoj rečenici izvora, uz
   dijalektnu normalizaciju i tipfelere.
4. Dijalekt: rječnik čakavskih, kajkavskih i ekavskih oblika i
   kanonizacija jata (vrijeme, vreme i vrime daju isti korijen;
   mjesto, mesto i misto također). Standardni, čakavski i
   kajkavsko-ekavski oblik istog teksta daju identične korijene u
   testu.
5. Tipfeleri: Damerau udaljenost korijena, 1 pogreška za korijene od
   5 do 8 slova, 2 za dulje, kratke riječi moraju biti točne (rad
   nije red). Tipfeler u jatu ("vrijmee") hvata svođenje ij i ie u e
   prije spajanja.
6. Sidra: brojevi, godine, postoci, brojevi riječima od deset naviše
   i vlastita imena. Parafraza ih prenosi i nakon više koraka.
   Procjena udjela iz gustoće sidara (zajednička sidra po riječi rada
   prema sidrima po riječi izvora), jer sam udio sidara precjenjuje
   kad vlastiti tekst nema brojeva.
7. Procjena udjela prepisanog: s modelom semantika 55 posto, korijeni
   30, sidra 15; bez modela korijeni 75, sidra 25. Svaki sloj miješa
   binarnu pokrivenost iznad praga (70 posto) i mekanu (30 posto),
   jer sama mekana daje djelomičan kredit vlastitim rečenicama iste
   teme. Zastavica za nastavnika: segment od barem 3 rečenice,
   premješteni odlomci, udio zajedničkih sidara barem 60 posto
   uz barem 3 zajednička, ili procjena barem 15 posto.

## Skup i mjerenje

78 slučajeva: 6 tema, svaki izvor 30 rečenica u seminarskom okviru
(oko 400 do 450 riječi tijela), 66 pozitivnih i 12 negativnih.
Vrste: doslovno, premješteno, umetnuto 40 posto, umetnuto 20 posto u
bloku, parafraza 1 korak, parafraza 3 koraka, čakavski, kajkavski,
ekavski, tipfeleri 8 i 15 posto riječi, kombinirano (70 posto
prepisanog, parafraza 2 koraka, premještanje, tipfeleri 5 posto,
umetnuti vlastiti tekst), drugi rad iste teme i drugi rad druge teme.
Vlastiti tekst kod umetanja je drugi rad iste teme, ne nepovezan
tekst. Podjela po temama: parne teme kalibracija (39), neparne
provjera (39). Transformacije su sintetičke, parafraza je simulacija
sinonimima i zamjenom dijelova rečenice, ne izlaz pravog AI modela.

Provjerna polovica, mpnet:

| metoda | prag | točnost | F1 | FP | FN | MAE udjela |
|---|---|---|---|---|---|---|
| stari hibrid 4. kruga | 40 | 1,000 | 1,000 | 0 | 0 | 0,105 |
| nova procjena, mpnet | 7 | 1,000 | 1,000 | 0 | 0 | 0,022 |
| nova procjena bez modela | 7 | 1,000 | 1,000 | 0 | 0 | 0,022 |
| zastavica, pravilo | | 1,000 | 1,000 | 0 | 0 | |

MiniLM: stari hibrid točnost 0,974 (1 lažno pozitivan, drugi rad iste
teme), MAE 0,084; nova procjena točnost 1,000, MAE 0,022. Razvrstavanje
je na ovom skupu lako i starom hibridu; dobitak petog kruga je
procjena udjela: prosječna pogreška pada s 10,5 na 2,2 postotna boda,
i niži lažni signal na drugom radu iste teme (22,8 stari prema 4,6
nova, mpnet prosjek svih tema).

Prosjeci po vrsti, mpnet, udio prema starom i novom:

| vrsta | udio | stari | nova | bez modela | otisci |
|---|---|---|---|---|---|
| doslovno | 100 | 100 | 100 | 100 | 99,5 |
| premješteno | 100 | 99,4 | 100 | 100 | 93,9 |
| umetnuto 40 posto | 40 | 76,4 | 51,4 | 50,5 | 38,7 |
| umetnuto 20 posto blok | 20 | 53,2 | 26,1 | 25,0 | 19,0 |
| parafraza 1 korak | 100 | 97,6 | 99,6 | 99,4 | 65,3 |
| parafraza 3 koraka | 100 | 96,2 | 98,6 | 96,9 | 57,2 |
| dijalekt čakavski | 100 | 97,7 | 100 | 100 | 99,5 |
| dijalekt kajkavski | 100 | 97,6 | 100 | 100 | 99,3 |
| dijalekt ekavski | 100 | 97,9 | 100 | 100 | 99,7 |
| tipfeleri 8 posto | 100 | 97,5 | 99,7 | 99,7 | 82,5 |
| tipfeleri 15 posto | 100 | 95,2 | 98,2 | 98,9 | 60,6 |
| kombinirano | 70 | 91,3 | 73,8 | 72,4 | 34,0 |
| drugi rad ista tema | 0 | 22,8 | 4,6 | 3,3 | 0 |
| drugi rad druga tema | 0 | 10,1 | 1,5 | 1,9 | 1,3 |

Premještenost: premješteno 0,92, kombinirano 0,90, doslovno 0,
umetnuto oko 0,04. Najdulji segment: 30 rečenica kod punog
prepisivanja, 4,5 kod umetnutih 40 posto, 1,7 kod bloka od 20 posto,
0,5 kod drugog rada iste teme. Segment sam po sebi ne hvata blok od
20 posto jer je vlastiti tekst umetnut među kopirane rečenice;
hvata ga procjena udjela i zastavica.

Brzina: embedding u skupinama mpnet 28,4 ms po rečenici, MiniLM
10,6 ms; 1.032 jedinstvene rečenice. Procjena bez modela na radu od
2.712 riječi i 180 rečenica prema izvoru od 30 rečenica: 83 ms.
S modelom je usko grlo embedding, ne usporedba.

## Preporuka i granice

Za duge radove izvještaj treba pokazati procjenu udjela, najdulji
segment, premještenost i sidra, ne jedan postotak sličnosti. Bez
modela procjena je jednako točna na ovom skupu (MAE 0,022), pa
korijeni i sidra mogu raditi i tamo gdje model nije dostupan; model
pomaže kod parafraze koja mijenja i korijene, što ovaj skup ne
pokriva do kraja.

Granice: sintetički skup, 6 tema, izvori od 30 rečenica, parafraza
simulirana rječnikom, dijalekt pokriven rječnikom i jatom, ne cijelim
gramatikama, tipfeleri slučajni, ne ljudski. Savršeno razvrstavanje
na 39 provjernih slučajeva ne znači savršenstvo na pravim radovima;
pragovi vrijede za ovaj skup. Sljedeći korak je pravi skup: seminarski
radovi s poznatim izvorima, uz suglasnost, i AI parafraza pravim
modelom. Produkcija i dalje traži vlasničku odluku: worker s modelom,
tablice vektora, ugovor, GDPR i DPIA.
