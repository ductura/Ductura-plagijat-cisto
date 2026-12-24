# Slike, tablice i podaci

Datum: 2026-12-17
Status: prototip izvan produkcije, prema dokumentu plagijat-drugi-nacini.md, odjeljci Slike i tablice i Podaci i rezultati

Modul je `src/slike-tablice-podaci.ts`, spojen u paket kao deseti sloj. Mjerenje je `bench/mjerenje-slike-tablice-podaci.mjs`, rezultati su `bench/rezultati-slike-tablice-podaci.json`.

## Kako radi

Pet signala:

- Otisak slike: aHash i dHash na šest varijanti izreza (cijela, sredina, izrez 5 i 12 posto, bez vrha, bez dna), pa ista slika nakon promjene veličine, kontrasta, boje, blagog izrezivanja i uklanjanja naslova ostaje bliska. Inverzna slika prepoznaje se preko komplementa aHasha. Uz otisak ide profil tame po stupcima i retcima s korelacijom uz pomak i promjenu mjerila: grafikon istog predloška s drugim podacima blizak je po otisku jer okvir nosi otisak, ali mu profil i udaljenost padaju. Jak otisak traži najviše 6 različitih bitova od 128 i profil najmanje 88 posto. Ravna slika ne boduje se.
- Oznake slike: OCR tekst i natpis, rijetke riječi i brojevi. Neovisno o pikselima, pa grafikon precrtan drugom bojom i drugim tipom zadržava signal. Same riječi teme i gradova dijele pošteni radovi istog kolegija, pa riječi nose jak signal tek uz gotovo iste oznake, a brojevi u oznakama nose ga ranije.
- Vrijednosti tablice: po stupcima, neovisno o redoslijedu redaka i stupaca i o imenima zaglavlja. Podudaranje trpi zaokruživanje i promjenu jedinice po stupcu (udio u postotak, vrijednost u tisućama) ako isti omjer nosi najmanje četiri ćelije. Male i uobičajene vrijednosti, godine i 100 nose malu težinu, prepoznatljive decimale veliku. Vrijednost se ne uparuje preko stupaca.
- Struktura tablice: oblik, zaglavlja s malim hrvatsko engleskim rječnikom i redoslijed ključeva redaka. Struktura ne broji se u dva signala za visoku razinu jer isti zadatak poštenim radovima daje isti oblik.
- Podaci u tekstu: brojevi izvan redaka tablice, ista usporedba vrijednosti. Brojevi ostaju isti nakon prijevoda i preformuliranja. Godine, brojevi slika, tablica i stranica ne nose težinu.

Svaki prilog može nositi deklaraciju izvora: vlastita, citirana, generirana iz podataka studenta ili nepoznato. Isti citirani izvor u oba rada isključuje par iz bodovanja, dopuštene slike isključuju se po otisku, a uz kohortu istog kolegija česte vrijednosti, oznake i slike gube težinu. Isključenje je vidljivo u izvještaju. Prilog bez deklaracije izvora nalaz je za provjeru, ne bodovi.

Visoka razina traži najmanje dva neovisna jaka signala, od toga najmanje jedan sadržajni (oznake, vrijednosti tablice ili podaci), ili jedan iznimno jak sadržajni signal: najmanje 10 prepoznatljivih vrijednosti tablice uz ocjenu najmanje 60 posto, odnosno najmanje 6 u nizu podataka uz ocjenu najmanje 70 posto. Sam otisak slike nikad ne daje visoku razinu. Nema ocjene krivnje i nema AI postotka, student vidi isti izvještaj kao nastavnik.

## Mjerenje

Ogledni skup sastavio je isti autor kao modul, pa je hvatanje gornja procjena. Slike su generirani grafikoni i oblici, ne prave fotografije.

- Pošteni ogledni radovi istog kolegija: 24 rada, 276 parova prema kohorti, visoka 0, srednja 12, niska 264, najveća ukupna ocjena 0,319. Srednje razine uglavnom su grafikoni istog predloška.
- Prepisana tablica, premješteni reci, nova zaglavlja, zaokružene vrijednosti: visoka 11 od 12, srednja 1.
- Prepisana tablica s promjenom jedinice po stupcu i engleskim zaglavljima: visoka 11 od 12, srednja 1.
- Prepisana slika, uklonjen naslov, smanjena, šum: visoka 11 od 12, srednja 1.
- Grafikon precrtan u drugi tip uz iste oznake i podatke u tekstu: visoka 12 od 12.
- Podaci u tekstu preformulirani i prevedeni: visoka 12 od 12.
- Slika i tablica zajedno: visoka 12 od 12.
- Samo slika bez oznaka: visoka 0, srednja 12. Samo struktura tablice: visoka 0, srednja 12. Isti citirani javni izvor: niska 12 od 12. Dopuštena slika: niska 12 od 12. Različit grafikon istog predloška: visoka 0, srednja 5, niska 7.
- Slike oblika, jak otisak od 12: veličina 0,5 daje 12, kontrast i svjetlina 11, izrez 8 posto 12, šum 12, inverzna 12, sve zajedno 12. Različite slike oblika: 66 parova, jak otisak 0, srednja 0.
- Prave tablice iz lokalnih dokumenata mape funkcije: 18 dokumenata, 153 para različitih dokumenata, visoka 0, srednja 5, niska 148. Preobrazba najbrojčanije prave tablice (algoritam-poboljsanje-5.md, 14 redaka, reci obrnuti, zaglavlja nova): visoka, jak signal vrijednosti tablice, ocjena 0,78.
- Brzina: oko 0,8 ms po usporedbi prema kohorti, uz predmemoriju normalizacije i učestalosti kohorte.

Prvo mjerenje dalo je 59 visokih razina među poštenim radovima. Uzroci su bili oznake teme i gradova, struktura tablice kao drugi signal i otisak grafikona istog predloška. Popravci: riječi oznaka nose jak signal tek uz gotovo iste oznake, struktura ne broji se za visoku razinu, jak otisak traži gotovo isti otisak i profil tame, vrijednosti se uparuju po stupcima, a zapis 0.123 više se ne čita kao tisućica.

## Granice

- Ista slika nije dokaz prepisivanja. Standardne sheme, logotipi i karte ponavljaju se legitimno, a citirana slika nije plagijat. Zato sam otisak nikad nije visoka razina.
- Grafikon precrtan iz tuđih podataka hvata se preko oznaka i vrijednosti, ne preko piksela. Bez OCR oznaka i bez tablice podataka signal slabi.
- Javni podaci isti su za sve. Bez deklaracije izvora i bez kohorte citirana javna tablica može izgledati kao preuzeta.
- Tekstualna tablica bez brojeva nosi signal teksta, ne ovog modula. To je pokazala najveća prava tablica u prvom mjerenju, pa se za preobrazbu bira najbrojčanija.
- Student koji promijeni podatke, doda šum ili precrta sliku iznova briše većinu signala priloga. Ostaju trag nastanka i obrana.
- Ogledne slike su generirani grafikoni i oblici, ne fotografije, skenovi ni slike iz pravih studentskih radova. Pragove treba kalibrirati na pravim radovima istog kolegija u tihom pilotu.
- Produkcija i dalje traži vlasničku odluku, ugovor s fakultetom, GDPR i DPIA. Ništa od ovoga nije u produkciji, nema novih tablica ni migracija.
