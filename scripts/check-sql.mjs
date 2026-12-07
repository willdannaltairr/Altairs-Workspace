#!/usr/bin/env node
/**
 * check-sql.mjs — menjalankan SEMUA migrasi + seed di Postgres in-memory (PGlite).
 *
 * Gunanya: membuktikan berkas SQL benar-benar dieksekusi tanpa error sebelum
 * kamu menempelkannya ke Supabase. Tidak menyentuh database mana pun.
 *
 *   npm run check:sql
 *
 * PGlite adalah build WASM dari Postgres; extension pgcrypto dan pg_trgm
 * dimuat eksplisit karena di Supabase keduanya sudah tersedia.
 */
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const MIGRATIONS = path.join(ROOT, "supabase", "migrations");
const SEEDS = path.join(ROOT, "supabase", "seed");
// Seed selalu ikut: murah, dan membuktikan seed tetap idempoten.

const db = new PGlite({ extensions: { pgcrypto, pg_trgm } });
let failures = 0;

async function runDir(dir, label) {
  const files = (await readdir(dir)).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    const sql = await readFile(path.join(dir, file), "utf8");
    try {
      await db.exec(sql);
      console.log(`OK   ${label}/${file}`);
    } catch (error) {
      failures += 1;
      console.error(`FAIL ${label}/${file}`);
      console.error(String(error.message).split("\n").slice(0, 8).join("\n"));
      return false;
    }
  }
  return true;
}

if (await runDir(MIGRATIONS, "migrations")) {
  await runDir(SEEDS, "seed");
  // Jalankan seed dua kali: membuktikan benar-benar idempoten, bukan hanya
  // "tidak error saat pertama".
  console.log("\n-- seed dijalankan ulang untuk menguji idempotensi --");
  await runDir(SEEDS, "seed");
}

if (failures === 0) {
  const tables = await db.query(
    "select count(*)::int as n from information_schema.tables where table_schema = 'public'",
  );
  console.log(`\nTabel di public: ${tables.rows[0].n}`);

  // Fungsi inti harus bisa dipanggil, bukan hanya terdefinisi.
  const balance = await db.query("select balance_scores(current_date) as b");
  console.log("balance_scores:", JSON.stringify(balance.rows[0].b));

  const dashboard = await db.query("select dashboard_summary(current_date) as d");
  console.log("dashboard_summary keys:", Object.keys(dashboard.rows[0].d).join(", "));

  const migrations = await db.query("select count(*)::int as n from schema_migrations");
  console.log(`Migrasi tercatat: ${migrations.rows[0].n}`);
}

await db.close();
console.log(failures === 0 ? "\nALL GREEN" : "\nHAS FAILURES");
process.exit(failures === 0 ? 0 : 1);
