# Deveti krug provjere plagijata, 16.12.2026.

Mjerenje sedmog kruga ponovljeno je i završilo, izlaz u bench/rezultati-poboljsanje7.json. Trajalo je oko 4 minute. Deveti krug mjeren je u dijelovima s izlazom, bench/poboljsanje9.mjs, rezultati bench/rezultati-poboljsanje9.json. Testovi 137 od 137.

## Potvrđeni brojevi sedmog kruga
- AI parafraza, 80 rečenica, 8 tema, 4 stila povratnog prijevoda: kosinus prosjek 0,861, medijan 0,940. Na pragu 0,75 otkriveno 71/80, preciznost 0,973, odaziv 0,888.
- Slaba tema: ugovori i potrošači, prosjek 0,529, otkriveno 4/10. Pravni jezik s brojevima i rokovima parafraza najviše razbija.
- Lažno pozitivni: drugi rad iste teme, 88 rečenica, na pragu 0,75 samo 2/88 rečenica, dokumenti 0/8 zastavica, procjene 0,8 do 10,5 posto.
- Više izvora: dominantan izvor točan bez greške udjela. Slučaj s pravnom temom loš, greška udjela 0,535 jer parafraza pravnih rečenica pada ispod praga.
- Brzina embeddinga, 400 rečenica, 5.539 riječi: mpnet 38,6 s, 96 ms po rečenici; MiniLM 25,9 s, 65 ms po rečenici. Rad od 8.000 riječi na ovom stroju oko minute samo embedding.
- Primjer izvješća za nastavnika: docs/primjer-izvjestaja-nastavnik.html.

## Deveti krug
- Svi parovi dokumenata, drugi rad prema svim izvorima, 64 para: zastavica 0/64, najveći postotak 10,5, prosjek 1,6 posto. Ista tema 0/8 zastavica.
- Licencirani ulomak hrvatske Wikipedije, CC BY-SA 4.0, 5 rečenica: prema sebi 92,4 posto, prema 8 tema najviše 9,4 posto, zastavica 0/8.

## Granice
Skup je malen i dijelom sintetički, parafraza je povratni prijevod, ne ChatGPT. Pravna tema je slaba točka i sljedeći cilj. Produkcija traži ugovor, GDPR, DPIA i vlasničku odluku o tablicama, migraciji i workeru.
