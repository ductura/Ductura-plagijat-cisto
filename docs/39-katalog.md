# Deveti krug • jedan katalog za dvije sesije

Prva etapa traži 100.000 provjerenih cjelovitih radova na hrvatskom. Oni se ubrajaju u ukupan cilj od milijun stvarnih dokumenata. Rad broji samo jednom po normaliziranom otisku, uz ovlaštenu provjeru izvora, svih stranica, jezika tijela i dopuštene licence. Različiti otisci istog djela još traže povezivanje verzija i ručni pregled sličnih radova. Hrvatska afilijacija nije kriterij jezika.

## Podjela odgovornosti

[Veritas HR12](https://github.com/ductura/Veritas/blob/b7c26d34d3f7cc61ef6e3fd75893082cbef8fd5d/HR12.md) vodi prikupljanje, obnovu izvornih tekstova, otkrivanje sličnih verzija i pregled pristupa. [Kanal koordinacije](https://github.com/ductura/Veritas/issues/1#issuecomment-8168427333) bilježi granicu odgovornosti. Ductura provjerava ulaz u pretragu. Privatni statusi i nalazi Veritasa ostaju u njegovoj obradi. Bez drugog skupnog preuzimanja s istih izvora.

1. Hugging Face. Lokalni adapter analizirajFinePdfs čita zapis konfiguracije hrv_Latn. Provjerava oznake skraćenja, granice stranica i jezične signale u tijelu. Procjena jezika može zamijeniti bliske jezike, a prazne stranice mogu biti slike. Sintetički testovi. Nema nove kopije skupa.
2. Common Crawl. provjeriCcDokaz očekuje jedan raspakirani WARC zapis s neovisnim URL-om, brojem stranica i SHA-256 PDF-a. Provjerava duljine, skraćenja, sažetke i čitljivost. Oznaka tekstBezPrikaza zahtijeva pregled. Uspješna provjera ne potvrđuje autentičnost arhive ili licencu. Testirani su lokalni PDF-ovi u sintetičkim omotima.
3. OpenAlex i Crossref. Pokrenuti `node bench/doi-provjera.ts`. Mali mrežni pokus na četiri javna DOI-ja. Neslaganja naslova, godine, DOI-ja, vrste ili oznaka povlačenja idu na pregled. Podnaslov može biti zapisan u različitim poljima.
4. Veritas. Javna snimka inventory.jsonl i zaseban manifest ulaze u tablicu katalog. Provjera otiska dokazuje dosljednost para datoteka. Podrijetlo snimke provjeriti prema odabranoj reviziji. Zamjena kataloga ne opoziva izdanja. Opoziv izvora je zasebna radnja.

## Pokretanje

Node 24, Poppler i pristup izdavaču zbornika iz [sedmog kruga](37-hrvatski-radovi.md). U odabranoj reviziji Veritasa pokrenuti `python3 bridge_metadata.py > inventory.manifest.json`. U Ducturi izvan javne mape odabrati novu putanju. Pretpostavka je da VERITAS i PRIVATNO pokazuju na lokalne mape s odgovarajućim ovlastima.

```sh
umask 077
node bench/katalog.ts "$VERITAS/data/inventory.jsonl" "$VERITAS/inventory.manifest.json" "$PRIVATNO/katalog.sqlite"
node bench/kapacitet-kataloga.ts
```

Prva naredba objavljuje isključivo novu lokalnu datoteku nakon uspješnog završetka. U pokusu je provjerena snimka 0535e1c38148d5ad53971aec24bd96851e71b9418cefbe36ca9f378049a0749e. Samostalno daje 3.208 bibliografskih zapisa i nula odobrenih izdanja. Zasebna obrada 65 ranije poznatih radova zbornika HAZU daje 65 jedinstvenih tekstova i 1.662 stranice. Ponovljen upis daje isti broj. Tekstovi nisu spremljeni u SQLite. Pogled jedinstveni izostavlja proturječne oznake jezika istog otiska.

Uvoz je interni postupak iz pouzdanih izvora. Tri provjere kandidata ne mogu samostalno odobriti upis. Za zbornik se odobrenje temelji na poznatom otisku izdanja, sadržaju, provjeri jezika, čitljivosti i licenci izdavača. Nepoznat izvor ili promjena šalju se na pregled. Opoziv se odnosi na kanonsku adresu u istoj bazi. Pri novoj izgradnji nužno je prenijeti opozive prije uključivanja u servis. Ovaj pokus nije povezan sa servisom.

## Prostor i idući koraci

Druga naredba mjeri samo kapacitet evidencije u privremenoj bazi. Milijun sintetičkih redaka u paketima od 5.000, od toga 100.000 s oznakom hr, zauzelo je 357.384.192 bajta. Upis 18,67 s, brojanje 0,39 s. Nema teksta, vektora, PDF-ova ili pretraživanja. Mjerenje nije napredak u prikupljanju.

Za širenje se predlaže jedna privatna objektna pohrana dopuštenih izvornika po otisku, PostgreSQL za izvore, dozvole, verzije i opozive te obnovljivi indeksi po ustanovi. Prije prijenosa utvrditi vlasnika prostora, cijenu, rok čuvanja, prava, kopije i brisanje. Primjer veličine pri prosjeku od 2 MB po PDF-u iznosi 200 GB za prvu etapu i 2 TB za milijun, bez indeksa i kopija. Nema otvorenog plaćenog spremnika ni prijenosa u produkciju.

Slijedi provjereni izvoz odobrenih izdanja s dokazima, obrada opoziva kroz obnovu indeksa i mjerenje na 1.000, 10.000 i 100.000 stvarnih hrvatskih radova prije širenja na druge jezike. GitHub sadrži kod, testove i javne zbirne rezultate.
