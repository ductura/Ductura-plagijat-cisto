# Zadatak 4: prevedeni plagijat

Gotovo 16.12.2026. Modul src/prijevod.ts, testovi test/prijevod.test.ts. Izvan produkcije, bez deploya i migracija.

## Što radi

- Mali hrvatsko-engleski rječnik akademskih i čestih riječi, 759 parova s čestim padežnim i glagolskim oblicima. Svaki prijevod je jedan engleski token.
- Prijevod riječ po riječ hrvatskog teksta u engleske tokene, `translateWordsHrEn`. Nepoznate riječi ostaju kakve jesu, prijevod radi i bez dijakritika. Položaj tokena odgovara položaju hrvatske riječi.
- Otisci nad prevedenim tekstom, `translatedFingerprints`, winnowing kao u plagijat.ts. N-gram je 5 riječi umjesto 8 jer prijevod unosi šum, pa bi 8 riječi zaredom rijetko preživjelo. Cijena je više slučajnih podudaranja.
- Usporedba hrvatskog rada s engleskim izvorom, `compareHrWithEnSource`. Vraća postotak sličnosti, spojena podudaranja s položajima u hrvatskom radu, prevedene tokene i pokrivenost rječnika. Niska pokrivenost znači slab signal.
- Na testnom primjeru prevedeni prepisani odlomak u duljem radu daje 43,2 posto, 19 od 44 riječi, najdulje podudaranje 11 riječi. Nepovezan engleski tekst daje 0 posto.

## Granice pristupa

- Rječnik ne hvata sintaksu ni idiome. Red riječi ostaje hrvatski, a engleski članovi the, a i an, glagolska vremena, padeži i povratno se lome podudaranja. Primjer: rezultati istraživanja postaje results research, a engleski izvor ima research results.
- Višeznačna riječ ima samo jedan prijevod u rječniku. Dio stvarno prepisanih odlomaka zato promaši, a uobičajene akademske fraze mogu dati slučajno podudaranje.
- Pravi prijevod traži strojno prevođenje. To otvara pravna pitanja, gdje tekst rada putuje, tko ga obrađuje, pravna osnova i rok čuvanja, GDPR i ugovor s fakultetom, i troškovna pitanja, cijena po radu, obujam i ovisnost o vanjskom pružatelju. Ovdje toga nema i odluka o tome je vlasnička.
- Ovo je samo početni signal za nastavnika, ne dokaz i ne ocjena. Sličnost nije plagijat. Nastavnik odlučuje, student vidi izvještaj i može se očitovati.
