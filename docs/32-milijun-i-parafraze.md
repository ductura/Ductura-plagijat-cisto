# Drugi pokus • milijun dokumenata i parafraze

[Plan #2](https://github.com/ductura/Ductura-plagijat-cisto/issues/2) · [Veritas #1](https://github.com/ductura/Veritas/issues/1)

## Pozicijski indeks

Node 24.24.0 u oblaku, Intel Xeon Platinum 8573C. Jedan sintetički odlomak od 50 već pripremljenih lema po dokumentu. Izvode se dva fiksna upita za prvih 20 rezultata. Bilježimo prvo pozivanje svakog upita pa nakon 10 zagrijavanja mjerimo 100 ponavljanja. Vršni RSS je memorija procesa za cijeli pokus. U zajedničkom okruženju druga opterećenja utječu na vrijeme. Nema PDF-a, neuronskog modela, baze, mreže ni paralelnih korisnika u samom mjerenju.

| Dokumenata | Upit | Izgradnja (s) | RSS (MiB) | Prvi (ms) | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---|---:|---:|---:|---:|---:|---:|
| 100.000 prije (2031e3f) | tri rijetke | 13,44 | 1855,2 | — | 0,4001 | 1,3199 | 2,3271 |
| 100.000 prije (2031e3f) | tri rijetke i česta | 13,44 | 1855,2 | — | 92,6191 | 174,7528 | 316,5866 |
| 100.000 sada | tri rijetke | 5,37 | 246,1 | 3,726 | 0,166 | 0,4283 | 0,6025 |
| 100.000 sada | tri rijetke i česta | 5,37 | 246,1 | 1,514 | 0,1562 | 0,4535 | 0,5451 |
| 1.000.000 uz 100 % | tri rijetke | 51,37 | 983,1 | 116,327 | 2,3089 | 4,2469 | 5,3092 |
| 1.000.000 uz 100 % | tri rijetke i česta | 51,37 | 983,1 | 5,081 | 2,8365 | 5,4357 | 12,3093 |
| 1.000.000 uz 80 % | tri rijetke | 57,5 | 970,8 | 20,589 | 2,3088 | 3,207 | 4,7581 |
| 1.000.000 uz 80 % | tri rijetke i česta | 57,5 | 970,8 | 23,458 | 2,6899 | 6,2681 | 72,3511 |

Na 100.000 ponavljamo stari generator za usporedbu s prvim pilotom. Za milijun zadnje dvije leme čine jedinstven par. U jednom pokusu česta lema je u svim dokumentima, u drugom u četiri od pet. U oba je za 101 upit provjeren prvi dokument i točan položaj svake nađene leme. To ne procjenjuje kvalitetu na milijun stvarnih radova.

Položaji su u blokovima, a među rezultatima se održava samo K najboljih. Za česte pojmove s najviše jednom pojavom po odlomku provjerava se može li odlomak sa samo takvim pojmovima ući među K najboljih. Ako ne može, njihov doprinos dodaje se izravno ostalim kandidatima. Za djelomičnu pokrivenost prvo pozivanje izrađuje bitnu masku. U ostalim slučajevima čitaju se svi relevantni popisi. Provjera prema potpunom rangiranju obuhvaća različite duljine, ponavljanja, granice blokova i dodavanje dokumenata.

## Prepoznavanje slične tvrdnje

Lokalni LaBSE 836121a0533e, iscrpna usporedba, prvi izvor. Usporedba s pragom 0,8. Pokus dopušta dodatnog kandidata iznad ili na 0,65 uz razliku od najmanje 0,20 do drugog izvora i leksičku potporu. Razlika je odabrana na razvojnom skupu. Oznaka za pregled ostaje vidljiva u rezultatima pokusa i ne računa se kao izravan kandidat.

| Skup | Točan izvor prije → sada | Pogrešni kandidati među negativnima prije → sada | Ručni pregled proturječja |
|---|---|---|---|
| Razvojni, 10 izvora | 6/8 → 7/8 | 8/12 → 0/12 | 8 |
| Zasebni, 5 izvora | 2/5 → 4/5 | 3/5 → 3/5 | 1 |

Na zasebnom skupu i dalje su problem različit uzrok, broj napisan riječima i ista tema. Jedan prijevod s negacijom treba pregled. Za pokusni primjer vlaka dodana je zasebna provjera jednakih udjela poput petine i dvadeset posto. Označen je za dodatni pregled, izvan broja izravnih kandidata. Ta je provjera razvijena nakon pregleda rezultata. Simulacija INT8 nije promijenila odluke na ovim uzorcima. Nije mjerena brzina vektorske baze. Ovo nije zaključana evaluacija ni osnova za automatsku odluku o plagijatu.

## Ponoviti

Nakon instalacije ovisnosti i lokalnog modela prema docs/30 pokrenuti sljedeće naredbe.

```sh
node --max-old-space-size=3400 bench/opterecenje-lema.ts 100000
node --max-old-space-size=3400 bench/opterecenje-lema.ts 1000000 --razliciti
node --max-old-space-size=3400 bench/opterecenje-lema.ts 1000000 --mjesoviti
node bench/parafraze-pilot.ts
node bench/parafraze-pilot.ts --kontrola
npm test
npm run test:baza
```

## Ostale granice

- CoNLL-U adapter poravnava zasebno analiziran odlomak s izvornikom, čuva vrstu riječi i zamjensku lemu. Odbija nepodržane složene tokene. Testiran je na ručno pripremljenom izvozu. Pokretanje CLASSLA-e i trajna pohrana još nisu spojeni.
- Usporedba javnih snimki Veritasa označava nestali URL za pregled. Ne briše zapise i ne utvrđuje povlačenje ili podrijetlo rada.
- Test predaje koristi novi ID verzije nakon dorade i provjerava pristup objema ulogama. Stvarni klijenti i produkcijski server ostaju izvan ovog pokusa.
