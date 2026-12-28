# Hrvatski radovi, značenje i istodobni upiti

Sedmi krug [plana #2](https://github.com/ductura/Ductura-plagijat-cisto/issues/2), 28. 12. 2026. U servisu ostaju postojeći pragovi. Mjerenje pronalazi izvore kratkih upita izvedenih iz stvarnih radova. Ne procjenjuje plagijat ni namjeru autora.

## Izvori i ponavljanje

Za objedinjeni pokus korišteno je 105 različitih hrvatskih radova na ukupno 2 487 stranica. Tekstovi, PDF-ovi i pojedinačni nalazi nisu uključeni u repozitorij.

- [HAZU, Znanstveni sabor Slavonije i Baranje, 2025.](https://zssib.hr/index.php/hr/zbornik-radova/zbornik-i-knjiga-sazetaka), [uvjeti CC BY 4.0](https://zssib.hr/index.php/hr/zbornik-radova/o-zborniku-radova). Iz jedinstvenog PDF-a od 1 736 stranica prema sadržaju s imenima autora na str. VII–XII izdvojeno je 65 radova na 1 662 stranice. Početak svakog rada provjeren je prema tiskanom broju. Izostavljene su uvodne i razdjelne stranice, uklonjena standardna zaglavlja i spojene riječi rastavljene na kraju retka. Poppler je upozorio na težinu fonta. Provjera čitljivosti teksta ne uključuje tumačenje sadržaja slika i tablica.
- [Studia lexicographica, LZMK](https://studialexicographica.lzmk.hr/sl/issue/archive). Četrdeset zasebnih PDF-ova na 825 stranica bez prijavljenih nepročitanih stranica. Za svaki članak provjereni su hrvatski jezik, tip zapisa, sažetak, adresa i licenca. Jedan [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) i 39 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Autori i naslovi dostupni su na stranicama članaka, npr. [zapis 4](https://studialexicographica.lzmk.hr/sl/article/view/4). ID-jevi su 4, 8–17, 27–34, 39–46, 53–60 i 68–72. Iz analize su izostavljeni rubni blokovi, prepoznata literatura i blokovi bez dovoljnih obilježja hrvatskog. Pet kandidata je preskočeno.
- Zasebno su testirana još tri rada iz [Peradarskih dana 2026.](https://omp.srce.hr/index.php/peradarski-dani/catalog/book/740), CC BY 4.0, 16 stranica. Stroga provjera na 62 upita dala je 60 točnih blokova i dva dvojbena uz 0/62 kontrola s oznakom. Ta tri rada nisu dio nazivnika od 105.
- Za leme se koristi samo dio za učenje iz [UD Croatian-SET r2.17](https://github.com/UniversalDependencies/UD_Croatian-SET/tree/r2.17), Agić i Ljubešić, CC BY-SA 4.0. Veritasov [dogovor o razmjeni](https://github.com/ductura/Veritas/issues/1) ostaje na javnim metapodacima. Provjerena je revizija 3a50841. Nije korištena privatna arhiva.

Na Node 24 uz projektne ovisnosti i Poppler pdftotext pokrenuti `node bench/hr-sto.ts`. Za dodatna tri rada pokrenuti `node bench/zbornici.ts`. Mrežna mjerenja izvode se zasebno od CI-ja. U prikupljanju prvog uzorka LZMK-a radile su do tri veze uz razmak početaka najmanje dvije sekunde. Objavljena skripta koristi jednu vezu i stanku najmanje pet sekundi. Za izvornike s potvrđenim licencama koristili smo privremenu memoriju, obrisanu nakon mjerenja. Otisak verzije zbornika i zajednički otisak URL-ova, licenci i PDF-ova časopisa sprječavaju tihu zamjenu uzorka. Ako se sadržaj promijeni, ponovno provjeriti izdanje i prava prije novog mjerenja.

## Točnost izvora

Ukupno 8 052 bloka. Iz svakog rada uzeta su tri upita s približno četvrtine, polovice i tri četvrtine niza prikladnih blokova. Od 12 središnjih riječi uklonjena je svaka treća. BM25 predlaže kandidate. Potvrda traži svih osam riječi istim redoslijedom uz najviše jedan preskok između susjednih pogodaka. Kad se poklapa više radova, izvor ostaje dvojben. Točan blok traži jedan jedini potvrđeni blok. Za kontrole je skup podijeljen u pet dijelova prema identitetu rada. Svaki je upit ponovljen bez cijele njegove skupine u indeksu.

| Obrada | Točan rad /315 | Jedinstven točan blok /315 | Pogrešan rad | Bez pogotka | Kontrole s pogotkom /315 |
|---|---:|---:|---:|---:|---:|
| Oblici, prvih 5 | 313 | 308 | 0 | 2 | 0 |
| Leme, prvih 5 | 312 | 307 | 0 | 3 | 0 |
| Oblici, prvih 50 | 315 | 309 | 0 | 0 | 0 |
| Leme, prvih 50 | 315 | 309 | 0 | 0 | 0 |

Proširenje na 50 kandidata isprobano je nakon pregleda prvih rezultata na istim upitima. Potreban je nov uzorak za neovisnu procjenu. Kontrole nisu ljudski označeni slučajevi plagijata. Otisak obrađenog skupa je `76c58e473e526c26a42233e618622435602299c3ca7e12de94e16f47ecadc7c3`.

## Istodobne pretrage

Svaka dretva gradi vlastiti indeks istog skupa, 100 upita za zagrijavanje i 1 000 mjerenih upita. Na hrvatskim tekstovima traži se 12 uzastopnih riječi, 20 kandidata, bez završnog poravnanja. U sva tri prolaza otisak svih odgovora svake dretve jednak je sekvencijskom, uključujući rangove, bodove i položaje. Vremena ne uključuju HTTP, čitanje PDF-a, lematizaciju ili izvještaj. RSS je dotadašnji vrh zajedničkog procesa uključujući pripremu i provjere.

| Dretve | Upita/s | p50 ms | p95 ms | p99 ms | Vršni RSS MiB |
|---:|---:|---:|---:|---:|---:|
| 1 | 1 154 | 0,78 | 1,66 | 3,90 | 744,60 |
| 2 | 1 849 | 0,85 | 2,02 | 4,82 | 998,35 |
| 4 | 3 061 | 0,93 | 2,15 | 5,67 | 1 464,73 |

Dretve su se preklapale 950 ms za dvije i 969 ms za četiri. Četiri povećavaju propusnost uz veću latenciju i memoriju. Kratki prolazi na dijeljenom računalu ne određuju produkcijski kapacitet. Dodatno je prošlo 7 000 sintetičkih upita na 10 000 dokumenata po dretvi. Za ponavljanje pokrenuti `node bench/istodobno.ts N 10000` u odvojenim procesima za N iz skupa 1, 2 i 4.

## Značenje i ovlasti

U izdvojenom hrvatskom pokusu provjera uloga, uvjeta i uzroka šalje 11 ručnih i 36 generiranih obrata na pregled. Nije označila nijednu od 40 istovrijednih formulacija aktiva i pasiva. Sedam dvojbenih parova ostalo je bez zaključka. Ograničenja su 30 imenica, 12 glagola, jednina i jednostavne veze dviju sačuvanih surečenica. Pravilo se primjenjuje na kandidate iznad kriterija izdvojenog pilota.

`node bench/prirodne.ts --preuzmi --labse` koristi iste dvije finske razvojne serije iz [prethodnog pokusa](36-radovi-parafraze-brzina.md), ukupno 160 prirodnih parova. Logistička regresija kombinira kosinus, preklapanje riječi i četvorki znakova, brojke i negaciju. Učenje i izbor praga samo na prvoj seriji. Na drugoj je AUC pao s 0,8494 na 0,8369. Kalibrirani kosinus našao je 17/40 uz 2/40 pogrešnih oznaka, kombinacija 12/40 uz 3/40. Kombinirani model ostaje negativan rezultat. Nema potvrde poboljšanja na prirodnim hrvatskim parafrazama.

Test pristupa kroz servis i PostgreSQL popunjava nastavnikov red, peti zahtjev dobiva 429, autor 200, drugi student 404. Povrat rada na doradu prekida isporuku aktivnom i trima čekajućim nastavnikovim zahtjevima uz 404 bez sadržaja. Potrebna je još provjera kroz stvarno sučelje.
