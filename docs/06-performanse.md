# Zadatak 6: performanse

Gotovo 16.12.2026. Mjerenje bench/performanse.ts, sintetički radovi od 1.500 riječi, Node 24.

Indeks od 1.000.007 otisaka, 1.676 dokumenata:
- indeksiranje: 26,8 sekundi ukupno, oko 16 ms po radu
- provjera čistog rada od 1.500 riječi: 7,3 ms, sličnost 0 posto
- provjera rada s 300 prepisanih riječi: 7,7 ms, sličnost 19,6 posto
- memorija indeksa u procesu: 369 MB

Zaključak: provjera je milisekundni posao i na milijun otisaka, kako dizajn predviđa za Postgres B-tree indeks. Memorija u procesu nije put za produkciju, indeks ide u Postgres, oko 30 KB po radu na disku. Test test/performanse.test.ts čuva brzinu i točnost na 200 radova u svakom pokretanju testova.

Napomena: rad od 1.500 riječi daje oko 597 otisaka jer se čuvaju obje varijante normalizacije, s dijakriticima i bez. U produkciji razmotriti jednu varijantu bez dijakritika za indeks i drugu samo pri provjeri, prepolovilo bi indeks.
