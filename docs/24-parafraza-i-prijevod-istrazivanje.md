# Parafraza i prijevod: usporedba načina (korak 5)

Istraživanje koje je prethodilo uvođenju. Vlasnik je uvođenje odobrio 24. 12. 2026.; što je u proizvodu, piše u `docs/30-znacenje.md`.

## Pitanje

Mogu li postojeća pravila (korijeni, sinonimi, hrvatsko-engleski rječnik) pronaći parafrazu i prijevod ili je potreban lokalni višejezični model?

## Rezultat (dev dio skupa)

Prag je za svaki način najniži uz koji najviše 5 % radova bez preuzetog teksta dobije oznaku.

| Način | Parafraza | Prijevod | Lažne oznake | Vrijeme po rečenici |
|---|---|---|---|---|
| postojeća pravila | 7/17 | 1/14 | 3/77 | - |
| multilingual-e5-small | 15/17 | 0/14 | 3/77 | 3 ms |
| multilingual-e5-base | 16/17 | 0/14 | 3/77 | 7 ms |
| MiniLM-L12-v2 | 16/17 | 13/14 | 3/77 | 3 ms |
| bge-m3 | 17/17 | 12/14 | 3/77 | 16 ms |
| **LaBSE** | **17/17** | **14/14** | **3/77** | 17 ms |

Kad se prag odabere na dva područja, a mjeri na trećem, LaBSE i dalje nalazi 17/17 i 14/14, uz 4/77 lažnih oznaka.

## Zaključak

- Pravila nisu dovoljna: prijevod gotovo ne vide.
- LaBSE je najbolji kandidat. Radi lokalno na procesoru, licenca je Apache-2.0, a tekst nikamo ne odlazi. Datoteka ima 1,9 GB.
- MiniLM je oko pet puta brži i petnaest puta manji, uz nešto slabiji rezultat.

## Što se iz ovoga ne smije zaključiti

- Skup je malen, a tekstovi su izmišljeni. Mala zbirka daje manje lažnih oznaka nego velika, pa se prag mora ponovno izmjeriti na velikoj zbirci.
- Blizina po značenju ne govori da je tekst preuzet. Dvoje autora može napisati istu misao.
- Zato rezultat nema broj ni postotak, samo natpis „Moguća sličnost po značenju” i mjesto u oba teksta.

## Prijedlog cilja

Parafraza i prijevod: najmanje 80 % izvora i najviše 5 % lažnih oznaka na test dijelu.

## Ponavljanje mjerenja

`node bench/mjerenje-znacenje.mjs --modeli <mapa> --paket <mapa>`. U mapi paketa treba biti `@huggingface/transformers`, a modeli se preuzimaju unaprijed s huggingface.co. Datoteka `onnx/.ok` označava potpuno preuzet model.

| Model | Verzija |
|---|---|
| sentence-transformers/LaBSE | `836121a0533e5664b21c7aacc5d22951f2b8b25b` |
| Xenova/bge-m3 | `4de13258303883538bd53b696b452bf8099f0858` |
| Xenova/paraphrase-multilingual-MiniLM-L12-v2 | `2c4055b12046f11709e9df2c122e59ffbdc2f900` |
| Xenova/multilingual-e5-small | `761b726dd34fb83930e26aab4e9ac3899aa1fa78` |
| Xenova/multilingual-e5-base | `1ec9243030a27d1a115d5c340572074c125b58b2` |
