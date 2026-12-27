// Spaja indekse svih dovrsenih dijelova u jedan, u mapu `veliki` (src/zbirke/veliki.ts).
// node alati/spoji-indekse.ts <mapa sa zbirkama> [izlazna mapa]
import { join } from "node:path";
import { dovrseniDijelovi, VELIKI } from "../src/zbirke/ormar.ts";
import { spojiIndekse } from "../src/zbirke/veliki.ts";

const [korijen, cilj] = process.argv.slice(2);
if (!korijen) { console.error("node alati/spoji-indekse.ts <mapa sa zbirkama> [izlazna mapa]"); process.exit(2); }
const pocetak = performance.now(), dijelovi = dovrseniDijelovi(korijen), o = spojiIndekse(korijen, dijelovi, cilj ?? join(korijen, VELIKI));
console.log(`${dijelovi.length} dijelova, ${o.dokumenata} dokumenata (izostavljeno ponovljenih: ${o.ponovljenih}), ${o.zapisa} zapisa, ${Math.round((performance.now() - pocetak) / 1000)} s, ${Math.round(process.memoryUsage().rss / 1e6)} MB`);
