# Hrvatski jezik, lažne oznake i dohvat izvora

Četvrti krug, 28. 12. 2026. • [Plan #2](https://github.com/ductura/Ductura-plagijat-cisto/issues/2)

U servisu se mijenja način pretraživanja filtriranog vektorskog indeksa. Jezični pokusi i usporedba manifesta ostaju izdvojeni. Pragovi izvještaja i odluka nastavnika ostaju isti.

## Stvarni znanstveni sažeci

Pokrenuti `node bench/radovi-otvoreni.ts` i zatim istu naredbu s `--provjera`. Europe PMC, CC BY, engleski. Živi izvor može se promijeniti. U svakoj seriji indeksirano je 60 sažetaka, a 20 je izdvojeno za kontrolu. Upit ima 18 središnjih riječi ili 12 nakon izbacivanja svake treće. BM25 je vratio očekivani izvor na prvom mjestu za sve poznate upite, ali je ponudio kandidata i za svaku kontrolu.

U prvih pet kandidata usporedili smo prag od osam različitih zajedničkih riječi s pravilom koje traži osam uzastopnih riječi upita istim redoslijedom, uz preskok najviše jedne riječi izvora između susjednih pogodaka.

| Datum prve objave | Riječi | Stari prag, izvor /60 | Stari prag, kontrola /20 | Redoslijed, izvor /60 | Redoslijed, kontrola /20 |
|---|---:|---:|---:|---:|---:|
| 3. 6. 2024. | 18 | 60 | 7 | 60 | 0 |
| 3. 6. 2024. | 12 | 60 | 1 | 60 | 0 |
| 10. 6. 2024. | 18 | 60 | 10 | 60 | 0 |
| 10. 6. 2024. | 12 | 59 | 2 | 60 | 0 |

Druga serija koristi isto pravilo. Oba tipa upita dolaze iz istih 160 sažetaka. Kontrola znači da izvor nedostaje u indeksu. Nema stručne ocjene plagijata, cijelih radova ni prirodnih parafraza u tom pokusu.

## Hrvatske leme

`node bench/hr-leme.ts` i `node bench/hr-leme.ts --test`. [UD Croatian-SET r2.17](https://github.com/UniversalDependencies/UD_Croatian-SET/tree/r2.17), Agić i Ljubešić, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Skripta provjerava otiske i u memoriji iz 131 077 parova gradi rječnik (28 919 oblika) i 3 363 pravila za završetke. Koristi zadane granice riječi, mala slova i NFC. Na razvojnom dijelu točno 17 881/19 031. Na testu su izostavljeni neabecedni parovi i rečenica iz treninga.

| Postupak | Točne leme od 20 657 |
|---|---:|
| Izvorni oblik | 8 802 (42,61 %) |
| Rječnik | 18 215 (88,18 %) |
| Rječnik i završeci | 19 490 (94,35 %) |

Na oblicima koji se razlikuju od leme točno je 10 857/11 855. Višeznačnost bez konteksta ostaje problem. Treba zasebno izmjeriti utjecaj na rang izvora i lažne oznake uz očuvanje izvornog raspona teksta.

## Parafraze i ručni rad

`node bench/parafraze-pilot.ts` bez zastavice, s `--kontrola` i s `--provjera`. Lokalni LaBSE FP32, prag 0,8. Zbog memorije za ovaj smo prolaz dijelili jednu sesiju, po dvije rečenice, jedna dretva, bez optimizacije grafa, CPU arene i predpakiranja. Postavke servisa ostaju iste. Na tri već poznata sintetička skupa mjerimo prvi izvor. Uvedene su dodatne provjere vremena, učestalosti, iznosa, valuta i jedinica.

| Skup | Očekivani izvor, samo prag → pilot | Lažna izravna oznaka, samo prag → pilot | Kontrole za pregled |
|---|---:|---:|---:|
| Razvoj | 6 → 7 od 8 | 8 → 0 od 12 | 8 |
| Kontrola | 2 → 4 od 5 | 3 → 0 od 5 | 4 |
| Provjera | 5 → 6 od 6 | 5 → 0 od 6 | 5 |

Još jedan pozitivan primjer traži pregled udjela. U odnosu na prethodni pilot posljednji skup prelazi s dvije pogrešne oznake na nulu, a s tri pregleda na pet. Simulirano zaokruživanje vektora u INT8 nije promijenilo odluke. Potreban je nov slijepi skup s ljudskim ocjenama i mjerenjem vremena pregleda.

## Baza, ovlasti i Veritas

`node bench/pg-odziv.ts` na pgvector 0.8.0, 1 000 umjetnih vektora od 768 dimenzija u 50 grupa, 25 upita po pet susjeda. Iscrpno 125/125 (medijan 0,879 ms), HNSW ef_search 200 bez nastavka 98/125 (2,049 ms), uz strict_order 125/125 (2,321 ms). Dobitak je u potpunosti rezultata uz višu latenciju. Plan i odziv mogu varirati. Ovo je mali test filtra, odvojen od prethodnog testa milijun dokumenata i testova ovlasti. Postavka vrijedi unutar transakcije na pgvector 0.8+. Testovi baze obuhvaćaju i prestanak pristupa PDF-u nakon povratka na doradu.

[Veritas deec76b](https://github.com/ductura/Veritas/tree/deec76bb5ea2d54a302d0d7ac65c2c2049b6e5a0) • provjerena dosljednost javnog kataloga i zasebnog manifesta iz bridge_metadata.py za 3 208 zapisa. Usporedba ne dokazuje autentičnost, pravo indeksiranja ni status povlačenja rada. Privatni nalazi i puni tekstovi ostaju izvan razmjene.
