# Skupljač na malom poslužitelju

Poslužitelj danju i noću skuplja hrvatske web-stranice u jednu bazu. Najprije sam uveze cijelu hrvatsku Wikipediju. Tvojeg posla je oko 15 minuta, a poslije samo povremeni pogled.

## 1. Zakupi poslužitelj

| Što | Koliko |
| --- | --- |
| Sustav | Ubuntu 24.04 |
| Memorija | 4 GB je dovoljno, 8 GB je udobno |
| Disk | najmanje 80 GB |
| Procesor | 2 jezgre |

Dvije mogućnosti:

- **Hetzner (Njemačka), model CX33:** 4 jezgre, 8 GB, 80 GB. Prema člancima iz 2026. oko 8,50 € mjesečno bez PDV-a, a naplaćuje se po satu. Točnu cijenu i dostupnost provjeri pri narudžbi.
- **Hrvatski pružatelj** (npr. MyDataKnox, od oko 15 € mjesečno; veličinu diska treba provjeriti). Vrijedi ako se državne stranice ne javljaju iz inozemstva.

Preporuka: kreni s Hetznerom i napravi provjeru iz koraka 3. Ako ne prođe, obriši ga; platit ćeš samo potrošene sate.

Pri narudžbi dodaj svoj SSH ključ. Ako ga nemaš, na računalu pokreni `ssh-keygen -t ed25519` i zalijepi sadržaj datoteke `.ssh/id_ed25519.pub`. Datoteku bez nastavka `.pub` ne šalji nikome.

## 2. Spoji se

U PowerShellu ili Terminalu, s adresom koju ti da pružatelj:

```
ssh root@ADRESA
```

## 3. Provjeri državne stranice

```
for h in vlada.gov.hr mzom.gov.hr dzs.gov.hr www.hazu.hr; do curl -s -m 15 -o /dev/null -w "$h %{http_code}\n" https://$h/robots.txt; done
```

`200` ili `404` znači da se stranica javlja. `000` znači da se ne javlja, a `403` da odbija. Ako su sve `000`, bolji je hrvatski pružatelj.

## 4. Postavi skupljač

Dok PR nije spojen u `main`:

```
G=claude/determined-turing-0kpyuy
curl -fsSL https://raw.githubusercontent.com/ductura/Ductura-plagijat-cisto/$G/alati/posluzitelj.sh -o posluzitelj.sh
bash posluzitelj.sh $G
```

Nakon spajanja PR-a u prvom retku umjesto te grane upiši `G=main`.

Kad piše „Gotovo”, možeš se odspojiti. Uvoz Wikipedije traje otprilike pola sata, a skupljač kreće sam nakon njega. Oboje se nastavlja i nakon ponovnog pokretanja poslužitelja.

## 5. Naredbe

| Naredba | Što radi |
| --- | --- |
| `ductura stanje` | broj stranica, odbijeni hostovi, slobodan disk |
| `ductura zapis` | zadnjih 40 redaka rada |
| `ductura stani` / `ductura kreni` | zaustavlja i nastavlja |
| `ductura kopija` | ispravna kopija baze dok skupljač radi |
| `ductura nadogradi main` | preuzima novi kod, podaci ostaju |

Pogledaj `ductura stanje` nakon prvog sata, zatim jednom tjedno.

## 6. Preuzmi bazu na svoje računalo

Na poslužitelju `ductura kopija`, zatim na svom računalu:

```
scp root@ADRESA:/var/lib/ductura/podaci/kopija/pamcenje.sqlite .
```

Agent je koristi ovako: `npm run agent -- rad.docx --pamcenje pamcenje.sqlite`. To je baza agenta, odvojena od baze za Hrčak i Dabar. Kopiju povremeno preuzmi, jer ona na poslužitelju ne štiti od gubitka poslužitelja.

## Koliko će narasti

Procjena iz probe od 8 minuta: oko 28.000 stranica na sat i 10 KB po stranici. Milijun stranica bio bi oko 10 GB i dan i pol rada, ako brzina ostane ista. Uz to raste i popis adresa koje čekaju. Kad na disku ostane manje od 5 GB, skupljač stane. Tada povećaj disk i pokreni `ductura kreni`.

## Kad nešto ne radi

- **Piše `failed`:** `ductura zapis` pokazuje razlog. „Na disku je manje od 5 GB” znači pun disk.
- **Pružatelj javi pritužbu:** `ductura stani`, pa zatim odgovori. Skupljač poštuje `robots.txt` i čeka najmanje 5 sekundi između zahtjeva istom hostu.
- **Netko traži da ga ne skupljamo ili da obrišemo njegov tekst:** zaustavi skupljač i javi se u sesiji. Naredba za brisanje jednog hosta još ne postoji.

## Prije prodaje

Trajno čuvanje tuđih tekstova traži pravno mišljenje i uređen put za zahtjev za brisanje. Na ovaj poslužitelj ne stavljaj studentske radove: služi samo za javne stranice.

## Što je provjereno

Skripta je izvedena na Ubuntuu 24.04, a skupljač, zaštita od punog diska i kopija isprobani su pod korisnikom `ductura`. Datoteke servisa prošle su `systemd-analyze verify`. Automatsko pokretanje nakon ponovnog podizanja nije isprobano na pravom poslužitelju.
