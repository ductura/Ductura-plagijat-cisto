# Agent koji traži izvore i pamti ih

Stanje: radi izvan produkcije. Kod je u `src/agent/`, naredba je `npm run agent -- rad.docx`. Isti agent radi i u aplikaciji, vidi „Izvori s interneta” u `docs/28-servis-i-demo.md`.

## Kako radi

1. **Podjela.** Rad se bez popisa literature dijeli na odlomke od 30 do 80 riječi.
2. **Pamćenje.** Otisci cijelog rada uspoređuju se sa svim stranicama koje su agenti ikad otvorili. To ne traži mrežu ni model.
3. **Izravna pretraga, bez modela.** Skripta pita javna sučelja, redom od najjeftinijeg:
   - **OpenAIRE** (besplatno, bez ključa, do 7200 upita na sat): sažeci iz Hrčka, CROSBI-ja, Dabra i stranih repozitorija. Upit čine četiri najdulje riječi odlomka, pa prežive preslagivanje rečenice. Sažetak stiže s odgovorom, a stranica se otvara samo kad se tekst podudara.
   - **OpenAlex**: puni tekst dijela radova u otvorenom pristupu. Vraća adrese, a članak se otvara na izvoru. Upit stoji 0,001 USD iz dnevne kvote, zato su najviše dva po odlomku.
   - **Narodne novine**, samo za odlomke pravnog jezika.
4. **Haiku.** Samo preostali odlomci idu modelu koji smišlja upite i pretražuje web. Od njega se uzimaju jedino adrese iz rezultata.
5. **Dokaz.** Svaku stranicu motor uspoređuje s cijelim radom. U izvještaj ulazi samo tekst koji je motor podudario, pa model ne može izmisliti izvor.

Agent se umnožava brojem (`--agenata 8`). Svi primjerci rade isto i uzimaju odlomke iz istog reda. Različite stranice otvaraju usporedno, isti host jedan po jedan uz robots.txt i pauzu od 5 sekundi, a istu adresu samo jednom. Granice upita, poziva modela i stranica vrijede za sve primjerke zajedno, a odlomci do kojih se nije stiglo broje se kao nepretraženi, ne kao čisti.

## Izvještaj

Naredba sprema `podaci/izvjestaj.html`: isti prikaz kao u aplikaciji (`docs/29-izvjestaj.md`), u jednoj datoteci koja se otvara bez mreže. Za svaki nalaz stoje odlomak rada (crveno), odlomak izvora s okolnim tekstom (također crveno) te adresa i datum čitanja.

- **Otvori izvor s crvenom oznakom** otvara stranicu ili PDF kako ih je agent pročitao, s crvenim riječima koje su jednake u radu. Web-stranica zadržava svoj izgled: stilovi i slike učitavaju se s izvorne adrese, a skripte, oglasi i okviri su uklonjeni. Na vrhu stoje adresa i datum čitanja. Kad se stranica promijeni ili nestane, tekst i oznake ostaju, ali slika i stilova tada možda nema. Ako HTML nije dostupan (propis iz pamćenja), kopija je samo tekst.
- **Otvori izvornu adresu** otvara živu stranicu. Ondje skoči na odlomak, ali boju oznake bira preglednik jer tuđu stranicu ne možemo mijenjati. PDF se otvara na pravoj stranici.

Kopije su u mapi `podaci/izvjestaj-izvori/` pokraj izvještaja, samo za stranice s nalazom. Nova provjera s istim nazivom izvještaja ih zamjenjuje. Izvještaj poslan bez te mape radi, ali gumb za kopiju tada nema što otvoriti. Kopije su tuđi tekst za vlastitu provjeru dokaza: ne ulaze u pamćenje, u zajedničku bazu ni u git. PDF sa skriptom ne sprema se kao PDF, nego kao tekst.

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

Prolazi uživo (`bench/agent-prolazi.ts`), izmišljeni radovi s umetnutim odlomcima:

| Prolaz | Nađeno | Lažnih | Novih upita | Otvoreno | Iz pamćenja | Trajanje |
|---|---|---|---|---|---|---|
| prvi | 3/6 | 0 | 47 | 43 | 0 | 616 s |
| isti rad ponovno | 3/6 | 0 | 0 | 0 | 43 | 1,7 s |
| novi rad, isti izvori | 3/3 | 0 | 33 | 2 | 11 | 244 s |

Uzorak je malen: pokazuje da pamćenje štedi vrijeme i upite, ne kolika je opća točnost.

## Granice

- Izravna pretraga šalje kratke dijelove teksta rada (do sedam riječi zaredom ili pet pojedinačnih) službama OpenAIRE, OpenAlex i Narodne novine. Za stvarne radove to mora pisati u obavijesti studentu i u ugovoru o obradi.
- Izravna pretraga ne pokriva obične web-stranice, blogove ni Wikipediju. Za njih i dalje treba model ili plaćena tražilica.
- Haiku još nije pokrenut kroz API jer nema ključa; provjeren je samo s lažnim odgovorima. Ručni krug s istim načinom pretrage opisan je u `docs/31-web-pretraga-mjerenje.md`.
- Pamćenje je za jedno računalo. Više poslužitelja tražilo bi postojeću PostgreSQL bazu.
- Parafraza i prijevod nalaze se samo ako ih pretraga nađe, a motor ovdje dokazuje jednake riječi.
- Upis u pamćenje jedan je po stranici i ide redom.

## Ugradnja u glavnu Ducturu

`src/servis/ugradnja.ts` je sučelje koje zove `Institution_server` (`server/external/similarity`): predaja teksta, stanje s izvještajem i preslika izvora s oznakom. Svaki zahtjev nosi zajedničku tajnu, a tekst se ne zapisuje u bazu servisa.

    PODUDARNOST_TAJNA=<najmanje 32 znaka> npm run ugradnja -- --primjeri

Bez `--web` ništa ne izlazi na internet. U Ducturi je provjera zadano isključena (odluka D-260: pravno mišljenje, procjena učinka i ugovor o obradi prije stvarnih radova).
