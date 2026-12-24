# Struktura rada i redoslijed tvrdnji

Prototip izvan produkcije. Modul je `src/struktura-rada.ts`, testovi su `test/struktura-rada.test.ts`, mjerenje je `bench/mjerenje-struktura-rada.mjs`, rezultati su `bench/rezultati-struktura-rada.json`.

## Sto provjerava

Rad se pretvara u kostur: naslovi i redoslijed odjeljaka, omjeri duljina odjeljaka, mjesta citata, slika i tablica te slijed tvrdnji po odlomcima. Dva kostura usporedjuju se kao nizovi, pa prepisivanje uz preformuliranje i prijevod ostaje vidljivo i kad nijedna recenica nije ista.

Cetiri signala:

- Naslovi: nestandardni naslovi poravnani istim redoslijedom, znacke naslova s laganim korijenima i malim hrvatsko engleskim rjecnikom akademskih pojmova. Standardni naslovi (uvod, metoda, rezultati, zakljucak i slicni) i naslovi zadanog predloska kolegija ne boduju se.
- Omjeri: profil udjela odjeljaka u tijelu rada. Jak je tek gotovo istovjetan i neravnomjeran profil, jer isti zadatak postenim radovima daje slicne omjere.
- Citati i prilozi: isti citati autor godina istim redoslijedom prvog pojavljivanja, ponderirani rijetkoscu u kohorti, te slike i tablice na slicnim relativnim mjestima. Brojcani citati ne usporedjuju se medju radovima jer [3] u dva rada nije isti izvor.
- Tvrdnje: slijed vrsta tvrdnji po odlomku (dokaz, primjer, protuargument, ogranicenje i slicno, hrvatske i engleske diskursne oznake) uz sidra odlomka, brojeve i vlastita imena. Citati namjerno nisu sidra tvrdnji, da signal tvrdnji i signal citata ostanu neovisni.

Visoka razina trazi najmanje dva neovisna jaka signala, od toga najmanje jedan sidreni (tvrdnje ili citati i prilozi). Naslovi i omjeri sami mogu doci od istog zadanog predloska, pa daju najvise srednju razinu. To je pokazalo i mjerenje na pravim dokumentima iz iste serije.

Uz kohortu istog kolegija elementi koji se pojavljuju u mnogim radovima gube tezinu, a citati cesti u kohorti, vjerojatno obvezna literatura, izlaze iz racuna. Iskljucenje je vidljivo u izvjestaju.

Kostur ne sadrzi tekst rada: samo naslove, vrste, omjere, polozaje i hashirane znacke, citate i sidra. Otisak strukture uklanja i naslove, za indeks samo s metapodacima. Nema ocjene krivnje i nema AI postotka, student vidi isti izvjestaj kao nastavnik.

## Mjerenje 2026-12-16

Ogledni radovi sastavljeni su za mjerenje, nisu pravi studentski radovi. Pravi tekstovi su lokalni dokumenti mape funkcije i, uz zastavicu --javni, clanci hrvatske Wikipedije (CC BY-SA, robots i pauza od najmanje 3 s, tekst nije spremljen).

- Posteni radovi istog kolegija, 24 rada, 552 para prema kohorti: visoka 0, srednja 6, niska 546, najveca ukupna ocjena 0,288.
- Prepisan kostur uz preformuliranje, 12 parova: visoka 12 od 12.
- Prepisan kostur u prijevodu na engleski, 12 parova: visoka 12 od 12. Signal naslova jak je u 5 od 12, ostalo nose omjeri, citati i tvrdnje.
- Djelomicno prepisan kostur, po 12 parova: samo naslovi visoka 0 i srednja 11, samo citati i prilozi visoka 0 i srednja 12, samo tvrdnje visoka 0 i srednja 12.
- Pravi lokalni dokumenti, 24 dokumenta, 276 parova razlicitih dokumenata: visoka 0, srednja 7. Srednje razine dolaze iz dokumenata iste serije s istim naslovima i omjerima, sto je razlog pravila da naslovi i omjeri sami nisu visoka razina.
- Kostur dokumenta plagijat-drugi-nacini.md s rijecima zamijenjenima punilom uz sacuvane naslove, brojeve, imena i odlomke: visoka, jaki signali naslovi i tvrdnje.
- Javni clanci hrvatske Wikipedije, 8 clanaka, 28 parova razlicitih clanaka: svi niska, najveca ocjena 0,041. Kostur clanka Umjetna inteligencija s punilom: visoka, ocjena 0,84, jaki signali naslovi, omjeri i tvrdnje.
- Testovi modula: 19. Svi testovi prototipa: vidi README.

## Postene granice

- Ogledne radove sastavio je isti autor kao i modul, pa je 12 od 12 gornja procjena, ne obecanje za prave radove. Prepisan kostur u mjerenju zadrzava citate, sidra i omjere; student koji promijeni redoslijed, primjere, brojeve i citate brise vecinu signala.
- Slican kostur nije dokaz prepisivanja. Disciplina i mentor mogu zadati istu strukturu svima, zato standardni naslovi i predlozak izlaze iz racuna, a visoka razina trazi sidreni signal.
- Bez kohorte istog kolegija obvezna literatura moze izgledati kao zajednicki izbor izvora. U pilotu kohorta mora biti istog kolegija, ne cijele ustanove.
- Oznake tvrdnji su pravila nad diskursnim oznakama, ne razumijevanje argumenta. Prijevod se hvata preko sidara i malog rjecnika naslova, ne preko znacenja recenica.
- Naslovi se prepoznaju iz markdowna, numeriranja, poznatih standardnih naslova i naslova velikim slovima. U Ducturi naslovi dolaze strukturirano iz editora, pa je to u proizvodu pouzdanije nego u slobodnom tekstu.
- Pragovi se kalibriraju na pravim radovima istog kolegija u tihom pilotu, ne na oglednom skupu.
- Produkcija i dalje trazi vlasnicku odluku, ugovor s fakultetom, GDPR i DPIA. Nista od ovoga nije u produkciji.
