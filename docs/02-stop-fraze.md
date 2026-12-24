# Zadatak 2: stop fraze i bibliografija

Gotovo 16.12.2026. Modul src/stop.ts, testovi test/stop.test.ts, 13 od 13 prolazi s fazom 1.

- Popis od 31 uobičajene hrvatske akademske fraze i predloška, uključujući izjavu o autorstvu i naslove poglavlja. Popis se širi iz pilot radova i ručno pregledava.
- Bibliografija se odreže od naslova kao zasebnog retka (Popis literature, Literatura, Bibliografija, Izvori, Reference), riječ literatura u tekstu ne reže rad.
- provjeriOcisceno isključuje bibliografiju i stop fraze iz brojnika i nazivnika postotka, izvještaj nosi excludedWords i imaBibliografiju.
- dodajOcisceno indeksira izvor bez bibliografije. Bez toga naslovi iz tuđeg popisa literature lažno pogađaju tijelo rada, izmjereno 38,1 posto lažne sličnosti na testnom paru prije popravka, 0 posto poslije.
