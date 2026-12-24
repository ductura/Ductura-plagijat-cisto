# Dnevnik rada: provjera plagijata

Plan odobren 16.12.2026.
Sve izvan produkcije, bez novih tablica, migracija i deploya.
Cijeli test set: node --test test/*.test.ts, 54 od 54 prolazi, 16.12.2026.

1. Javni izvori, src/javni.ts, docs/01-javni-izvori.md. OAI-PMH parser za Dabar i repozitorije, Crossref klijent s ubrizgavanim fetchom, ograničena pretraga točnih fraza do 20 upita po radu, isključiva po fakultetu.
2. Stop fraze i bibliografija, src/stop.ts, docs/02-stop-fraze.md. Popis od 31 fraze, bibliografija se odreže i pri provjeri i pri indeksiranju, lažna sličnost od naslova iz popisa literature pala s 38,1 na 0 posto na testnom paru.
3. Parafraza, src/parafraza.ts, docs/03-parafraza.md. Korijeni riječi, sinonimi, otisci od 5 korijena. Mjerenje na 10 parova: točnost 10 od 10 na pragu 25, prosjek parafraza 72,1, nepovezanih 1,3, teža parafraza 33,2.
4. Prevedeni plagijat, src/prijevod.ts, docs/04-prevedeni-plagijat.md. Rječnik od 759 parova, otisci od 5 riječi nad prijevodom. Prevedeni prepisani odlomak 43,2 posto, nepovezan tekst 0 posto. Granice: sintaksa i idiomi se ne hvataju, strojno prevođenje je vlasnička odluka.
5. Izvještaj, src/izvjestaj.ts, docs/05-izvjestaj.md, primjer docs/primjer-izvjestaja.html. HTML za nastavnika i studenta, označeni odlomci, značenje ne nosi samo boja, mobilni prikaz, escape teksta.
6. Performanse, bench/performanse.ts, docs/06-performanse.md. Indeks od 1.000.007 otisaka: provjera 7,3 ms čist rad, 7,7 ms s prepisanim odlomkom. Memorija u procesu 369 MB, produkcija ide u Postgres.
7. Sigurnost i privatnost, src/cuvanje.ts, docs/07-sigurnost-privatnost.md, docs/rls-nacrt.sql. Rok čuvanja, brisanje s revizijom, RLS nacrt po ustanovi, GDPR bilješke za DPIA.
8. Dokumentacija: ovaj dnevnik, bilješka po zadatku u docs/, README ažuriran.

Sljedeći korak traži vlasničku odluku: nove tablice, migracija i worker, uz ugovor s fakultetom, GDPR i DPIA prije indeksiranja studentskih radova.
