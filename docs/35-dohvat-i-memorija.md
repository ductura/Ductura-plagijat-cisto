# Hrvatska pretraga i potrošnja memorije

Peti krug [plana #2](https://github.com/ductura/Ductura-plagijat-cisto/issues/2), 28. 12. 2026. Svi jezični kriteriji i sažeti indeks ostaju u pokusnim modulima. Izvještaj i pravila pristupa ostaju isti.

## Hrvatski oblici i izvori

Pokrenuti `node bench/hr-dohvat.ts`. Izvor je [UD Croatian-SET r2.17](https://github.com/UniversalDependencies/UD_Croatian-SET/tree/r2.17), Agić i Ljubešić, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Nakon izdvajanja duplikata indeksirali smo 1 035 rečenica iz testa. U 1 018 upita zamijenili smo najmanje tri od osam središnjih riječi drugim oblicima iste označene leme iz treninga. Ukupno 5 689 zamjena. Razvojni dio dao je 882 kontrole izvan indeksa. Umjetne zamjene mogu biti negramatične. Ovo mjeri pronalazak rečenice, bez ocjene plagijata ili prirodnih parafraza.

| Metoda | Prvi pogodak za izvorni upit | Prvi za izmijenjeni | Među pet za izmijenjeni |
|---|---:|---:|---:|
| Oblici | 1 013 | 484 | 641 |
| Korijeni | 1 011 | 997 | 1 017 |
| Leme | 1 012 | 1 012 | 1 018 |

Dodatno smo promatrali oznake za izmijenjene upite s lemama. Prvi kriterij ispituje samo prvog kandidata, a sljedeća dva uzimaju prvog koji zadovoljava pravilo među pet. Susjedstvo vrijedi nakon uklanjanja neslovnih parova. Kontrole mogu dijeliti sadržaj s izvorom.

| Kriterij | Točan izvor | Drugi izvor | Označene kontrole |
|---|---:|---:|---:|
| Šest različitih lema | 998 | 5 | 6 |
| Šest uzastopnih lema | 825 | 4 | 0 |
| Šest od osam istim redoslijedom uz preskoke (LCS) | 1 007 | 6 | 1 |

Kod LCS-a pravi je izvor ostao među pet u 1 013 upita, no uz njega se među preostalim rezultatima pojavilo ukupno 40 pogrešnih izvora uključujući pogrešne prve. Kod uzastopnih lema bilo je 829 točnih izvora među pet i osam pogrešnih. Zato sve kandidate ne treba prikazati kao potvrđene oznake. Potreban je nov neovisan uzorak.

## Položaji u indeksu

`node bench/opterecenje-lema.ts 1000000 --mjesoviti` na Node 24.24.0, milijun sintetičkih dokumenata po jedan odlomak, 50 milijuna pojava, bez baze i modela. Usporedba s eade0e7 u istom oblaku. Za uobičajene položaje zapis ima 8 umjesto 12 bajtova. Početak zauzima 24 bita, duljina osam. Ako je raspon veći, samo taj blok prelazi na tri 32-bitna broja, a iznad raspona 32 bita na tri 64-bitna broja. U 542 lokalne usporedbe s prijašnjim indeksom rezultati i položaji bili su isti.

Obje verzije pogodile su svih 101 provjerenih parova i položaje. Vršni RSS procesa pao je s 994 828 na 810 176 KiB (18,6 %). Gradnja je trajala 47,48 i 40,46 s. Usporedba uzastopnih prolaza na dijeljenom računalu uz promjenjivo opterećenje, deset zagrijavanja i sto ponavljanja za svaki upit.

| Upit | Prije p50 / p95 / p99 u ms | Poslije p50 / p95 / p99 u ms |
|---|---|---|
| Tri rijetke leme | 1,13 / 1,52 / 1,76 | 1,28 / 3,04 / 12,80 |
| Česta i tri rijetke | 1,49 / 2,18 / 4,52 | 1,45 / 2,34 / 2,58 |

Potrošnja memorije je manja. Odziv varira i p99 za rijetke upite se pogoršao. Prije uvođenja u servis valja ponoviti više serija na izdvojenom računalu.

## Pregled tvrdnji i ovlasti

Ponovljene su sve tri serije iz [prethodnog pokusa](34-hrvatski-i-provjere.md) s istim lokalnim modelom, malim skupinama i jednom sesijom. Naredbe za pojedinačne skupove su `node bench/parafraze-pilot.ts` bez zastavice, s `--kontrola` i s `--provjera`. Na poznatim skupovima ostaje 17/19 očekivanih izvora i 0/24 izravne pogrešne oznake. Za pregled ostaje 17 kontrola i jedna dodatna usporedba udjela. U osam od tih 18 usporedbi izdvojena je konkretna razlika u obje rečenice. Preostalih deset traži pregled cijelog para. Nismo mjerili vrijeme nastavnika. Simulirani INT8 nije promijenio odluke.

Veritasove revizije ab853641 i deec76bb dijele istu javnu snimku. Ponovno generirani manifest daje 3 208 nepromijenjenih zapisa. Promjene naslova, DOI-ja, datuma i sastava kataloga testirane su sintetički. Izlaz sadrži samo zbrojeve. Izostanak zapisa ostaje za provjeru, bez zaključka o povlačenju ili dopuštenju indeksiranja teksta.

Test servisa s PostgreSQL-om vraća rad na doradu dok posao čeka u redu. Nakon povrata nastavnik nema pristup izvještaju ni prije ni poslije obrade. Student zadržava pristup. Cijeli tijek kroz sučelje još treba potvrditi.
