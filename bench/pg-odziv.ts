// Neovisno mjerenje učinka filtriranja, bez produkcijske baze, teksta i modela.
// Jedna privremena tablica i isti vektori za iscrpnu pretragu i HNSW.
import assert from "node:assert/strict";
import { lokalniPostgres } from "../test-baza/lokalni-postgres.ts";
import { postaviPretraguVektora } from "../src/baza/pretraga-vektora.ts";
const { pool, ugasi } = await lokalniPostgres();
const c = await pool.connect();
try {
  const verzija = (await c.query("select extversion from pg_extension where extname='vector'")).rows[0].extversion;
  const [major, minor] = verzija.split(".").map(Number);
  if (!major && minor < 8) throw Error("Potreban je pgvector 0.8 ili noviji");
  await c.query("create temporary table uzorak (id integer primary key, grupa integer, v vector(768))");
  await c.query("select setseed(0.42)");
  await c.query(`insert into uzorak select i, i%50,
    array_agg((random()-0.5)::real order by j)::vector
    from generate_series(1,1000) i cross join generate_series(1,768) j group by i`);
  await c.query("create index uzorak_hnsw on uzorak using hnsw (v vector_cosine_ops)");
  await c.query("analyze uzorak");
  const upiti = (await c.query("select id, grupa, v::text as v from uzorak where id <= 25 order by id")).rows;
  const sql = "select id, grupa from uzorak where grupa = $1 and id <> $2 order by v <=> $3::vector limit 5";
  await c.query("begin");
  assert.ok(await postaviPretraguVektora(c));
  const rezultati = [];
  let referenca: number[][] = [];
  for (const nacin of ["iscrpno","off","strict_order"]) {
    const tocno = nacin === "iscrpno";
    await c.query(tocno ? "set enable_indexscan = off; set enable_seqscan = on" :
      "set enable_indexscan = on; set enable_seqscan = off");
    if (nacin === "off") await c.query("set local hnsw.iterative_scan = off");
    if (nacin === "strict_order") assert.ok(await postaviPretraguVektora(c));
    const nizovi: number[][] = [], vremena: number[] = [];
    for (const q of upiti) {
      const arg = [q.grupa,q.id,q.v];
      if (!nizovi.length) {
        const plan = JSON.stringify((await c.query("explain (format json) " + sql, arg)).rows);
        assert.equal(plan.includes("uzorak_hnsw"), !tocno);
      }
      const t = performance.now();
      const {rows} = await c.query(sql,arg);
      vremena.push(performance.now()-t);
      assert.ok(rows.every(x => x.grupa === q.grupa && x.id !== q.id));
      nizovi.push(rows.map(x => x.id));
    }
    if (tocno) { assert.ok(nizovi.every(r => r.length === 5)); referenca = nizovi; }
    const tocnih = nizovi.reduce((s,r,i) => s+r.filter(id => referenca[i].includes(id)).length,0);
    vremena.sort((a,b) => a-b);
    rezultati.push({nacin, tocnih, trazeno: upiti.length*5, nepotpunih: nizovi.filter(r=>r.length<5).length,
      medijanMs: +vremena[Math.floor(vremena.length/2)].toFixed(3)});
  }
  console.log(JSON.stringify({verzija, rezultati}));
} finally { c.release(true); await ugasi(); }
