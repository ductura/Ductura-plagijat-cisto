# Početna provjera indeksa i izvora

[Plan svih deset faza i evidencija rezultata](https://github.com/ductura/Ductura-plagijat-cisto/issues/2) · [Koordinacija s Veritasom](https://github.com/ductura/Veritas/issues/1)

Ovi moduli rade izdvojeno. Ne mijenjaju izračun postotka ni postojeći API.

## Ponavljanje na Nodeu 24

Nakon `npm ci` pokrenuti `npm test`. Za `npm run test:baza` treba PostgreSQL s pgvectorom. Model se preuzima zasebno po uputama u docs/30.

```sh
node bench/opterecenje-lema.ts 10000
node bench/podudarnost-pilot.ts
node bench/podudarnost-pilot.ts --labse
```

Prva naredba mjeri samo BM25 u memoriji na sintetičkim odlomcima, uključujući učinak česte leme. Veće uzorke uvoditi postupno i bilježiti vršnu memoriju. Samo povećanje argumenta nije dokaz da milijun stvarnih radova stane u memoriju.

Druga mjeri postojeći leksički motor na sedam slučajeva. Treća uz lokalni LaBSE dodatno uspoređuje pet primjera s trima izvorima, izravno i nakon simulirane kvantizacije. Vrijeme leksičkog dijela ne uključuje pokretanje modela. Ti primjeri služe razvoju, ne ocjenjivanju pouzdanosti na stvarnim radovima.

## Granice podataka

- IndeksLema dobiva već analizirane leme i raspone UTF-16. ID vrijedi unutar jedne instance. Domaćin mora izdvojiti dopuštene dokumente prije izgradnje indeksa i odbaciti indeks nakon opoziva pristupa. Provjera naziva ustanove u modulu nije autorizacija. Za trajni rad slijede integracija CLASSLA-e, verzioniranje, brisanje i ponovna izgradnja.
- procitajVeritas čita javni inventory.jsonl prema izvozu ab99aaf6. Broj URL-ova nije broj različitih članaka. Novi format prekida uvoz. Tekst i privatni nalazi se ne preuzimaju. Kronologija prima samo unaprijed povezane zapise. Datumi ne dokazuju tko je preuzeo sadržaj.
- Za editor je dodan regresijski test API-ja pri vraćanju na doradu. Kad rad više nije predan, nastavnik ne može čitati prijašnji izvještaj ni pokrenuti novi. Studentu se nakon promjene teksta ne prikazuju stari položaji. Za stvarnu integraciju treba povezati stanje predaje sa serverom, testirati novu verziju i provjeriti oba prikaza na mobitelu.
