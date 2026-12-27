# 22 Mjerenje na zaključanom skupu

Skup od 600 izmišljenih slučajeva nije u ovom repozitoriju. Ovdje se samo čita; skripta staje ako mu se otisak promijeni.

```
npm run mjerenje                                  # dev, 182 slučaja
npm run mjerenje -- --lab <mapa skupa>            # drugo mjesto skupa
npm run mjerenje -- --zapisi bench/<ime>.json
npm run mjerenje -- --test-jednom                 # test, 418 slučajeva, samo jednom na kraju
```

**Mjere.** Preciznost, odziv, granularnost i plagdet po PAN 2014, u znakovima na strani rada. Nalaz vrijedi samo uz točan izvor. Granica: točnost mjesta u izvoru se ne mjeri. Izvori izvan zbirke ne ulaze u odziv, kako traži README skupa.

**Citat.** Pronađen uredan citat je točan nalaz, pa ulazi u odziv. Greška je tek ako traži pažnju nastavnika; to je stupac „upozorenja”.

## Početno stanje (24. 12. 2026., osnovni motor, dev)

| Vrsta | Preciznost | Odziv | Granularnost | Plagdet | Izvori | Upozorenja |
|---|---|---|---|---|---|---|
| doslovno | 1,000 | 0,915 | 1,000 | 0,955 | 20/20 | 20/35 |
| manje izmjene | 1,000 | 0,195 | 1,000 | 0,326 | 4/13 | 4/19 |
| više izvora | 1,000 | 0,786 | 1,000 | 0,880 | 36/39 | 21/25 |
| prijevod | - | 0 | - | 0 | 0/14 | 0/21 |
| parafraza | - | 0 | - | 0 | 0/17 | 0/26 |
| uredan citat | 1,000 | 0,847 | 1,000 | 0,917 | 17/18 | **17/23** |
| predložak | - | - | - | - | - | 0/20 |
| ista tema | - | - | - | - | - | 0/13 |

Cilj od 95 % izvora je za doslovno ispunjen, za više izvora nije (92 %). Lažnih upozorenja na uredne citate, predloške i istu temu je 17 od 56 (30 %), a cilj je najviše 5 %.

## Korak 2: otpornost na promjene znakova

`src/tekst.ts` priprema riječi za sve slojeve. Mjerni skup nema takvih slučajeva, pa su brojke na njemu iste kao početne. Mjeri se zasebno, na istoj rečenici prije i poslije:

| Promjena u cijelom tekstu | Prije | Poslije |
|---|---|---|
| bez promjene | 91,3 % | 91,3 % |
| nevidljivi znak iza svakog „a” | 0 % | 91,3 % |
| ćirilično „а” umjesto latiničnog | 0 % | 91,3 % |

Jednako su pokriveni rastavljeni dijakritici, riječi prelomljene na kraju retka, meke crtice, „ð” umjesto „đ” i oznaka bilješke uz riječ (`test/tekst.test.ts`).

Granice: riječ s pravom crticom prelomljena baš na crtici („crno-” pa „bijeli”) spaja se u jednu, osim kad se crtica ponavlja u novom retku. Razmaknuta slova („r i j e č”) i tekst u boji pozadine ovdje nisu pokriveni; boja se vidi tek pri čitanju DOCX-a i PDF-a.

## Korak 3: jedna funkcija za cijelu provjeru (dev)

`provjeriPodudarnost` je od ovog koraka zadani motor mjerenja; početni je i dalje dostupan kao `--motor osnovni`.

| Vrsta | Odziv prije → poslije | Plagdet prije → poslije | Izvori prije → poslije | Upozorenja prije → poslije |
|---|---|---|---|---|
| doslovno | 0,915 → 0,993 | 0,955 → 0,996 | 20/20 → 20/20 | 20 → 20 od 35 |
| manje izmjene | 0,195 → 0,302 | 0,326 → 0,464 | 4/13 → 6/13 | 4 → 6 od 19 |
| više izvora | 0,786 → 0,916 | 0,880 → 0,956 | 36/39 → 37/39 | 21 → 22 od 25 |
| uredan citat | 0,847 → 0,989 | 0,917 → 0,992 | 17/18 → 18/18 | **17 → 0 od 23** |
| predložak, ista tema | - | - | - | 0 → 0 od 33 |

Parafraza i prijevod su i dalje 0.

**Usklađenost sa serverom.** Na istim slučajevima 62 od 80 zajedničkih podudaranja ima istu kategoriju kao `categorizeSimilarity` na serveru. Preostalih 18 su uredni citati oblika `…petinu.” (Autor, 2022: 23)`. Server ih vodi kao „necitirano” jer ne prihvaća točku ispred završnog navodnika. Ispravak na serveru je zaseban zadatak.

**Što se broji.** Postotak = riječi u kategorijama necitirano, citirano bez navodnika i vlastiti raniji rad, podijeljeno s riječima rada bez popisa literature i predloška. Uredan citat ima svoj zbroj. Ista riječ broji se jednom i kad je u više izvora.

**Popis literature.** Izuzimaju se samo stavke popisa (autor i godina, propis ili poveznica), ne cijelo poglavlje. Obična rečenica u poglavlju „Izvori” ostaje u usporedbi i kad stoji u svom odlomku, završava godinom ili ima poveznicu. Ostaje i svaki redak koji nema oblik podatka o izvoru, i kad je kratak. Iznimka: rečenica napisana točno kao stavka („Horvat, A. (2019). Rečenica.”) ili kratka rečenica bez veznih riječi s godinom na kraju ne razlikuje se od podatka o izvoru, pa izlazi iz usporedbe. Zato izvještaj navodi koliko je riječi izuzeto, a svako mjesto može se otvoriti i u tekstu je sivo. Isto vrijedi za bilješke i predložak. Uvlaka prvog retka i znak za inč nisu oznaka citata.

**Granica.** Provjera vidi da navod postoji, ne i da upućuje na pravi izvor.

## Korak 4: manje izmjene i hrvatska morfologija (dev)

Kandidati su i nizovi od tri korijena riječi (bez čestih riječi), pa padež, broj i lice ne prekidaju podudaranje. Jednaki dijelovi istim redom, s najviše tri promijenjena korijena između, spajaju se u jedan odlomak.

| Vrsta | Odziv | Plagdet | Izvori | Lažna upozorenja |
|---|---|---|---|---|
| manje izmjene | 0,302 → 0,778 | 0,464 → 0,875 | 6/13 → 11/13 | 0 |
| više izvora | 0,916 → 0,960 | 0,956 → 0,979 | 37/39 → 39/39 | 0 |
| uredan citat, predložak, ista tema | bez promjene | bez promjene | - | 0 od 56 |

**Što se broji.** Odlomak se prikazuje cijel, a u postotak ulaze samo jednake riječi u njemu. Promijenjena riječ se vidi, ali se ne broji. Potrebno je najmanje 8 jednakih riječi, isto kao kod doslovnog podudaranja.

**Odabir praga.** S blažim pragom (8 riječi raspona umjesto 8 jednakih riječi) nađe se 12/13 izvora. Taj je prag odbačen jer je u dugim dokumentima spajao datume i kratice u nalaz od 6 riječi.

**Provjera lažnih nalaza izvan mjernog skupa.** U 58 dokumenata iz ovog repozitorija (iste teme, različiti autori) nađena su 2 podudaranja i nijedno s izmjenama. Šira provjera na javnim člancima dolazi uz korak 8.

**Prijedlog cilja za manje izmjene:** najmanje 85 % izvora i najviše 5 % lažnih upozorenja. Dev je sada na 85 % (11 od 13). U dva preostala slučaja preuzeta je jedna kratka rečenica s manje od 8 jednakih riječi.

## Završno mjerenje na test dijelu (jednom, 24. 12. 2026.)

Kod je bio zaključan prije mjerenja. Test dio pokrenut je jednom i nakon njega ništa nije ugađano. Rezultat je u `bench/rezultati-lab-test.json`; skripta odbija drugo mjerenje.

| Vrsta | Izvori | Preciznost | Odziv | Plagdet | Cilj | Ishod |
|---|---|---|---|---|---|---|
| doslovno | 54/54 (100 %) | 0,997 | 0,992 | 0,995 | 95 % | dosegnut |
| više izvora | 67/71 (94,4 %) | 1,000 | 0,918 | 0,957 | 95 % | **nije dosegnut**, nedostaje jedan izvor |
| manje izmjene | 43/47 (91,5 %) | 1,000 | 0,788 | 0,881 | prijedlog 85 % | dosegnut |
| parafraza | 1/42 (2,4 %) | 1,000 | 0,006 | 0,013 | prijedlog 80 % | nije u proizvodu |
| prijevod | 0/32 | - | 0 | 0 | prijedlog 80 % | nije u proizvodu |
| uredan citat, predložak, ista tema | - | - | - | - | najviše 5 % lažnih | **0 od 144**, dosegnut |

Doslovno i više izvora zajedno: 121 od 125 izvora (96,8 %). Granularnost je svugdje 1,000.

Skup je umjetan i malen. Rezultat ne govori kako bi provjera radila na stvarnim radovima jedne ustanove.

## Lanac parova (27. 12. 2026.)

Motor je uz niz od tri ista korijena dobio i lanac parova: najmanje 10 istih korijena, najmanje polovica raspona. Mjereno na 60 odlomaka od 80 riječi iz uvezenih zbirki. Broji se odlomak kojem je označena barem polovica.

| Promijenjena riječ | Prije | Sada |
|---|---|---|
| svaka šesta | 56 od 60 | 60 od 60 |
| svaka peta | 40 od 60 | 60 od 60 |
| svaka četvrta | 7 od 60 | oko 54 od 60 |
| svaka treća | 0 od 60 | oko 19 od 60 |

Na 360 parova različitih dokumenata bilo je 68 nalaza prije i 67 sada; uglavnom su to ustaljeni obrasci repozitorija. Zadnja dva retka procjena su između mjerenja s pragom 9 i 12. Zbirka u bazi (`pg-zbirka`) parove zasad nema.
