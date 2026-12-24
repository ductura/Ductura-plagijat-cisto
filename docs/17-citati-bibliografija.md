# Citati i bibliografija

Prototip izvan produkcije. Modul je `src/citati-bibliografija.ts`, testovi su `test/citati-bibliografija.test.ts`, mjerenje je `bench/mjerenje-citati-bibliografija.mjs`, rezultati su `bench/rezultati-citati-bibliografija.json`.

## Što provjerava

- Citat u tekstu bez stavke u popisu literature i stavku bez citata, u stilu autor godina i u brojčanom stilu.
- Nema popisa literature uz citate u tekstu i velik nesklad popisa i citata u cjelini.
- Godinu, autora i drugog autora koji se ne podudaraju između citata i stavke, slično prezime, dvosmislen citat istog autora i godine bez slova.
- Dug navod i blok-citat bez citata izvora u istom odlomku.
- Doslovan niz od najmanje 8 riječi iz dostavljenog izvornog teksta, s citatom ali bez navodnika, i bez citata izvora.
- Izvor prema dostavljenom katalogu: nije pronađen po DOI-ju ni naslovu, naslov ne odgovara, autor ne odgovara, godina se razlikuje za najmanje dvije godine, DOI ne odgovara naslovu.
- Oblik DOI-ja, dvostruku stavku, nepotpunu stavku, godinu u budućnosti i poveznicu bez https početka.
- Udio doslovnog citiranja iznad praga, zadano 15 posto tijela i najmanje 40 riječi navoda, i jedan navod dulji od 150 riječi.
- Sekundarno citiranje kao informaciju, ne kao nedostajuću stavku.

Svaki nalaz ima redak, isječak, razlog i prijedlog. Nema ocjene krivnje i nema AI postotka. Student vidi isti izvještaj kao nastavnik.

## Ulazi koje modul ne izmišlja

Katalog izvora i izvorni tekstovi dostavljaju se modulu. Katalog je rezultat provjere postojanja, na primjer odgovori Crossrefa i Dabra za stavke tog rada. Modul sam ne ide na mrežu. Ako katalog nije potpun za rad, opcija `katalogPotpun: false` gasi prijavu nepoznatog izvora i ostavlja samo podudaranja pronađenih. Bez dostavljenih izvornih tekstova doslovan odlomak bez navodnika ne može se vidjeti, vidi se samo navod bez izvora.

## Mjerenje 2026-12-16

Ogledni radovi sastavljeni za mjerenje, nisu pravi studentski radovi.

- Ispravnih radova: 12, lažnih nalaza: 0.
- Radova s namjernim greškama: 19, očekivanih nalaza: 34, uhvaćeno: 34, viška nalaza: 0.
- Svi testovi prototipa: 265 od 265.

Ispravni radovi pokrivaju stil autor godina, brojčani stil, narativne citate, organizaciju kao autora, mrežni i pravni izvor, blok-citat s izvorom, prezime bez dijakritike u citatu, godinu sa slovom, engleske izvore, prelomljene stavke i parafrazu dostavljenog izvora.

## Poštene granice

- Modul ne dokazuje da izvor ne postoji, samo da nije pronađen u dostavljenom katalogu. Knjige, pravni i domaći izvori mogu nedostajati u Crossrefu.
- Provjera ne zna podupire li citat tvrdnju uz koju stoji. To čita nastavnik.
- Prag udjela doslovnog citiranja ovisi o pravilima fakulteta i vrsti rada. Pravni i književni radovi legitimno citiraju više.
- Doslovan niz može biti standardna definicija ili propisana formulacija. Nalaz je poziv na provjeru, ne dokaz.
- Stil citiranja može biti propisan drugačije od pretpostavljenog. Prije pilota pragove i stil treba kalibrirati na pravim radovima istog kolegija.
- Fusnote i nadpisani brojevi citata nisu pokriveni. Rad samo s fusnotama ne dobiva lažne nalaze o necitiranim stavkama, ali se ni ne provjerava.
- Mjerenje je na oglednim radovima koje je sastavio isti autor kao i modul, pa je uhvaćenost gornja procjena, ne obećanje za prave radove.
