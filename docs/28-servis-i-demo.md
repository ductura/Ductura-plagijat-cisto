# Servis i lokalni demo (korak 9)

Pokretanje: `npm ci`, zatim `npm run demo` i http://127.0.0.1:4173. Potreban je instaliran Postgres s proširenjem `pgvector`. Za sličnost po značenju prije toga jednom pokrenite `npm run model`; bez toga ostatak radi, a izvještaj kaže da taj dio nije proveden. Demo stvara privremenu bazu i briše je pri gašenju. Učitani rad ostaje u memoriji računala.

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

## Izvori s interneta

- Radnik uz zbirku pokreće i agenta (`docs/32-agent.md`), ako mu onaj tko ugrađuje servis preda pretragu (`WebPretraga` u `pokreniRadnika`) i mjesto za kopije (`webKopije` u `domacin.ts`). Bez toga izvještaj piše „Internet nije pretražen”. U demou se uključuje naredbom `npm run demo -- --web`; s `ANTHROPIC_API_KEY` pretražuje i Haiku, koji se plaća.
- **Dijelovi rada tada idu vanjskim tražilicama.** Zato je pretraga izričita postavka i zadano je isključena. Prije uključivanja u ustanovi treba o tome obavijestiti studente.
- Pronađene stranice i izvori iz zbirke računaju se zajedno, pa se ista riječ ne broji dvaput. Isključenje web-izvora ne pokreće novu pretragu.
- **Otvori izvor s crvenom oznakom** otvara pročitanu stranicu ili PDF. Tuđi HTML nema skripte, a zaglavlje `sandbox` odvaja ga od prijave i podataka aplikacije. Vidi ga samo tko vidi izvještaj.
- Kopije stranica čuva aplikacija uz rad i mora ih brisati s njim i istekom roka. U bazi podudarnosti ostaju samo adresa, vrijeme čitanja i kontrolni zbroj, bez promjene sheme.
- Pretraga traje najviše 8 minuta u demou. Ono do čega se ne stigne piše kao nepretraženo. Izvještaj zato dolazi u dva koraka.

### Izvještaj u dva koraka

1. **Prvi rezultat:** usporedba sa zbirkom, pa odmah zatim s tekstom stranica iz pamćenja agenta, bez mreže. Samo stranice bez spremljenog teksta otvaraju se ponovno, najviše 30 sekundi. Uz postotak piše „Pretraga interneta još traje”, da se nepotpun rezultat ne čita kao konačan.
2. **Konačni izvještaj:** nakon pretrage interneta zamjenjuje prvi, a stranica se dopunjava sama. Usporedba po značenju računa se tek ovdje.

- Radnik prvi rezultat sprema funkcijom `podudarnost.produlji_posao` (`db/004-prvi-rezultat.sql`), a svake minute javlja da još radi. Posao zastalog radnika drugi zato preuzima nakon 5 minuta, a ne nakon 20.
- Jedan proces istodobno vodi do osam provjera, pa rad koji čeka internet ne zadržava prvi rezultat drugih. Sama pretraga i dalje ide jedan po jedan rad, a pauza po poslužitelju vrijedi za sve zajedno.
- Dok pretraga traje, izvor se ne može isključiti (409), jer bi to pretragu prekinulo.
- Ako pretraga stane, ostaje ono što je već nađeno, uz „Internet nije pretražen”. Sljedeći izračun predanog rada traži ponovno.

## Otvoreno

- Obavijest studentu da se predani rad koristi za usporedbu mora postojati u aplikaciji prije uključivanja.
