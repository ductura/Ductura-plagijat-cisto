// Privremeni Postgres samo za testove: nova prazna baza u privremenoj mapi,
// dostupna samo preko lokalne uticnice, brise se na kraju.
import { execFileSync } from "node:child_process";
import { chownSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";

const korijen = "/usr/lib/postgresql";
const alati = process.env.PG_ALATI ?? join(korijen, readdirSync(korijen).sort((a, b) => Number(b) - Number(a))[0], "bin");

export async function lokalniPostgres(): Promise<{ pool: pg.Pool; ugasi: () => Promise<void> }> {
  const mapa = mkdtempSync(join(tmpdir(), "podudarnost-pg-"));
  // Postgres odbija raditi kao root, pa u kontejneru ide korisnik postgres.
  const root = process.getuid?.() === 0;
  const id = (z: string) => Number(execFileSync("id", [z, "postgres"], { encoding: "utf8" }));
  const kao = root ? { uid: id("-u"), gid: id("-g") } : {};
  if (root) chownSync(mapa, kao.uid!, kao.gid!);
  const pokreni = (alat: string, ...a: string[]) => execFileSync(join(alati, alat), a, { ...kao, cwd: mapa, stdio: ["ignore", "ignore", "pipe"] });
  const podaci = join(mapa, "podaci");
  pokreni("initdb", "-D", podaci, "-U", "admin", "-A", "trust", "--no-sync", "-E", "UTF8", "--locale=C.UTF-8");
  pokreni("pg_ctl", "-D", podaci, "-w", "-l", join(mapa, "log"), "-o", `-c listen_addresses='' -k ${mapa} -c fsync=off`, "start");
  const pool = new pg.Pool({ host: mapa, user: "admin", database: "postgres", max: 4 });
  const db = new URL("../db/", import.meta.url);
  for (const f of readdirSync(db).filter((x) => x.endsWith(".sql")).sort()) await pool.query(readFileSync(new URL(f, db), "utf8"));
  return { pool, ugasi: async () => {
    await pool.end();
    pokreni("pg_ctl", "-D", podaci, "-w", "-m", "immediate", "stop");
    rmSync(mapa, { recursive: true, force: true });
  } };
}
