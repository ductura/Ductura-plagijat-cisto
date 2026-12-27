# Plan: svi izvori

Faze posla i zadaci su u [docs/36](36-plan-po-fazama.md).

Stanje 27. 12. 2026. Cilj je imati svaki izvor iz kojeg hrvatski student može prepisati. Veličine s oznakom ~ su procjene iz uzoraka, ostale su očitane na izvoru.

## Kratko

- Skidanje je kod svih zbirki u fazama 1 do 4 besplatno. Košta **prostor**, ne podaci.
- Faze 1 i 2 stanu u besplatnih 100 GB. Faze 3 i 4 traže oko 300 GB više.
- „Sav internet” se ne sprema (samo engleski PDF-ovi imaju 2.480 GB). Njega agent pretražuje uživo i sprema ono što otvori.

## Kako je složeno

1. **Arhiva** (`src/zbirke/ormar.ts`): svaka zbirka podijeljena je na dijelove. Dio ima stisnute tekstove, mjesto svakog dokumenta i indeks. Prekinut uvoz ponavlja samo nedovršen dio.
2. **Indeks** (`src/zbirke/indeks.ts`): oko trećine ukupne veličine. Traži i izmijenjen tekst. Ne treba poslužitelj baze.
3. **Pretraga**: indeks stoji na računalu koje provjerava, a tekst se dohvaća samo za predložene izvore.
4. **Uvoz**: `node alati/uvezi-zbirku.ts <ime> <mapa>`.

## Faza 1: hrvatska jezgra (u tijeku)

| Izvor | Što daje | U bazi |
|---|---|---|
| ZNANJE | cijeli radovi iz Dabra, 1,2 mlrd. riječi | 3,4 GB, uvezeno |
| FinePDFs, hrvatski | 1,4 mil. PDF-ova | ~11 GB |
| FineWeb-2, hrvatski | 6,2 mil. stranica | ~19 GB |
| CLASSLA-web.hr 2.0 | 5,9 mil. stranica, 3 mlrd. riječi | ~9 GB |

## Faza 2: ostatak hrvatskog (u redu iza faze 1)

| Izvor | Što daje | U bazi |
|---|---|---|
| hrWaC 2.1 | stranice iz 2011. i 2014., i one kojih više nema | ~4 GB |
| HPLT 3.0, razredi 8 do 10 | bolji dio; u uzorku 4 do 6 % adresa već je u CLASSLA-i | ~34 GB |
| Hrvatska Wikipedija | svi članci osim klica | ispod 1 GB |
| Hrčak | cijeli članci; skuplja se preko službenog sučelja, uz razmak među zahtjevima | raste |
| Dabar | sažeci novih radova; cijeli tekst samo uz dogovor s ustanovama | raste |
| .hr stranice | ono što skupljač obiđe | raste |

HPLT razredi 5 do 7 (16,5 GB) ostaju za kraj: kraći su i lošiji.

## Faza 3: regija

Student može preuzeti srpski ili bosanski tekst i prilagoditi ga. Prije uvoza trebaju dvije stvari, inače indeks takav tekst ne bi našao:

1. pretvaranje ćirilice u latinicu
2. ujednačavanje ekavice i ijekavice te čestih parova riječi (hiljada/tisuća, opština/općina)

| Izvor | Veličina na izvoru |
|---|---|
| ZNANJE: srpski (NARDUS i drugi) i crnogorski | 6,8 GB |
| ZNANJE: slovenski radovi | 16,2 GB |
| FinePDFs: bosanski, srpski, slovenski, makedonski | 44,6 GB |
| FineWeb-2: bosanski, srpski, slovenski, makedonski | 62,6 GB |
| HPLT 3.0: bosanski i srpski (ćirilica) | 63,3 GB |
| Wikipedije sr, sh, bs | 1,1 GB |

Redoslijed: prvo srpski radovi, zatim bosanski i srpski PDF-ovi, pa stranice.

## Faza 4: svjetska znanost

Ima smisla tek kad provjera prepoznaje prijevod s engleskog. Dotad hvata samo engleski tekst.

| Izvor | Što daje | Veličina na izvoru |
|---|---|---|
| PubMed Central, otvoreni dio (Common Pile) | biomedicina | 50 GB |
| peS2o, otvoreni dio (Common Pile) | radovi iz svih područja | 62 GB |
| arXiv, otvoreni dio (Common Pile) | prirodne znanosti | 9 GB |
| DOAB (Common Pile) | otvorene akademske knjige | 13 GB |
| PLOS | svi članci | 9,7 GB |
| Engleska Wikipedija | | 11,6 GB |
| Europe PMC, eLife | uglavnom isto što i PubMed Central; uzeti samo razliku | |
| CORE | cijeli radovi iz repozitorija svijeta | treba registracija; uvjeti nisu provjereni |

## Prijevodi: građa, ne izvori

OPUS (engleski i hrvatski, 11,7 GB) i DGT (prijevodi EU-a) su parovi rečenica. Služe za učenje i mjerenje prepoznavanja prijevoda. `finetranslations` za hrvatski (95 GB) isto. ParlaMint daje saborske govore i može u fazu 2 kad se provjeri oblik.

## Podaci o radovima: za provjeru literature

OpenAlex, Crossref, DOAJ, OpenAIRE (389 GB), Unpaywall, OAPEN i Semantic Scholar daju naslove, autore i poveznice, a ne tekst. Pitaju se po potrebi i ne spremaju se cijeli. Iznimke:

- **OpenAlex**: 208.393 otvorena hrvatska rada. Skupljač uzima njihove otvorene kopije.
- **OAPEN**: u popisu od 53.383 knjige samo je 9 hrvatskih.
- **DOAJ**: potpuni izvoz daje se na zahtjev.
- **Semantic Scholar**: dio podataka je samo za nekomercijalnu uporabu.

## Ono što se ne može skinuti

| Izvor | Jedini put |
|---|---|
| Predani studentski radovi | ugovor s fakultetom, fakultet puni svoju arhivu |
| Radovi iza prijave u Dabru | dogovor s ustanovom |
| Knjige i časopisi uz pretplatu | licenca izdavača |
| Stranice sa seminarima iza plaćanja | ne zaobilazi se |
| Tekst koji napiše AI | nema izvora za usporedbu |

## Koliko košta imati sve

| Opseg | Prostor u bazi | Cijena |
|---|---|---|
| Faze 1 i 2 | ~85 GB | 0 |
| Faza 3, samo indeks i adrese | ~50 GB više | 0 samo ako se i dijelu faza 1 i 2 makne tekst |
| Faze 1 do 4, sve s tekstom | ~400 GB | Hugging Face PRO 9 $ mjesečno ili vlastiti disk |
| Sav engleski web i PDF-ovi | tisuće GB | ne isplati se, za to služi pretraga uživo |

Tekst se smije maknuti kad je zbirka javna i može se ponovno dohvatiti. Tada u arhivi ostaju indeks i adresa.

Više nije uvijek bolje. Ista stranica u četiri zbirke zauzme mjesto drugom izvoru u izvještaju, a slučajnih sličnosti ima više. Zato svaka nova zbirka prolazi isto mjerenje: nađeni izvori, lažne dojave i vrijeme.

## Zašto bez OpenSearcha i dodatnih servera

OpenSearch je dobra tražilica za riječi i pojmove. Nama treba uže: koji dokumenti dijele iste nizove riječi s radom. Za to imamo vlastiti indeks u običnim datotekama.

| | Naš indeks | OpenSearch |
|---|---|---|
| Rad u mirovanju | ništa ne radi, datoteke stoje na disku | poslužitelj radi stalno, i kad nitko ne provjerava |
| Memorija | ispod 0,5 GB pri 462.269 dokumenata (mjereno) | više GB već za malu zbirku (procjena) |
| Prostor | oko 0,9 bajta po riječi (mjereno) | znatno više, jer sprema riječi, položaje i tekst (procjena) |
| Izmijenjen tekst | traži po korijenima, kao i motor | traži posebno podešavanje za hrvatski |
| Konačni nalaz | daje motor | opet daje naš motor |

Dodatni serveri sada bi samo stajali: jedna provjera radi na jednom računalu, a uvoz je jednokratan posao. OpenSearch ne bi popravio ni ono što nas je kočilo, prepoznavanje izmijenjenog teksta, jer je to posao motora.

Odluka se ponovno otvara kad se dogodi nešto od ovoga:

- **Više provjera odjednom** nego što jedno računalo obradi: prvo jedan server, zatim drugi s istom kopijom indeksa.
- **Indeks ne stane na jedan disk** ili traženje kandidata traje dulje od 5 sekundi.
- **Korisnici trebaju pretragu po riječima i pojmovima**, npr. „nađi radove o decentralizaciji” u Katedri. Tada je OpenSearch ili lakši Tantivy dobar izbor, uz naš indeks, a ne umjesto njega.

## Što uzimamo iz prijedloga od 27. 12.

| Prijedlog | Odluka |
|---|---|
| Jedna arhiva i jedan indeks za Ducturu i Katedru | da |
| Zstandard | već se koristi |
| MinHash ili SimHash | da, za ponovljene stranice među zbirkama |
| OPUS (hrvatski i engleski parovi) | da, za prepoznavanje prijevoda |
| PubMed Central, arXiv, Europe PMC | da, prvi u fazi 4 |
| OpenAlex, DOAJ | da, za literaturu i pronalaženje radova |
| CORE, Zenodo | tek nakon provjere uvjeta |
| Cijeli Common Crawl i FineWeb | ne sprema se, pokriva ih pretraga uživo |
| DuckDB, DataTrove | po potrebi, za jednokratnu obradu |
| Spark, Ray, Airflow, ClickHouse, Quickwit, Vespa | zasad ne |

## Prava

Slobodna licenca zbirke ne pokriva pojedine radove u njoj. U uzorku ZNANJA 768 od 888 radova nosi oznaku „In copyright”. Baza je privatna i za internu probu. Prije prodaje treba pravno mišljenje o članku 188. ZAPSP-a, postupak za uklanjanje na zahtjev i oznaka prava uz svaki izvor.

## Redoslijed posla

1. Dovršiti faze 1 i 2 (uvoz teče).
2. Spojiti novi indeks s provjerom, uz dohvat teksta iz privatne arhive. **Napravljeno 27. 12.**
3. Bolje prepoznati izmijenjen tekst. **Napravljeno 27. 12.**, mjere su u docs/22.
4. Ubrzati provjeru: usporedba na više jezgri. **Napravljeno 27. 12.**
5. Ukloniti ponovljene stranice među zbirkama i izmjeriti pretragu na svemu zajedno.
6. Ćirilica i ekavica, zatim faza 3.
7. Prepoznavanje prijevoda uz OPUS, zatim faza 4.
8. Usporedba s Turnitinom na istih 20 radova, uz pristanak autora.
