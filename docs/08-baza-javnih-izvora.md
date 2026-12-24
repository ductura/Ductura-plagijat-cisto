# 08 Baza javnih izvora: samo otisci i poveznice

Plan: `funkcije/plan-baza-javnih-izvora.md`. Kod: `src/baza-javnih.ts`,
testovi: `test/baza-javnih.test.ts` (12 testova, ukupno 66 od 66 prolazi,
bez mrežnih poziva). Izvan produkcije.

Sto radi: `napraviZapis` od teksta radi otiske i tekst odbacuje, zapis
nosi samo hash vrijednosti, metapodatke i poveznicu. `parseRobots`
cita robots.txt (specificna grupa, Allow, Crawl-delay, * i $).
`ocjeniIzvor` su licencna vrata: slobodna licenca indeksira, ogranicena
samo metapodaci, paywall, robots zabrana i TDM opt-out preskacu.
`parseCdx` i `filtrirajCdx` citaju Common Crawl CDX odgovor (JSON po
retku), filtriraju status 200 i text/html, dedupliciraju po digestu.
`oaiListRecordsUrl` i `sljedeciFrom` slazu inkrementalno OAI-PMH
preuzimanje iz Dabra. `BazaJavnih` drzi indeks otisaka, deduplicira po
id-u i digestu, uklanja zapis po zahtjevu i provjerava rad vracajuci
poveznice izvora, nikad tudji tekst.

Sljedeci korak je faza B iz plana: pravi uvoz malog opsega (Dabar
metapodaci i sazeci, Crossref, Common Crawl uzorak .hr), pa produkcija
tek uz vlasnicku odluku, ugovor, GDPR i DPIA.
