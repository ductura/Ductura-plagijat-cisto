# Trajna baza (korak 7)

Samo lokalno. `db/001-podudarnost.sql` nije migracija proizvoda: na produkciju ide tek nakon pravnog mišljenja, DPIA-e i odluke vlasnika. Zamjenjuje raniji nacrt `docs/rls-nacrt.sql`.

## Što se čuva

- Otisci s tajnim ključem (HMAC-SHA-256, 64 bita) i položaji riječi. Tekst rada ne postoji u bazi.
- Za predani rad: oznaka rada, oznaka studenta, kolegij, akademska godina, vrijeme predaje. Bez imena i naslova.
- Za javni izvor: naslov, autori, godina, poveznica i **obvezna licenca**.
- Vektori rečenica za sličnost po značenju (docs/30), za javne izvore, zadanu literaturu i predane radove. Brišu se zajedno s radom, na zahtjev i po roku ustanove.
- Revizijski zapis svakog upisa i brisanja, bez teksta i bez oznake studenta.

## Pravila koja provodi sama baza

| Pravilo | Kako |
|---|---|
| ustanova vidi samo svoje radove i javne izvore | RLS na sve tablice |
| nitko ne piše izravno u tablice | uloge imaju samo čitanje; pisanje ide kroz funkcije |
| otisci dviju ustanova ne mogu se usporediti | svaka ustanova ima izvedeni ključ; ključ nije u bazi |
| bez roka čuvanja nema upisa rada | funkcija odbija; rok određuje svaka ustanova |
| usporedba radova isključena dok je ustanova ne uključi | `usporedba_radova` je zadano isključeno; isključivanje vrijedi odmah i za već upisane radove |
| istek roka briše otiske | `obrisi_istekle`; istekao rad ne uspoređuje se ni prije brisanja |
| zadana literatura vrijedi samo dok traje kolegij | upis traži kraj kolegija; nakon njega se ne uspoređuje, a `obrisi_istekle` briše otiske i vektore |
| nastavnik o drugom radu dobiva samo kolegij i godinu | upit ne vraća oznaku studenta ni rada |
| aplikacija ne čita oznake studenta i rada iz tablice | nema pravo na te stupce; funkcije joj kažu samo koji su radovi od istog studenta i oznake izvora jedne provjere |

Zamjena ključa traži ponovni upis, jer se stari otisci bez teksta ne mogu preračunati. Zato svaki dokument nosi verziju ključa. Dok u bazi ima dokumenata s drugom verzijom, provjera javlja grešku umjesto nepotpunog rezultata.

## Mjerenje

Umjetni radovi od 8.000 riječi, jedan stroj s 4 procesora (`node bench/baza.ts`):

| Radova u bazi | Prostor po radu | Upis | Cijela provjera novog rada |
|---|---|---|---|
| 50 | 1,5 MB | 0,26 s | 0,5 s |
| 200 | 1,5 MB | 0,21 s | 0,4 s |

U oba slučaja točno je pronađen jedan preuzeti dio od 25 %. Za 100.000 radova to bi bilo oko 150 GB, što još nije mjereno.

## Otvoreno

- Kad se kraj kolegija pomakne, literaturu treba obrisati i upisati ponovno. Literatura se zasad uspoređuje s radovima cijele ustanove, ne samo svog kolegija.
- Oznaka studenta i dalje je osobni podatak, kao i otisak rada. To ulazi u DPIA-u.
- Ime baze, ulogu za prijavu i mjesto glavnog ključa određuje server kad se modul uvede.
