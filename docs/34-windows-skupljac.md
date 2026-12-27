# Skupljač na Windows računalu, baza na Google Driveu

Bez troška. Računalo skuplja, a stisnuti paketi sele se na Google Drive i brišu iz mape skupljača.

## Prvi put

1. Instaliraj [Google Drive za računalo](https://www.google.com/drive/download/) i prijavi se.
2. U njegovim postavkama, pod „Google Drive”, odaberi **strujanje datoteka** (Stream files). Kod zrcaljenja bi sve ostajalo i na računalu.
3. Dvaput klikni `Ductura-skupljac.cmd`. Ako Windows upozori na nepoznatu datoteku: „Dodatne informacije”, zatim „Ipak pokreni”.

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

## Korištenje za provjeru

Paketi na Driveu su spremište. Za brzu provjeru spoje se u bazu na računalu koje provjerava:

```
npm run spoji-pakete -- "G:\My Drive\Ductura-baza"
```

Ponovno pokretanje dodaje samo nove pakete. Spojena baza zauzima oko 10 KB po stranici, dakle oko 10 GB za milijun stranica, pa nije za računalo s malo mjesta.

## Uklanjanje

Obriši mapu `%LOCALAPPDATA%\Ductura` i, ako želiš, `Ductura-baza` na Driveu.

## Što je provjereno

Na Linuxu, u PowerShellu 7: preuzimanje, provjera zbroja, skupljanje i nastavak nakon nasilnog prekida. Na 4.997 stvarnih stranica put paket → odredište → baza dao je isti tekst i isti broj otisaka. Nije isprobano na pravom Windowsu: dvoklik, Windows PowerShell 5.1, pronalaženje Google Drivea i sprječavanje spavanja.
