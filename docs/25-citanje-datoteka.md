# Čitanje DOCX-a i PDF-a (korak 6)

`procitajRad(bajtovi)` prepoznaje format po sadržaju, a `provjeriRad(rad, zbirka)` vraća izvještaj. `mjestaRaspona` za svaki odlomak daje mjesto u datoteci: redni broj odlomka (DOCX) ili stranicu i pravokutnik retka (PDF).

| Slučaj | Što se događa |
|---|---|
| sken bez teksta, prazna datoteka | nije provjeren, razlog „bez-teksta”, bez postotka |
| dio stranica je sken ili ima nečitljiva slova | djelomično provjeren, s popisom tih stranica |
| lozinka, stari `.doc` | nije provjeren, „zasticena-datoteka” |
| bilješka samo s podacima o izvoru | izuzeta, uz broj riječi; bilješka s vlastitim tekstom se uspoređuje |
| sve riječi rada izuzete | nije provjeren, nikad 0 % |
| čitanje prijeđe granicu vremena ili memorije | nije provjeren, „preslozena-datoteka” |
| oznaka bilješke iza navodnika | vrijedi kao navod izvora |
| odlomak uvučen više od ostatka rada, s navodom | uredan citat i bez navodnika |
| zaglavlje, podnožje, broj stranice, sadržaj | ne ulaze u tekst |
| praćenje izmjena u Wordu | izbrisano ne ulazi, umetnuto ulazi |
| bijela, presitna ili isključena slova | u DOCX-u se ne uspoređuju, a u PDF-u se uspoređuju; u oba slučaja navodi se njihov broj |
| stari zapis naših slova („Op}a”) | čita se kao „Opća” |

## Provjereno

- Isti izmišljeni rad kao DOCX i PDF daje isti postotak, iste odlomke i iste kategorije.
- Četiri javna PDF-a s Hrčka iz različitih godina: tri pročitana, jedan je sken i tako je prijavljen. Nisu spremljeni u repozitorij.

## Granice

- Tekst sa skena se ne prepoznaje (OCR). To je zaseban korak ako ga vlasnik zatraži.
- Tablice i formule u PDF-u čitaju se redom kojim su zapisane u datoteci.
- Bijela slova u tablici s obojenom podlogom u PDF-u ulaze u broj slova koja se ne vide.
- Granice: 60 MB, 1.500 stranica, 6 milijuna znakova. Raspakirano: DOCX 80 MB po dijelu i 120 MB ukupno za sve čitane dijelove, najviše 4.096 dijelova u ZIP-u (zip bomba); deklarirana raspakirana veličina provjerava se prije raspakiravanja, a stvarna se ograničava i pri raspakiravanju. PDF bez slika 30 MB po dijelu, 200 MB ukupno i najviše 50.000 tokova.
- DOCX i PDF čitaju se u zasebnom procesu, najviše dva odjednom i najviše 32 u redu čekanja, bez varijabli okoline: do 60 sekundi i 1,5 GB (izvan Linuxa samo granica hrpe od 1 GB). Prekoračenje prekida taj proces, a ne servis; pun red čekanja odbija odmah kao „preslozena-datoteka”.

Jedina ovisnost je `unpdf` 3.1.0 (MIT), ista kao na serveru. Za primjere služi `test/primjeri/izradi.py`.
