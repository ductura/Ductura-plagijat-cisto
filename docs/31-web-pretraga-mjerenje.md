# Mjerenje web-pretrage (Brave)

Pitanje: može li opća web-pretraga zamijeniti vlastiti indeks hrvatskih izvora? Mjereno 26. 12. 2026. pretragom ugrađenom u Claude. **Brave nije mjeren**; klijent postoji, ključa nema.

## Rezultat

Prvi krug, po jedan upit za 72 odlomka iz 24 izmišljena rada: točan izvor nađen je za **13 od 72**.

| Izvor | Nađeno |
|---|---|
| Hrčak, sažeci | 7/18 |
| Hrčak, PDF | 4/18 |
| Narodne novine | 2/18 |
| Hrvatska Wikipedija | 0/18 |

Drugi krug, istih 16 promašaja s doslovnim tekstom:

| Postavka | Nađeno |
|---|---|
| Rečenica u navodnicima | 1/16 |
| Kratak upit od ključnih riječi | 0/16 |
| Pretraga ograničena na tri hrvatske domene | 6/16 |

Naš motor nad indeksom od 55 izvora: **71/72**, bez podudaranja u izmišljenom tekstu.

## Granice

- Indeks od 55 izvora sadrži sve tražene izvore, pa 71/72 mjeri motor, a ne pokrivenost weba.
- Broji se samo točna adresa. Isti tekst na drugoj adresi vodi se kao promašaj.
- Jedan upit po odlomku; neke su kratke rečenice općenite, npr. „Prilozi su sastavni dio pravilnika”.
- Drugi krug nema prethodne pogotke, pa ne pokazuje pogoršava li neka postavka ono što je prije radilo.
- Wikipedija je zbog odgovora 429 dala 6 članaka, a PDF-ova je 12; ti izvori daju po više odlomaka.
- Parafraza i prijevod nisu mjereni. Lažni pogoci pretrage nisu mjereni jer ona vraća samo adrese.

## Postupak

- Odlomci: doslovno (40 do 80 riječi), kratko (10 do 22 riječi) i mehanički izmijenjeno, po 24.
- Upit je najdulja rečenica odlomka, najviše 25 riječi. Pretragu izvršava model koji ne zna točan izvor, a ocjenjuje skripta.
- Tekstovi izvora ostaju u `podaci/`, izvan repozitorija.

    node bench/mjerenje-web-tocnost.ts izvori
    node bench/mjerenje-web-tocnost.ts upiti
    node bench/mjerenje-web-tocnost.ts ocijeni
    node bench/web-drugi-krug.ts <mapa s adresama>

Za Brave: naredbe `proba 1` i `mjeri`, najviše 1000 zahtjeva. Iza proxyja treba `NODE_USE_ENV_PROXY=1`.
