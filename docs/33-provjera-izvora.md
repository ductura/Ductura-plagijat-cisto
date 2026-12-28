# Treći pokus • brojke, uzroci i pronalaženje odlomaka

Usporedba s [drugim pokusom](32-milijun-i-parafraze.md) na commitu acef9dc. Upute za lokalnu instalaciju modela su u [dokumentaciji modela](30-znacenje.md). Pokusi ostaju izvan API-ja i izračuna postotka.

## Tri sintetička skupa

```sh
node bench/parafraze-pilot.ts
node bench/parafraze-pilot.ts --kontrola
node bench/parafraze-pilot.ts --provjera
```

Pokretati redom jer svaka naredba učitava svoj primjerak modela. U pokusu LaBSE 836121a0533e rangira izvore. Zasebna pravila uspoređuju brojke i jednostavne hrvatske zapise brojeva riječima, odvajaju nesuglasne uzroke i provjeravaju neke engleske glagolske oblike. Stotinu jedinica ne smije se protumačiti kao jedan posto. Kod složenih brojeva i različitih mjernih jedinica potrebna je dodatna provjera.

Prethodni kontrolni skup sada služi razvoju. Novi argument --provjera koristi šest izvora, četiri hrvatske parafraze, dva prijevoda i šest primjera drugačijih tvrdnji. Za usporedbu na istoj zbirci u izdvojenoj kopiji zamijeniti samo src/kandidati-parafraze.ts verzijom s acef9dc i ponoviti naredbu. To nije zaključani test iz docs/22.

| Novi skup | Prije | Sada |
|---|---:|---:|
| Ispravan izvor među šest očekivanih | 6 | 6 |
| Izravna pogrešna oznaka među šest negativnih | 4 | 2 |
| Negativan primjer izdvojen za pregled | 1 | 3 |
| Negativan primjer bez oznake | 1 | 1 |

Broj slučajeva koji traže pozornost ostao je isti. Razlike u broju i uzroku sada se izdvajaju za pregled. Promjene smjera učestalosti na engleskom i vremena radnje na hrvatskom i dalje su pogrešno uvrštene među kandidate. Simulirano zaokruživanje na INT8 nije promijenilo odluke na ovom skupu. Ovi rezultati ne daju procjenu točnosti u stvarnim kolegijima.

## Stvarni hrvatski tekst

`node bench/stvarni-hr.ts` ručno dohvaća jedan članak. Mjerenje provjerava pravila pristupa, oznaku licence i broj revizije. Nakon promjene stranice mjerenje staje dok se ponovno ne provjeri izvor. Mrežni pokus nije dio CI-ja.

Izvor je [Zagreb](https://hr.wikipedia.org/wiki/Zagreb), suradnici hrvatske Wikipedije, revizija 7670676, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Kod uklanja oznake i bilješke, izdvoji riječi i u drugom upitu izostavi svaku treću riječ. Nema pohrane teksta u repozitoriju.

Od 96 odlomaka s najmanje 24 riječi pretraga je vratila traženi odlomak na prvom mjestu u 96/96 upita s 12 središnjih riječi i 96/96 upita s osam od tih riječi. Oba pokretanja dala su isti rezultat. Takva pretraga unutar jednog članka provjerava doslovne oblike riječi. Za procjenu pronalaženja parafraza među stvarnim radovima treba zasebna zbirka s ručno potvrđenim podudarnostima.
