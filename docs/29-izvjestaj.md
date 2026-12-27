# Izvještaj (korak 10)

Izvještaj se otvara u novoj kartici. Uz rub je traka svih mjesta, zatim rad na bijelom listu, a desno su izvori ili usporedba dvaju odlomaka. Pokretanje: `npm run demo`.

![Izvještaj, tamna ljuska](slike/izvjestaj-tamno.png)

Svijetli prikaz: [slika](slike/izvjestaj-svijetlo.png). Mobitel: [slika](slike/izvjestaj-mobitel.png). Svi tekstovi i izvori na slikama su izmišljeni. Slike su starije: oznaka u izvoru na njima je žuta, a sada je crvena.

## Što radi

- Klik na odlomak u radu, u popisu ili na traci otvara usporedbu: odlomak rada i odlomak izvora, oba crveno. U oba su označene samo jednake riječi, a zamijenjena riječ nije. **Prethodno** i **Sljedeće** idu redom kojim odlomci stoje u radu, a **Pokaži u radu** vraća na tekst. Sve osim trake radi i tipkovnicom.
- Desno su tri dijela: **Izvori**, **Vrste** (filtar) i **Nije uspoređeno**. Na užem zaslonu gumbi **Rad** i **Izvori** mijenjaju pogled.
- Broj na rubu lista je broj izvora. Podcrtane su samo jednake riječi; promijenjena riječ u odlomku nije podcrtana.
- Jednake riječi koje ulaze u postotak **crvene** su (odluka vlasnika 24. 12. 2026.). Uredan citat s navodom i sličnost po značenju nisu crveni. Kategorije se i dalje razlikuju crtom i nazivom, pa boja nije jedini znak. Riječi ostaju neutralne: „podudarnost”, bez zaključka o radu. Filtar mijenja prikaz, ne postotak.
- **Otvori originalni PDF** otvara izvor u novoj kartici, na stranici s odlomkom. Podudarne riječi označene su **crveno** (zamijenjena riječ nije, a kod sličnosti po značenju označen je cijeli odlomak), preko izvorne stranice, koja ostaje ista. Vrijedi samo za javne izvore sa slobodnom licencom čiji PDF imamo. Kod zadane literature i drugih studentskih radova vidi se, kao i dosad, samo odlomak. PDF koji sadrži skriptu ne otvara se; ostaju odlomak i poveznica. Ako je tekst izvora zamijenjen nakon upisa u zbirku, ne prikazuju se ni odlomak ni PDF, jer bi oznake pale na krivo mjesto.
- Nastavnik može isključiti izvor uz razlog. Slijedi novi izračun, a oba postotka i razlog vide i student i nastavnik.
- **Izvezi PDF** otvara ispis preglednika, gdje se odabire „Spremi kao PDF”. PDF uvijek sadrži sve kategorije i ima mjesto za očitovanje studenta.
- Skenirana datoteka piše „Rad nije provjeren”, bez postotka.

## Vizualni izvor

Boje su iz Ducturina sustava dizajna (papir i grafit), a pismo je Literata iz aplikacije. Raspored slijedi skicu koju je vlasnik potvrdio 24. 12. 2026..

## Provjereno u Chromiumu

Širine 1440, 400 i 320 px, obje teme, tipkovnica, axe (WCAG 2.1 A i AA) bez nalaza, ispis, uloge studenta i nastavnika, isključenje i vraćanje izvora, DOCX, PDF, sken i datoteka s HTML oznakama.

## Uklonjeno

`src/izvjestaj.ts` i `src/izvjestaj-nastavnik.ts` davali su zaključak „Treba pogledati”, prag i boje dobro ili loše. To se protivi granicama naloga i Rječniku. Njihove testove zamjenjuju:

| Prije | Sada |
|---|---|
| postotak i izvori, prazan izvještaj | `test-baza/servis.test.ts`, `test/prikaz.test.ts` |
| oznaka odlomka i broj izvora | `test/prikaz.test.ts` |
| opasan tekst (XSS) | `test/prikaz.test.ts` |
| zaključak i zastavica | nema zamjene; ponašanje je zabranjeno |
| udjeli po izvoru | `test/udjeli-izvora.test.ts`, isti test |
