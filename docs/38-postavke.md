# 38 Postavke izvještaja

Odluka vlasnika 27. 12. 2026.: provjera ima postavke kao Turnitin, ali preglednije. Kod je u `prikaz/postavke.js`, a testovi u `test/postavke.test.ts`.

| Postavka | Zadano | Napomena |
|---|---|---|
| Popis literature, bilješke s izvorima, web-adrese, propisi, ustaljene formulacije, predložak | ne ulazi | svaka se uključuje zasebno, a prikazuju se samo one koje rad ima |
| Bez navoda, navod bez navodnika, vlastiti raniji rad | ulazi | |
| Citat s navodom | ne ulazi | uvijek ostaje označen u tekstu |
| Najkraće podudaranje | 8 riječi | 8, 10, 15, 20 ili 30 |
| Izvori s malim udjelom | svi | izostavlja ispod 0,5, 1, 2 ili 5 % |
| Vrsta izvora | sve | znanstveni i završni radovi, internetske stranice; vrsta se određuje po adresi |

Pravila:

1. Uz svaku kvačicu piše koliki bi postotak bio bez nje ili s njom.
2. Zadani postotak i popis promjena stoje uz novi postotak, na zaslonu i u ispisu.
3. Promjena se računa u pregledniku iz gotove usporedbe. Ništa se ne sprema i ne traži se nova provjera.
4. Uključeni dio ulazi i u brojnik i u nazivnik.
5. Prvi, nepotpuni rezultat nema postavki.

Nije napravljeno: spremanje postavki uz zadatak ili ustanovu, zaključavanje, isključivanje jednog odlomka s razlogom, prijenos u glavnu Ducturu.
