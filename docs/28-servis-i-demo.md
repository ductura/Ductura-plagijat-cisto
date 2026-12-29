# Servis i lokalni demo (korak 9)

Pokretanje: `npm ci`, zatim `npm run demo` i http://127.0.0.1:4173. Potreban je instaliran Postgres s proširenjem `pgvector`. Sličnost po značenju zadano je isključena: uključuje se izričito s `ZNACENJE=1 npm run demo`, nakon što se model jednom preuzme s `npm run model` (licenca i komercijalna provjera: docs/30-znacenje.md). Bez toga ostatak radi, a izvještaj kaže da taj dio nije proveden. Demo stvara privremenu bazu i briše je pri gašenju. Učitani rad ostaje u memoriji računala, najviše 50 radova i 200 MB ukupno, najviše 20 učitavanja u minuti po osobi.

## API

Sve putanje počinju s `/api/v1/podudarnost`.

| Zahtjev | Što radi | Tko smije |
|---|---|---|
| `POST /provjere` `{radId}` | stavlja rad u red i vraća `id` | autor; nastavnik tek nakon predaje |
| `GET /provjere/:id` | stanje i izvještaj | autor; nastavnik samo provjeru predanog rada |
| `POST /provjere/:id/iskljucenja` `{izvor, razlog}` | isključuje izvor i pokreće novi izračun | nastavnik |
| `DELETE /provjere/:id/iskljucenja/:izvor` | vraća izvor | nastavnik |

Nepostojeća provjera i provjera bez prava pristupa daju isti odgovor 404.

## Kako radi

- **Prijavu i pristup daje aplikacija** u koju se servis ugrađuje (`src/servis/domacin.ts`). Servis nema svoju prijavu. Demo ima dvije izmišljene osobe i radi samo na ovom računalu.
- **Tekst se ne sprema.** Izvještaj u bazi ima samo položaje i brojeve. Tekst rada i podudarni odlomak dohvaćaju se pri prikazu. Ako se rad u međuvremenu promijenio, odlomci se ne označavaju u krivom tekstu.
- **Drugi rad:** vidi se samo podudarni odlomak, kolegij i akademska godina. Oznaka izvora vrijedi unutar jednog izvještaja.
- **Isključenje izvora je novi izračun, ne oduzimanje.** Ispod isključenog izvora može ostati drugi. Izvještaj čuva postotak prije isključenja, razlog i vrijeme.
- **Ukupan broj provjera nije ograničen, ali isti rad ide najviše jednom u 5 minuta** (12 puta na sat; odluka vlasnika, 24. 12. 2026.). Prerani zahtjev dobiva 429 i broj sekunda do sljedećeg, a zadnji izvještaj ostaje vidljiv. Svaka nova provjera čita trenutačni tekst i staje na kraj reda. Čuva se samo zadnji izvještaj.
- **Zadnji izračun ostaje vidljiv** kad se tekst promijeni, dok nova provjera čeka i kad ne uspije: postotak, izvori i vrijeme, uz napomenu da vrijede za tada provjerenu inačicu. Odlomci se tada ne prikazuju.
- **Neuspjela provjera je kvar servisa** i ne troši razmak: smije se ponoviti odmah. Nakon druge zaredom razmak opet vrijedi, da se ponavljanje ne može iskoristiti.
- Predani rad se više ne mijenja, pa se njegova gotova provjera ne ponavlja.
- **Jedna osoba otvara izvještaje jedan po jedan.** Prikaz čita datoteku rada i datoteke izvora, a cijeli servis istodobno čita najviše dvije. Bez ovoga bi jedna osoba s puno otvorenih stranica zaustavila ostale. Istodobno su najviše četiri otvaranja, zajedno s onim koje se izvodi, a peto dobiva 429 i stranica pokušava ponovno sama. Granica vrijedi po procesu servisa.
- **Red čekanja je u Postgresu.** Više radnika može raditi usporedno, zastali posao preuzima drugi, a nakon trećeg neuspjeha posao staje.
- **Predani rad ulazi u zbirku** nakon provjere, samo ako je ustanova to uključila i odredila rok čuvanja.
- **Brisanje rada** briše i njegove izvještaje, i kad rad nije u zbirci. Ako se rad obriše dok provjera traje, ne vraća se u zbirku.

## Granice zahtjeva

- Tijelo API zahtjeva najviše 4.096 bajtova; čita se do granice, ne cijelo u memoriju prije provjere. Preko granice odgovor je 413.
- Isključenje i vraćanje izvora najviše 30 puta u minuti po osobi (svako pokreće novi izračun); preko toga 429 s `retry-after`. Granica vrijedi po procesu servisa, kao i granica otvaranja.
- Sva otvaranja izvještaja zajedno najviše 64 istodobno i u redu; preko toga 429.
- Odgovori nose `cache-control: no-store`, `x-content-type-options: nosniff` i `referrer-policy: no-referrer`. Prijavu, TLS i zaštitu na razini cijelog sustava daje aplikacija u koju se servis ugrađuje; ovdje ih nema.

## Otvoreno

- Obavijest studentu da se predani rad koristi za usporedbu mora postojati u aplikaciji prije uključivanja.
