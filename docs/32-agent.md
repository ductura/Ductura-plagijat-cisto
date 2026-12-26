# Agent koji traži izvore i pamti ih

Stanje: radi izvan produkcije. Kod je u `src/agent/`, naredba je `npm run agent -- rad.docx`.

## Kako radi

1. **Podjela.** Rad se bez popisa literature dijeli na odlomke od 30 do 80 riječi.
2. **Pamćenje.** Otisci cijelog rada uspoređuju se sa svim stranicama koje su agenti ikad otvorili. To ne traži mrežu ni model.
3. **Izravna pretraga.** Skripta traži točne nizove riječi u tražilici samog izvora. Zasad su to Narodne novine, samo za odlomke pravnog jezika.
4. **Haiku.** Samo preostali odlomci idu modelu koji smišlja upite i pretražuje web. Od njega se uzimaju jedino adrese iz rezultata.
5. **Dokaz.** Svaku stranicu motor uspoređuje s cijelim radom. U izvještaj ulazi samo tekst koji je motor podudario, pa model ne može izmisliti izvor.

Agent se umnožava brojem (`--agenata 8`). Svi primjerci rade isto i uzimaju odlomke iz istog reda. Različite stranice otvaraju usporedno, isti host jedan po jedan uz robots.txt i pauzu od 5 sekundi, a istu adresu samo jednom. Granice upita, poziva modela i stranica vrijede za sve primjerke zajedno, a odlomci do kojih se nije stiglo broje se kao nepretraženi, ne kao čisti.

## Izvještaj

Naredba sprema `podaci/izvjestaj.html`: isti prikaz kao u aplikaciji (`docs/29-izvjestaj.md`), u jednoj datoteci bez mreže. Za svaki nalaz stoje odlomak rada (crveno), odlomak izvora s okolnim tekstom (žuto) te adresa i datum čitanja. **Otvori izvor na tom mjestu** skoči na odlomak na izvornoj stranici i preglednik ga ondje označi svojom bojom. Kod PDF-a otvara se samo datoteka. Ako se stranica u međuvremenu promijenila, odlomak iz izvještaja ostaje, a oznake na stranici nema.

## Što ostaje u pamćenju

Jedna SQLite datoteka, bez poslužitelja:

| Podatak | Zašto |
| --- | --- |
| adresa, kontrolni zbroj, broj riječi | prepoznaje nepromijenjenu stranicu |
| rijetki otisci, 32 bita svaki | nalaze svaki zajednički niz od 10 ili više riječi |
| kontrolni zbroj upita i nađene adrese, 30 dana | isti upit ne plaća se dvaput |
| cijeli tekst, stisnut | samo za Narodne novine |

Za ostale se stranice cijeli tekst ne čuva, nego se za dokaz ponovno otvore. Razlog je pravo autora na tuđi tekst (pravilo u `docs/27-uvoz-hrcak-dabar.md`). Mijenja se jednom postavkom, `smijeTekst`. O studentskom radu u pamćenju ne ostaje ništa čitljivo.

## Mjerenje

Prolazi uživo i veličina pamćenja mjere se skriptama `bench/agent-prolazi.ts` i `bench/agent-pamcenje.ts`; brojke se upisuju kad mjerenje završi.

## Granice

- Haiku još nije pokrenut kroz API jer nema ključa; provjeren je samo s lažnim odgovorima. Ručni krug s istim načinom pretrage opisan je u `docs/31-web-pretraga-mjerenje.md`.
- Pamćenje je za jedno računalo. Više poslužitelja tražilo bi postojeću PostgreSQL bazu.
- Parafraza i prijevod nalaze se samo ako ih pretraga nađe, a motor ovdje dokazuje jednake riječi.
- Upis u pamćenje jedan je po stranici i ide redom.
