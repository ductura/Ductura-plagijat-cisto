# Uvoz iz Hrčka i Dabra (korak 8)

## Pravila

1. Uvozi se samo izvor koji u svojim podacima ima **izričitu poveznicu** na CC0, CC BY, CC BY-SA ili javno dobro. Oznaka „open access” nije dovoljna.
2. Licence s NC ili ND, „In Copyright”, embargo i svaka nejasnoća znače da se izvor ne koristi.
3. Objavljeni završni i diplomski radovi uvoze se po istom pravilu kao članci (odluka vlasnika, 24. 12. 2026.). Bez slobodne licence se ne koriste.
4. Prije prvog zahtjeva čita se `robots.txt`. Pauza je najmanje 5 sekunda, a na Dabru 30 sekunda, koliko traži.
5. Host koji odgovori s 401, 403, 418, 429 ili 503 više se ne dira, a uvoz iz tog kataloga staje. Zaštita se ne zaobilazi.
6. U bazu servisa idu otisci, naslov, autori, godina, poveznica i licenca. Tekst i PDF izvora dobiva aplikacija, da izvještaj može pokazati odlomak i otvoriti originalni PDF. Uvoz prima samo CC0, CC BY i CC BY-SA, koje pohranu i prikaz dopuštaju uz naveden izvor i licencu. PDF s oznakama je i dalje isti rad; oznake su dodane preko njega.
7. Izvor koji je povučen ili izgubi dozvolu briše se pri sljedećem uvozu.

Kod: `src/uvoz/`. Ranije pravilo u `ocjeniIzvor`, koje je dopuštalo uvoz uz nepoznatu licencu, ispravljeno je jer se protivi pravilu o licencama.

## Koliko je toga stvarno dopušteno

Uzorak od 24. 12. 2026.: sedam stranica Hrčkova kataloga (promjene od lipnja 2023. do prosinca 2026.) i jedna stranica Dabra. Uzorak je mali i nije slučajan, pa su udjeli okvirni.

| Ishod | Hrčak (614 zapisa) | Dabar (300 zapisa) |
|---|---|---|
| dopušteno | 48 (8 %), od toga 18 s adresom datoteke | 32 (11 %) |
| nema jasne licence | 387 | 0 |
| ograničena licenca | 179 | 176 |
| zatvoren pristup | 0 | 92 |

Probni uvoz s Hrčka u privremenu lokalnu bazu (`node bench/uvoz-lokalno.ts hrcak 2023-06-07 4`): uvezena su 4 članka, a doslovni odlomak od 40 riječi pronađen je u 4 od 4. Baza je nakon toga obrisana.

## Dabar: preuzimanje datoteka ne radi

Katalog Dabra je otvoren, ali repozitorij na zahtjev za datoteku odgovara stranicom „Confirm you're not a robot” (odgovor 418, provjereno 24. 12. 2026. na repozitoriju Učiteljskog fakulteta u Zagrebu). To je izričita zaštita od automatskog preuzimanja i ne zaobilazi se. **Iz Dabra zato nije uvezen nijedan rad.** Uvoz na takav odgovor odmah staje.

Tri su načina da se radovi ipak uvezu:

1. **Osoba ih preuzme sama, a program radi ostalo** (sljedeći odjeljak).
2. **Fakultet da datoteke.** `uveziMapu` (`src/uvoz/mapa.ts`) čita mapu s datotekama i popisom `popis.json`. Pravila o licenci su ista.
3. Srce odobri automatski pristup za ovaj uvoz. To je jedini put do velikog broja radova.

Primjer jednog retka u `popis.json`:

```json
[{ "datoteka": "rad-1.pdf", "id": "repozitorij:1", "naslov": "…", "autori": "…", "godina": 2025,
   "poveznica": "https://repozitorij.primjer.hr/object/1", "licenca": "https://creativecommons.org/licenses/by/4.0/" }]
```

## Preuzimanje na vlastitom računalu

```
npm run radovi -- --od 2026-10-01 --broj 30
npm run demo -- --radovi radovi
```

1. Program iz otvorenog kataloga složi popis radova sa slobodnom licencom i stranicu `radovi/preuzmi.html`.
2. Vi na njoj otvorite rad, po potrebi se prijavite ili potvrdite da ste čovjek i spremite PDF.
3. Program u mapi preuzimanja prepozna rad po naslovu i autoru, spremi ga pod pravim imenom i makne s popisa.
4. Druga naredba pokreće demo i radove uvozi u zbirku.

`--host repozitorij.ufzg.unizg.hr` ograničava popis na jedan fakultet, a `--preuzimanja` mijenja mapu koja se prati.

Program namjerno **ne klika umjesto Vas i ne preuzima Vašu prijavu ili potvrdu**. Skripta koja bi nakon jedne ljudske potvrde sama skidala datoteke zaobišla bi zaštitu od automatskog preuzimanja. Čita samo PDF-ove nastale nakon pokretanja, ništa ne šalje i Vaše datoteke ne mijenja.

## Hrčak

Obavijest se ne šalje (odluka vlasnika, 24. 12. 2026.). Uvoz s Hrčka radi bez nje, uz pravila gore. Članci bez jasne licence ostaju izvan zbirke.
