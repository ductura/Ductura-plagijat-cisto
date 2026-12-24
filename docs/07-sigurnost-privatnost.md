# Zadatak 7: sigurnost i privatnost

Gotovo 16.12.2026. Modul src/cuvanje.ts, MemoryIndex.remove, testovi test/cuvanje.test.ts.

## Rok čuvanja i brisanje
- Svaki zapis ima ustanovu, datum predaje i rok čuvanja u danima iz ugovora s fakultetom.
- obrisiIstekle briše istekle otiske iz indeksa i vraća revizijski zapis: rad, ustanova, radnja, broj uklonjenih otisaka, vrijeme.
- obrisiNaZahtjev briše na zahtjev fakulteta prije isteka roka, također s revizijom.
- U produkciji isto radi noćni worker nad Postgres tablicama, brisanje se bilježi u revizijski zapis koji se ne briše s radom.

## Row level security, nacrt
Nacrt pravila je u docs/rls-nacrt.sql. Nije migracija i ne pokreće se bez vlasničke odluke.
Načelo: svaki upit nad otiscima, izvještajima i podudaranjima vezan je uz ustanovu iz sesije, rad jednog fakulteta nikad se ne uspoređuje s radom drugog bez ugovora o zajedničkom indeksu. Pravilo stoji u bazi, ne samo u aplikaciji.

## GDPR bilješke za DPIA
- Otisci su hash vrijednosti bez teksta, ali su osobni podatak jer se vežu uz autora i rad. Tako se tretiraju u ugovoru, DPIA i roku čuvanja.
- Pravna osnova: ugovor s fakultetom i njegova pravila o akademskoj čestitosti, student unaprijed zna da se rad provjerava i vidi isti izvještaj kao nastavnik.
- Svrha je ograničena: provjera sličnosti unutar ustanove i javni izvori. Bez treniranja AI-ja na studentskim radovima, bez prodaje podataka, bez profiliranja.
- Izvještaj ne daje ocjenu krivnje ni AI ocjenu, nastavnik odlučuje, student se može očitovati. To drži sustav izvan automatskog ocjenjivanja.
- Podaci u EU, pristup po ulogama, dvostruka verifikacija za administratore prema već odobrenom zahtjevu.
- Prava studenta: uvid u izvještaj, očitovanje, brisanje po isteku roka ili zahtjevu fakulteta kao voditelja obrade.
- Prije pilot indeksiranja ijednog studentskog rada: ugovor, DPIA i vlasnička odluka o tablicama.
