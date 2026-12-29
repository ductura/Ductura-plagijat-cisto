# Parafraza i prijevod u proizvodu (korak 12)

Vlasnik je uvođenje odobrio 24. 12. 2026. Istraživanje koje je prethodilo je u `docs/24`.

## Što radi

- Svaka rečenica rada koju nije pokrilo podudaranje riječi uspoređuje se po značenju s javnim izvorima, zadanom literaturom i predanim radovima iste ustanove, i kad je izvor na drugom jeziku.
- U izvještaju je to zaseban popis „Moguća sličnost po značenju”. **Ne ulazi u postotak** i nema broj blizine.
- Uz rečenicu piše ima li navod izvora i vidi se odlomak izvora.
- Nastavnik izvor može isključiti kao i svaki drugi.
- Bez modela, uz njegov kvar ili kad nijedan izvor nema vektore, piše „Usporedba po značenju nije provedena”. Ostatak provjere radi.

## Pokretanje

Model je LaBSE. Radi na istom računalu, bez plaćene usluge, a tekst nikamo ne odlazi.

**Zadano je isključen.** Sama prisutnost datoteka modela ne uključuje ga;
uključuje se izričito varijablom `ZNACENJE=1`.

```
npm run model          # jednom, 1,9 GB, uz provjeru otiska datoteka
ZNACENJE=1 npm run demo
```

**Licenca, otvorena stavka prije komercijalne uporabe.** Kartica modela
`sentence-transformers/LaBSE` navodi Apache-2.0. Prije prodaje treba
provjeriti i zapisati, za točnu reviziju koja se isporučuje
(`src/model-labse.ts`): tekst licence i obavijesti uz model, licence
ovisnosti (`@huggingface/transformers`, onnxruntime i njihove ovisnosti),
smije li se model isporučivati uz proizvod ili ga korisnik mora preuzeti
sam, i treba li uz proizvod ići tekst licence. Dok to nije zapisano,
usporedba po značenju ne ide u komercijalnu ponudu. Prag 0,80 izmjeren je na
malom dev skupu niže i nije validiran na pravim radovima ustanove.

Postgres treba proširenje `pgvector` (paket `postgresql-16-pgvector`).

## Mjerenje

Cijeli put proizvoda i stvarna baza, dev dio mjernog skupa, uz 15 članaka s Hrčka kao smetnju:

| Prag | Parafraza | Prijevod | Lažne oznake | Rečenice u stvarnim člancima |
|---|---|---|---|---|
| 0,76 | 17/17 | 14/14 | 2/77 | 28 od 2422 |
| 0,78 | 17/17 | 14/14 | 1/77 | 16 od 2422 |
| **0,80** | **17/17** | **14/14** | **1/77** | **3 od 2422** |
| 0,82 | 16/17 | 13/14 | 0/77 | 0 od 2422 |

Zadnji stupac: svaki članak uspoređen je s ostalima, bez poznatog preuzimanja. Uz prag 0,80 oznaku imaju 3 od 15 članaka.

**Što je veća zbirka otkrila.** Prva verzija označila je 294 od 2736 rečenica stvarnih članaka, iako je na umjetnom skupu izgledala dobro. Uzrok su bila zaglavlja stranica, naslovi i bibliografski navodi. Zato je ispravljeno:

- čitač PDF-a prepoznaje zaglavlje po položaju na stranici, što pomaže i podudaranju riječi
- naslovi i navodi djela ne uspoređuju se po značenju
- prag je podignut s 0,76 na 0,80

**Drugi uzorak.** Šest članaka iz drugih časopisa provjereno je tek nakon odabira praga. Prvo je označeno 7 od 917 rečenica, od toga 6 naslova iz popisa literature. Nakon što su i ti naslovi izuzeti, oznaka je 0 od 838. Taj broj zato više nije potpuno neovisan. Uzorci su mali: 21 članak ukupno.

Test dio skupa nije ponovno pokretan jer je po nalogu smio samo jednom. Zato **za parafrazu i prijevod nema završne potvrde na neviđenim primjerima**.

## Brzina i prostor

- 17 ms po rečenici na procesoru; rad od 400 rečenica oko 7 sekunda.
- Oko 8 MB na 1000 rečenica izvora. Traženje za 400 rečenica u zbirci od 20.000 traje 0,6 s (nasumični vektori).
- Rad s više od 8000 rečenica javlja da ova usporedba nije provedena.

## Literatura i radovi drugih studenata (korak 13)

Vlasnik je to odobrio 24. 12. 2026.. Time se proširuje ranije pravilo, koje je dopuštalo samo otiske. Istog je dana odobrio i da ova usporedba sama traži u svim izvorima, i na drugom jeziku, uključujući Hrčak i Dabar. Dotad je bila dopuštena kao drugi stupanj nad doslovnim kandidatima, a za prijevod i kao prvi stupanj nad zadanom literaturom. Izvori s weba nisu obuhvaćeni.

- Rad se ne uspoređuje sam sa sobom ni sa svojim verzijama. Raniji rad istog studenta označen je kao vlastiti.
- O drugom radu vide se samo ta rečenica, kolegij i akademska godina.
- Drugi rad ulazi samo ako je ustanova uključila usporedbu radova i odredila rok čuvanja. Druga ustanova ne vidi ništa.
- Vektori se brišu s radom.
- Rečenice iz predloška zadatka i ustaljene rečenice ne uspoređuju se i ne spremaju.

**Za pravno mišljenje i DPIA-u:** vektor nije otisak s ključem. Tko dođe do baze, iz njega može naslutiti dio smisla rečenice. Produkcija i dalje čeka te dokumente.

| Mjereno na dev dijelu, prag 0,80 | Rezultat |
|---|---|
| parafraza i prijevod iz zadane literature | 17/17 i 14/14, lažnih 1/77 |
| uredni radovi kolega s lažnom oznakom, prije | 5 od 33 |
| uredni radovi kolega s lažnom oznakom, sada | 1 od 33 |

Svih pet lažnih oznaka bile su inačice rečenice „Potrebna su daljnja istraživanja”. Popis ustaljenih rečenica nadopunjen je upravo zbog tog nalaza, pa brojka „sada” nije neovisna potvrda. Preostala oznaka je iste vrste. Tekstovi u skupu su kratki; na dugim radovima iste teme oznaka može biti više. To se bez stvarnih radova ne može izmjeriti.

## Granice

- Prije rada s više ustanova u istoj bazi treba `pgvector` 0.8 ili noviji. Starija inačica prvo nađe najbliže rečenice, a tek zatim ukloni tuđe, pa bi mogla propustiti vlastitu.

- Jako preoblikovana rečenica se ne nađe.
- Rečenica koja spaja misli iz dvaju izvora pokazuje samo bliži izvor.
