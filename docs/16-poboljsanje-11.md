# Jedanaesti krug provjere plagijata, 16.12.2026.

Prototip izvan produkcije. Testovi **155 od 155** (bilo 146).

## Brzina embeddinga, 400 rečenica, ovaj stroj, CPU

| način | MiniLM | mpnet |
|---|---|---|
| jedna po jedna (100 rečenica) | 2.911 ms, 29 ms/rečenica | 7.737 ms, 77 ms/rečenica |
| batch 8 | 8.113 ms, 20 ms/rečenica | 24.599 ms, 61 ms/rečenica |
| batch 16 | 11.980 ms | 20.717 ms, 52 ms/rečenica |
| batch 32 | 11.335 ms | 28.832 ms |
| batch 64 | 11.068 ms | 26.566 ms |
| predmemorija, prva provjera | 6.916 ms | 20.827 ms |
| predmemorija, ista provjera opet | **3 ms** | **2 ms** |
| predmemorija, pola rečenica novo | 4.071 ms | 10.467 ms |

- Batch pomaže malo, najbolji je 8 za MiniLM i 16 za mpnet, jer
  nadopunjavanje (padding) jede dobitak. Veliki batch ne pomaže.
- Predmemorija je glavni dobitak: ista provjera drugi put praktički
  je besplatna, ponovna predaja s pola izmjena upola je jeftinija.
  Novi modul `src/predmemorija.ts`, LRU po SHA-256 hashu rečenice,
  sadržaj teksta ne ostaje u ključu.
- MiniLM je oko 2,6 puta brži od mpneta. Za produkciju: MiniLM za
  prvu provjeru, mpnet samo za potvrdu kandidata, vektori spremljeni
  uz rad pa se isti odlomak nikad ne računa dvaput.
- Mjerenje ima šum: prva provjera s predmemorijom bila je brža od
  samog batcha 32, stroj je dijeljen. Red veličine je pouzdan,
  točne milisekunde nisu.

## Sidra za medicinu i statistiku

Novi modul `src/sidra-domene.ts` po uzoru na pravno: tlak 140/90 i
140 prema 90, doza pet miligrama i 5 mg, mmol/l, p < 0,05 i razina
značajnosti od pet posto isti su podatak, r = 0,62, n = 860 i 860
studenata isto sidro, 1.240 pacijenata i 1240 bolesnika isto,
interval pouzdanosti 95 posto i 95% CI, decimala 0,62 i 0.62,
tisućice 1.240 i 1240. Sinonimi: bolesnik i pacijent, terapija i
liječenje, prosjek i srednja vrijednost, povezanost i korelacija.

Veći skup: dvije nove teme, medicina i statistika, 24 ručno pisane
parafraze i drugi rad iste teme, `bench/skup-11.mjs`. Ukupno skup
sada pokriva 10 tema.

| prag | prije | poslije |
|---|---|---|
| 30 | 8/24 | 18/24 |
| 40 | 2/24 | **17/24** |
| 50 | 1/24 | 10/24 |

- Medicina prag 40: 0/12 prije, 8/12 poslije. Statistika: 2/12
  prije, 9/12 poslije.
- Lažno pozitivni, 768 parova koji nisu parafraza: prosjek 1,4
  prije, 1,5 poslije, max 16,9 prije, 14,1 poslije, **iznad praga
  40 nula u oba slučaja**.
- Slabe točke: parafraze bez broja (simptomi, pregled kod
  kardiologa) i dalje prolaze ispod praga, njih nosi semantika,
  ne sidra. Jedno zajedničko sidro u kratkoj rečenici diže ocjenu
  blizu 40, zato sidra nikad sama ne odlučuju.

## Granice

Skup je malen i sintetički, parafraze su ručno pisane, ne ChatGPT.
Brzina je mjerena na dijeljenom stroju. Produkcija i dalje traži
vlasničku odluku: worker s modelom, tablice otisaka i vektora,
ugovor s fakultetom, GDPR i DPIA.
