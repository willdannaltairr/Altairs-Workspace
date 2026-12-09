#!/usr/bin/env node
/**
 * run-migrations.mjs — jalankan migrasi + seed ke DATABASE_URL terkonfigurasi.
 *
 * Kebijakan baru (AGENTS.md, instruksi pemilik 2026-12-09): agent menjalankan
 * migrasi sendiri. Skrip ini melewati berkas yang versinya sudah tercatat di
 * schema_migrations, berhenti pada error pertama, dan tidak pernah mencetak
 * nilai DATABASE_URL maupun isinya.
 *
 * Pakai: dari web/ → npm run db:migrate
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const MIGRATIONS_DIR = path.join(ROOT, "database", "migrations");
const SEED_DIR = path.join(ROOT, "database", "seed");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL kosong di .env.local — isi dulu (Connect → Session pooler di Supabase).");
  process.exit(1);
}

const sql = postgres(url, { max: 1, prepare: false, ssl: "require", connect_timeout: 20 });

async function listSql(dir) {
  const names = (await readdir(dir)).filter((n) => n.endsWith(".sql")).sort();
  return names;
}

async function recordedVersions() {
  const exists = await sql`
    select to_regclass('public.schema_migrations') as t
  `;
  if (!exists[0]?.t) return new Set();
  const rows = await sql`select version from schema_migrations`;
  return new Set(rows.map((r) => r.version));
}

try {
  const done = await recordedVersions();
  const migrations = await listSql(MIGRATIONS_DIR);
  for (const file of migrations) {
    const version = file.replace(/\.sql$/, "");
    if (done.has(version)) {
      console.log(`LEWATI  ${file} (sudah tercatat)`);
      continue;
    }
    const content = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    await sql.unsafe(content);
    console.log(`OK      ${file}`);
  }

  const seeds = await listSql(SEED_DIR);
  for (const file of seeds) {
    const content = await readFile(path.join(SEED_DIR, file), "utf8");
    await sql.unsafe(content);
    console.log(`SEED OK ${file}`);
  }

  const count = await sql`
    select count(*)::int as n from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
  `;
  console.log(`total tabel public: ${count[0].n}`);
} catch (error) {
  console.error(`GAGAL: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
