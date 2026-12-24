# Zadatak 5: HTML izvještaj sličnosti

> Povijest. Ovaj je izvještaj uklonjen u koraku 10; vrijedi `prikaz/` i docs/29-izvjestaj.md.

Izvan produkcije. Bez deploya, migracija i novih ovisnosti.

## Što je napravljeno

- `src/izvjestaj.ts`: `generirajIzvjestajHtml(report, tekstRada, opcije?)`
  vraća samostalan HTML dokument (inline CSS, bez vanjskih resursa i bez
  JavaScripta). Opcije: `naslov`, `autor`, `datum` kao gotov tekst.
- `test/izvjestaj.test.ts`: 7 testova.
- `docs/primjer-izvjestaja.html`: primjer iz testnog teksta, dva izvora u
  `MemoryIndex`, sličnost 47,1 % (40 od 85 riječi).

## Sadržaj izvještaja

1. Ukupan postotak sličnosti i broj podudaranih riječi od ukupnog broja.
2. Napomena iz `Report.note`: sličnost nije plagijat, nastavnik odlučuje,
   uz objašnjenje da podudaranje može dolaziti od citata, bibliografije,
   naslova i uobičajenih fraza.
3. Popis izvora poredan po duljini podudaranja: broj riječi, udio u radu
   i broj odlomaka po izvoru.
4. Cijeli tekst rada s označenim odlomcima. Svaki odlomak je `mark`
   element s `data-izvor` atributom, podcrtan i označen vidljivim brojem
   izvora, npr. [1]. Značenje ne nosi samo boja. Preklapanje više izvora
   prikazuje sve brojeve, npr. [1, 2]. Za čitače ekrana uz oznaku stoji
   skriveni tekst "Podudaranje s izvorom 1:".
5. Mjesto za očitovanje studenta: prazne linije za objašnjenje te polja
   ime i prezime, datum i potpis. Pogodno za ispis i ručno popunjavanje.

## Kako se odlomci mapiraju na tekst

`Match.startWord` i `endWord` indeksi su riječi nakon normalizacije.
Izvještaj tokenizira izvorni tekst u nizove slova i znamenki, što je isti
redoslijed kao `normalizeWords`, pa indeks riječi odgovara tokenu u
izvornom tekstu. Interpunkcija, razmaci i prijelomi redaka između riječi
ostaju sačuvani, a unutar istog odlomka ulaze u `mark` element.

## Sigurnost i prikaz

- Sav tekst rada, `sourceId`, napomena i opcije prolaze kroz
  `escapeHtml` (ampersand, manje, veće, navodnici) prije umetanja u HTML
  i u atribute. Test pokriva `script` i `img onerror` u tekstu i izvoru.
- Mobilni prikaz: jedan stupac, najviše 760 px, font sustava 17 px,
  visina retka 1.6, `overflow-wrap: anywhere`, bez tablica i fiksnih
  širina, pa nema horizontalnog skrolanja.
- Kontrast: tamni tekst na bijelom, označeni odlomak tamni tekst na
  svijetložutoj podlozi s tamnom podcrtanom linijom. Postoji i tamna
  shema preko `prefers-color-scheme` te stil za ispis.

## Ograničenja prototipa

- `Report` nosi samo `sourceId`, pa izvještaj ne prikazuje naslov, autora
  ni poveznicu izvora. Za produkciju izvor treba metapodatke.
- Postotak se preuzima iz `Report.similarityPercent`, ne računa se ponovno.
- Očitovanje studenta je statično mjesto za pisanje ili ispis. Ništa se
  ne sprema i ne šalje.
- Ako se `Report` ne odnosi na isti tekst koji se prikazuje, oznake se
  režu na duljinu teksta, ali sadržaj tada nema smisla. Pozivatelj mora
  proslijediti tekst koji je provjeren.

## Pokretanje

```sh
node --test test/*.test.ts
```

Primjer se ponovno generira pozivom `generirajIzvjestajHtml` nad
izvještajem iz `MemoryIndex.check` za testni tekst i zapisom rezultata
u `docs/primjer-izvjestaja.html`.
