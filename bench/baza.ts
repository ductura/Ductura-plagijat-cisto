// Velicina i brzina baze na umjetnim radovima: node bench/baza.ts [broj radova]
import { Kljucevi } from "../src/baza/kljuc.ts";
import { upisiRad, zbirkaZaRad } from "../src/baza/pg-zbirka.ts";
import { korijeniTeksta } from "../src/parafraza.ts";
import { provjeriPodudarnost } from "../src/provjera.ts";
import { lokalniPostgres } from "../test-baza/lokalni-postgres.ts";

const RADOVA = Number(process.argv[2] ?? 200), RIJECI = 8000;
const U = "aaaaaaaa-0000-4000-8000-000000000001", S = "11111111-0000-4000-8000-000000000001";
let sjeme = 42; // mulberry32
const slucajno = () => {
  sjeme = (sjeme + 0x6d2b79f5) | 0;
  let t = Math.imul(sjeme ^ (sjeme >>> 15), 1 | sjeme);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const slog = () => "bcdfghjklmnprstvz"[Math.floor(slucajno() * 17)] + "aeiou"[Math.floor(slucajno() * 5)];
const rjecnik = Array.from({ length: 20000 }, () => Array.from({ length: 2 + Math.floor(slucajno() * 3) }, slog).join(""));
// Zipfova raspodjela: nekoliko rijeci je vrlo cesto, kao u pravom tekstu.
const tekst = (n: number) => Array.from({ length: n }, () => rjecnik[Math.floor(20000 ** slucajno()) - 1]).join(" ");
const kljucevi = new Kljucevi(Buffer.alloc(32, 1), 1);
const { pool, ugasi } = await lokalniPostgres();
try {
  await pool.query("insert into podudarnost.ustanove values ($1, 365, true)", [U]);
  const radovi = Array.from({ length: RADOVA }, () => tekst(RIJECI));
  let t = performance.now();
  for (let i = 0; i < RADOVA; i += 4) await Promise.all(radovi.slice(i, i + 4).map((x, k) =>
    upisiRad(pool, kljucevi, U, { vrsta: "predani-rad", id: `r${i + k}`, studentId: S, kolegij: "K", akademskaGodina: "2026./2027.", predano: new Date() }, x)));
  const upis = (performance.now() - t) / RADOVA;
  await pool.query("vacuum analyze podudarnost.otisci");
  const v = (await pool.query("select pg_total_relation_size('podudarnost.otisci')::float8 b, count(*)::int n from podudarnost.otisci")).rows[0];
  const novi = tekst(RIJECI - 2000) + " " + radovi[RADOVA >> 1].split(" ").slice(1000, 3000).join(" ");
  const trajanja: number[] = [];
  let r;
  for (let i = 0; i < 5; i++) {
    t = performance.now();
    r = provjeriPodudarnost(novi, await zbirkaZaRad(pool, kljucevi, U, { id: "novi", studentId: "22222222-0000-4000-8000-000000000002" }, novi));
    trajanja.push(performance.now() - t);
  }
  console.table({ radova: RADOVA, rijeciPoRadu: RIJECI, korijenaPoRadu: korijeniTeksta(novi).length, redaka: v.n, "MB po radu": +(v.b / RADOVA / 1e6).toFixed(2),
    "upis ms": Math.round(upis), "provjera ms": Math.round(trajanja.sort((a, b) => a - b)[2]), "postotak (preuzeto 25 %)": r!.postotak, izvora: r!.izvori.length });
} finally { await ugasi(); }
