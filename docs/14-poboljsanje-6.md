# Poboljšanje hibrida, šesti krug: AI parafraza pravim modelom, javni izvor, kod, formule, slike i OCR

Datum: 16.12.2026. Izvan produkcije, bez novih ovisnosti u prototipu.
Mjerenje: bench/poboljsanje6.mjs, skup bench/skup-6.mjs,
rezultati bench/rezultati-poboljsanje6.json.
Svi testovi prototipa: 127 od 127 prolazi (bilo 105).

## AI parafraza pravim modelom lokalno

Dosadašnja parafraza u mjerenjima bila je simulirana rječnikom. Sada
je pravi model: NLLB distilled 600M, kvantiziran ONNX, radi lokalno
na CPU-u, tekst ne izlazi van. Postupak je povratni prijevod:
hrvatski u engleski pa natrag i hrvatski u njemački pa natrag,
naizmjence, 28 rečenica. To je jača parafraza od zamjene sinonima,
jer model preoblikuje sintaksu i zna pogriješiti značenje, kao pravi
AI alat za parafraziranje.

Primjer: "Umjetna inteligencija podvrsta je računalne znanosti..."
postaje "Umjetna inteligencija je podžanr računalne nauke, koji se
bavi sustavima i algoritmima koji omogućavaju strojevima obavljanje
zadataka koji su tradicionalno povezani s ljudskom inteligencom."

Detekcija, mpnet embeddingi lokalno:

- Kosinus izvor prema parafrazi: prosjek 0,956, najmanji 0,863.
- Otkriveno na pragu 0,75: 28 od 28. Negativ (tuđa rečenica):
  prosjek 0,127, iznad praga 0 od 28.
- Procjena udjela prepisanog za cijeli dokument: 94,2 posto s
  modelom, 85,0 bez modela (korijeni i sidra), otisci samo 6,6
  posto. Otisci AI parafrazu praktički ne vide, hibrid je vidi.

Cijena: povratni prijevod traje oko 24 sekunde po rečenici na ovom
stroju (1,5 CPU), učitavanje modela 17 sekundi. Za mjerenje je to
u redu, za produkciju nije potrebno: model služi samo za izradu
testnog skupa, ne za provjeru radova.

## Pravi seminarski stil iz javnog izvora s licencom

Izvor je ulomak članka "Umjetna inteligencija", hrvatska Wikipedija,
licenca CC BY-SA 4.0, https://hr.wikipedia.org/wiki/Umjetna_inteligencija,
8 rečenica u seminarskom okviru (naslovnica, sadržaj, literatura).

- Prepisan rad: procjena 100 posto, otisci 98,5, zastavica.
- AI parafraziran rad (povratni prijevod): procjena 94,5 posto,
  otisci 16,8, zastavica.
- Drugi rad iste teme: procjena 0,9 posto, otisci 0, bez zastavice.

## Kod i programski isječci, src/kod.ts

Prepisivanje koda mijenja imena, komentare, redoslijed funkcija i
konstante. Modul tokenizira kod, briše komentare izvan stringova,
svodi identifikatore na ID, brojeve na NUM, stringove na STR, pa
uspoređuje tokenske shingle od 5 tokena i funkcije po funkcije bez
obzira na redoslijed. Uobičajeni okvir (importi, main kostur) izlazi
iz shinglea. Blokovi koda vade se iz teksta rada (ograde i uvlačenje).

Mjerenje, 6 slučajeva (JS, Python, C stil), svaki s prepisanom
inačicom i drugim rješenjem istog zadatka:

- Prepisano: pokrivenost prosjek 0,991, udio preuzetih funkcija
  oko 1,0.
- Drugo rješenje: pokrivenost prosjek 0,175, najviše 0,362
  (rekurzija prema iteraciji dijeli kostur).
- Na pragu 0,5 točno razvrstano 6 od 6.

Granica: isti algoritam iz udžbenika daje sličan kod i bez
prepisivanja. Zastavica je za pogled nastavnika, ne dokaz.

## Matematičke formule, src/formule.ts

Formula se parsira u stablo i kanonizira: komutativni operatori
sortiraju se, konstante skupljaju, oduzimanje i dijeljenje svode se
na zbrajanje i množenje s inverzom, relacije se okreću na istu
stranu. LaTeX, Unicode i OCR oblik svode se prije parsiranja,
uključujući ugniježđene zagrade u \frac i \sqrt (kvadratna formula).
Preimenovanje varijabli po redoslijedu u kanonskom zapisu hvata
E = m c^2 prema Q = a b^2. Podstabla mjere djelomično podudaranje
izvođenja.

Mjerenje, 24 para: točno razvrstano 24 od 24 (10 točnih, 6
preimenovanih, 8 različitih). Jaccard podstabala različitih parova
prosjek 0,101.

Granica: ista formula u svakom udžbeniku nije plagijat. Signal
vrijedi uz tekst, rijetke konstante i slijed izvođenja.

## Slike i OCR tekst, src/ocr.ts

OCR pogon nije dio prototipa (nema Tesseracta ni TrOCR-a na stroju);
modul prima tekst i pouzdanost po riječi od bilo kojeg pogona,
čisti ga (ligature, crtica na kraju retka, 0 i 1 unutar riječi),
svodi zbunjive znakove u razrede (rn i m, cl i d, 0 i O, 1 i l,
dijakritike) i mjeri pokrivenost fuzzy korijenima. Za slike bez
teksta računaju se aHash i dHash iz sivih piksela.

OCR mjerenje, determinističko oštećenje po stopi zamjena zbunjivih
znakova, izvor javni ulomak i seminarski skup:

- Stopa 0,1: točna pokrivenost 0,885, OCR pokrivenost 0,929.
- Stopa 0,3: točna 0,711, OCR 0,821.
- Stopa 0,6: točna 0,511, OCR 0,742.
- Stopa 1,0: točna 0,320, OCR 0,626.
- Negativ (drugi rad iste teme): OCR pokrivenost 0,25 do 0,36,
  raste od zajedničkih riječi teme, pa prag mora biti iznad toga.

Slike, sintetički graf stupaca: ista slika manja sličnost 0,969,
sa šumom 1,000 nakon praga u dHashu, rezana 0,984, drugi podaci u
istom okviru 0,641, nepovezana 0,594. Prag vjerojatno iste slike
razdvaja sve slučajeve u skupu.

## Granice i sljedeći korak

Skup je malen i dijelom sintetički; javni ulomak je pravi tekst s
licencom, ali nije studentski rad. AI parafraza je povratni prijevod,
ne ChatGPT parafraza; jači model parafraziranja vjerojatno je teži.
OCR oštećenje je simulirano, ne izlaz pravog pogona; pravi OCR
(Tesseract s hrvatskim modelom ili TrOCR) treba izmjeriti na skenu.
Sljedeći korak ostaje pravi skup seminarskih radova s poznatim
izvorima, uz suglasnost. Produkcija i dalje traži vlasničku odluku:
worker s modelom, tablice vektora, ugovor, GDPR i DPIA.
