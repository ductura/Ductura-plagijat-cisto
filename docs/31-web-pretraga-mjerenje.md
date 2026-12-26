# Mjerenje web-pretrage (Brave)

Pitanje: koliko hrvatskih izvora Brave pronađe kad dobije rečenice iz rada? **Rezultata još nema**; alat je gotov, pretraga čeka API ključ.

- 30 izmišljenih radova: 24 s po tri odlomka poznatog izvora i 6 čistih kontrola.
- Izvori: hrvatska Wikipedija, sažeci s Hrčka, puni tekst PDF-ova s Hrčka (samo slobodna licenca) i Narodne novine, po 18.
- Odlomci: doslovno (40 do 80 riječi), kratko (10 do 22 riječi) i mehanički izmijenjeno, po 24.
- Najviše 16 rečenica po radu, svaka s navodnicima i bez njih. Tvrda granica je 1000 zahtjeva.
- Broji se je li poznata adresa među prvih 20 i prvih 5 rezultata, i ima li isti niz od 8 riječi na drugoj adresi.

Tekstovi izvora ostaju u `podaci/`, izvan repozitorija. Rezultati Bravea se ne spremaju, samo ocjena pogotka.

Granice: parafraza i prijevod se ne mjere, a uzorak od 72 odlomka daje okvirne udjele.

    node bench/mjerenje-web-tocnost.ts izvori
    node bench/mjerenje-web-tocnost.ts proba 1
    node bench/mjerenje-web-tocnost.ts mjeri

Iza proxyja treba `NODE_USE_ENV_PROXY=1`.
