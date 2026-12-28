import type { ClientBase } from "pg";

// Poziva se unutar transakcije. Nakon filtara verzije, ustanove i izuzeća
// pgvector 0.8+ može nastaviti pretragu dok ne skupi dovoljno kandidata.
// Ne mijenjamo ovlasti, filtre, prag, ograničenja rada indeksa ni trajne postavke.
export async function postaviPretraguVektora(c: ClientBase) {
  const { rows } = await c.query(`
    select set_config('hnsw.ef_search','200',true),
      case when split_part(extversion,'.',1)::int > 0 or split_part(extversion,'.',2)::int >= 8
        then set_config('hnsw.iterative_scan','strict_order',true)
      end as nacin
    from pg_catalog.pg_extension where extname = 'vector'`);
  return rows[0]?.nacin === "strict_order";
}
