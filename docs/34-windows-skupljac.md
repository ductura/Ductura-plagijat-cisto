# Skupljač na Windows računalu, baza na Google Driveu

Bez troška. Računalo skuplja, a stisnuti paketi sele se na Google Drive i brišu iz mape skupljača.

## Prvi put

1. Instaliraj [Google Drive za računalo](https://www.google.com/drive/download/) i prijavi se.
2. U njegovim postavkama, pod „Google Drive”, odaberi **strujanje datoteka** (Stream files). Kod zrcaljenja bi sve ostajalo i na računalu.
3. [Preuzmi zip](https://github.com/ductura/Ductura-plagijat-cisto/raw/claude/determined-turing-0kpyuy/alati/Ductura-skupljac.zip), raspakiraj ga i dvaput klikni `Ductura-skupljac.cmd`. Ako Windows upozori na nepoznatu datoteku: „Dodatne informacije”, zatim „Ipak pokreni”.

Datoteka sama preuzme Node i skupljač, bez administratorskih prava, i počne raditi.

## Svaki put

Dvoklik navečer, zatvori prozor ujutro. Nastavlja gdje je stalo. Dok je prozor otvoren, računalo ne zaspi samo od sebe; poklopac laptopa ostavi otvoren i laptop na punjaču.

## Što gdje stoji

| Mjesto | Sadržaj |
| --- | --- |
| Google Drive, mapa `Ductura-baza` | paketi s tekstom stranica, oko 2 KB po stranici |
| `%LOCALAPPDATA%\Ductura` | program, popis adresa i paket koji se upravo puni |

- Paket se šalje kad skupi oko 9.000 stranica (oko 20 MB). Mapa na Driveu zato prvih sati može biti prazna.
- Skupljač briše svoj paket tek kad je kopija na disku Drivea provjereno ista. Slanje u oblak zatim obavlja Google Drive, koji svoju privremenu kopiju drži na računalu dok je ne pošalje. Zato ne briši ručno njegovu predmemoriju.
- Popis adresa ostaje na računalu i raste: nakon probe s 557.000 adresa imao je 145 MB.
- Kad na računalu ostane manje od 5 GB, skupljač stane. Kad se napuni Drive, paketi ostaju ovdje i šalju se kasnije.
- Besplatnih 15 GB dijeli se s Gmailom i Fotografijama. Milijun stranica zauzima oko 2 GB.

## Hrčak i Dabar

Odluka vlasnika 27. 12. 2026.: i oni idu na Drive. Rade usporedno s web-stranicama.

| Izvor | Što se uzima | Koliko | Procjena uz 8 sati na noć |
| --- | --- | --- | --- |
| Hrčak, katalog | naslovi i sažeci | 337.678 zapisa | oko 1 noć |
| Dabar, katalog | naslovi i sažeci | 370.771 zapis | oko 4 noći (Dabar traži 30 sekundi pauze) |
| Hrčak, članci | puni tekst, najnoviji prvi | do oko 340.000 | oko 5.000 na noć |

- **Puni tekst radova iz Dabra se ne preuzima.** Repozitoriji traže potvrdu da datoteku preuzima čovjek (docs/27). Za puni tekst treba dogovor sa Srcem ili fakultetom.
- **Radove koje osoba sama preuzme** u pregledniku skupljač pokupi iz mape Preuzimanja. Uzima samo PDF za koji je Windows zapisao da dolazi s Hrčka ili iz repozitorija Dabra; druge datoteke ne otvara. PDF nakon spremanja briše samo ako je osoba na početku upisala DA.
- **Radovi programa `Radovi.py`** (`Pokreni.cmd`) također idu na Drive: skupljač svake minute pogleda mape `radovi` u Preuzimanjima, na radnoj površini i u Dokumentima. PDF-ove ne briše jer bi ih taj program preuzeo ponovno. Oba programa čitaju iste članke s Hrčka, pa ih ne treba pokretati istodobno.
- **Popis radova** (`popis-radova.sqlite`) puni se iz istih kataloga i služi provjeri literature (docs/32). Prvo pokretanje nove inačice zato još jednom prolazi kataloge.
- Uz zapis stoji licenca kad je izričita. U zbirku servisa i dalje smiju samo slobodne licence (docs/27). Baza agenta prima i ostale, po odluci o čuvanju tekstova od 27. 12. 2026.
- Kad se katalog jednom pročita, idući put se traže samo promjene.

## Ostali otvoreni hrvatski radovi

Odluka vlasnika 27. 12. 2026. Rade usporedno s Hrčkom i Dabrom (`src/agent/otvoreni.ts`), za radove kojih ondje nema ili za koje Dabar ne daje cijeli tekst.

| Izvor | Što se uzima | Koliko |
| --- | --- | --- |
| Europe PMC | sažeci radova s hrvatskih ustanova | 50.933 |
| Europe PMC | cijeli tekst otvorenih radova među njima | 19.340 |
| OpenAlex, bez ključa | najnoviji radovi na hrvatskom i s hrvatskih ustanova | do 10.000 po upitu |

- Europe PMC je sučelje za programe i traži 10 sekundi pauze, dakle oko 2.900 zahtjeva na noć. Cijeli tekst zato traje oko 7 noći.
- PDF kod izdavača i u stranim arhivima uzima se samo ako ga poslužitelj daje programu. Kad izdavač odbije, pamti se i više se ne pita. Tako odbijaju MDPI, ScienceDirect i Wiley.
- Datoteke iz repozitorija Dabra ne preuzimaju se ni ovim putem. Rad iz Dabra dobiva cijeli tekst samo ako je otvoren i drugdje.
- Članci s Hrčka ovdje se preskaču jer ih uzima dio za Hrčak.
- **Cijeli popis OpenAlexa** (oko 390.000 zapisa s preklapanjem) traži besplatan ključ. Skupljač ga pri pokretanju zatraži: otvori račun na [openalex.org/signup](https://openalex.org/signup), kopiraj ključ iz [postavki](https://openalex.org/settings/api-key) i zalijepi ga u prozor. Sprema se u `%LOCALAPPDATA%\Ductura\podaci\openalex-kljuc.txt`. Ključ ostaje na računalu i šalje se samo OpenAlexu. Bez njega sve ostalo radi. Besplatna dnevna granica je 1 USD upita, a cijeli popis troši oko 0,20 USD.
- Popisi se ponovno čitaju nakon 30 dana.

## Korištenje za provjeru

Paketi na Driveu su spremište. Za brzu provjeru spoje se u bazu na računalu koje provjerava:

```
npm run spoji-pakete -- "G:\My Drive\Ductura-baza"
```

Pri spajanju se izbornici, podnožja i najave koji se na istom hostu ponavljaju izostavljaju. Prve tri kopije uvijek ostaju, pa se nijedan odlomak ne gubi. Paket sadrži do 35 MB teksta, stisnuto otprilike 8 MB.

Ponovno pokretanje dodaje samo nove pakete. Spojena baza zauzima oko 10 KB po stranici, dakle oko 10 GB za milijun stranica, pa nije za računalo s malo mjesta.

## Uklanjanje

Obriši mapu `%LOCALAPPDATA%\Ductura` i, ako želiš, `Ductura-baza` na Driveu.

## Što je provjereno

Na Linuxu, u PowerShellu 7: preuzimanje, provjera zbroja, skupljanje i nastavak nakon nasilnog prekida. Na 4.997 stvarnih stranica put paket → odredište → baza dao je isti tekst i isti broj otisaka. Nije isprobano na pravom Windowsu: dvoklik, Windows PowerShell 5.1, pronalaženje Google Drivea i sprječavanje spavanja.

Skupljač pri pokretanju preuzima najnoviji kod ako je postojeći stariji od 12 sati. Novu datoteku treba preuzeti samo kad se promijeni sama datoteka za pokretanje.
