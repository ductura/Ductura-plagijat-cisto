# Osmi krug • dijeljeni indeks, značenje i HTTP

Ovo su odvojeni pokusi. HTTP ne koristi novu snimku ni LaBSE. Nema izmjene produkcijskog praga, dodavanja tekstova u servis ni zaključka o plagiranju. Verzija Nodea 24.24.0.

## Pretraga i memorija (2, 5, 7, 8)

Pokrenuti `node bench/dijeljeni.ts 10000` tri puta. Svaka kombinacija u zasebnom procesu, 100 upita zagrijavanja i 1.000 mjerenih po dretvi. Medijani za 10.000 sintetičkih dokumenata, prvo zasebni indeksi, zatim jedna snimka.

| Dretve | Vrh RSS s izgradnjom (MiB) | Upiti/s | p95 (ms) |
|---|---|---|---|
| 1 | 182,25 → 158,24 | 10.053 → 9.978 | 0,1864 → 0,2096 |
| 2 | 249,14 → 199,48 | 12.648 → 16.441 | 0,2052 → 0,1881 |
| 4 | 408,46 → 312,71 | 26.319 → 19.661 | 0,2085 → 0,4039 |

Svih 18 procesa vratilo je isti otisak rezultata. Brzina oscilira na dijeljenom računalu. Na četiri dretve ušteda memorije iznosi 23,4 %, a pad propusnosti 25,3 %. Mjerenje prethodi dodanoj provjeri otiska pri izgradnji. Algoritam pretrage ostao je isti. Opcija ostaje eksperimentalna.

Graditelj dvaput čita isti niz ovlaštenih odlomaka. Provjerava slijed, leme, granice i položaje. Radnici imaju svoje bodove i popis pogodaka. SharedArrayBuffer dopušta pisanje pa snimka smije ići samo pouzdanim radnicima iste ustanove s ovlastima za sve uključene dokumente. Pri promjeni prava ili sadržaja prekinuti korištenje stare snimke i izgraditi novu. Nema automatskog opoziva u servisu.

## Provjera izvora (1, 4, 7, 9)

Za lokalno odobrene radove upotrijebiti `node bench/cijeli.ts 1000 < ulaz.jsonl`. Po retku jedan JSON niz znakova s cjelovitim tekstom. Prije izvođenja zasebno provjeriti identitet, verziju, potpunost, prava i jezik tijela. Skripta odbija pogrešan broj radova, manje od 1.000 riječi i ponovljene normalizirane tekstove. Izlaz su samo zbrojevi i vremena. Ne pohranjivati zbirku u repozitorij.

Cijeli tekst ulazi u blokove od 96 riječi. Na 20, 50 i 80 % rada uzimamo 24 riječi i izostavljamo svaku treću. Mjerimo prvi rezultat BM25 i položaj u normaliziranom tekstu bez lematizacije. Izvor je prisutan pa se ovime ne mjeri stopa lažnih oznaka na nepovezanim radovima. Na 65 radova [zbornika iz prethodnog kruga](37-hrvatski-radovi.md) s 542.003 riječi dobiveno je 195/195 točnih radova i 194/195 blokova. Za ponavljanje na Linuxu uz Poppler i pristup izdavaču koristiti sljedeću naredbu.

```sh
node --input-type=module -e 'import {sabor} from "./bench/hr-sabor.ts"; for(const r of await sabor())console.log(JSON.stringify(r.blokovi.join(" ")))' | node bench/cijeli.ts 65
```

[Veritas d9c82fc](https://github.com/ductura/Veritas/tree/d9c82fcf75d058c6661a7a13cddfd82dedad1e60) razlikuje kandidate od potvrđenih stranica. Hrvatska afilijacija ne potvrđuje hrvatski jezik. [Dogovor](https://github.com/ductura/Veritas/issues/1) ostaje na javnim metapodacima. Cilj od 1.000 provjerenih cjelovitih radova na hrvatskom ostaje otvoren. Privatni rezultati nisu dio repozitorija.

## Značenje (1, 3, 6, 9)

Uz lokalni LaBSE FP32 836121a0533e pokrenuti `node bench/hr-smisao-pilot.ts`. Za mjerenje s manje memorije korištene su iste težine preko vanjskih pomaka u ONNX-u. Prag 0,80. U 16 ručno sastavljenih trojki po jedna parafraza i jedna izmjena tvrdnje. Normalizacija omjera i provjere granice, uvjetnosti i modalnosti služe probiru.

| Postupak | Prepoznate parafraze / 16 | Pogrešni kandidati / 16 | Različite tvrdnje za pregled / 16 |
|---|---|---|---|
| LaBSE | 11 | 16 | 0 |
| Prethodni probir | 11 | 12 | 4 |
| Novi probir | 13 | 4 | 12 |

Osam dodatnih pregleda smanjuje broj pogrešnih kandidata. Ostaju promjene uzroka, korisnika, uloga i radnje. Zaštita vremenskih izraza ne mijenja ulaze ovih trojki. Potrebna je neovisna provjera prirodnih parafraza i prijevoda, sa zaključanim pragom i izdvojenim autorima.

## API i prava pristupa (8, 9, 10)

`for n in 10 25 50; do node bench/http-postgres.ts "$n" 3; done` uz PostgreSQL 17.12 u privremenoj lokalnoj bazi s isključenim fsync. Za svaki broj korisnika tri vala s novim radovima. Klijent, HTTP API i jedan radnik u istom procesu Nodea. Svaki korisnik ima zaseban sintetički nacrt od 600 riječi. U zbirci je jedan izvor. Od zajedničkog početka do gotovog izvještaja uključeno je očitanje svakih 100 ms.

| Korisnici | Provjere | p50 / p95 / p99 (ms) | Provjere/s | Ponovni GET p95 (ms) | Node RSS MiB |
|---|---|---|---|---|---|
| 10 | 30 | 413,80 / 1.182,61 / 1.183,70 | 12,27 | 37,40 | 186,3 |
| 25 | 75 | 1.126,90 / 2.540,63 / 2.652,72 | 14,57 | 62,98 | 248,6 |
| 50 | 150 | 1.753,87 / 2.870,66 / 3.066,97 | 18,98 | 243,19 | 286,0 |

Svih 255 provjera i 255 ponovnih čitanja dalo je očekivani rezultat. U 128 nacrta prepoznato je 120 od 600 riječi, u 127 nijedna. Svih 18 čitanja tuđih izvještaja vratilo je 404, svih devet anonimnih 401. Nisu obuhvaćeni prijenos PDF-a, vanjska prijava, mobilni preglednik ni ponovna predaja istog rada. Prije uključivanja u editor ponoviti na većoj zbirci s modelom i stvarnim životnim ciklusom predaje.
