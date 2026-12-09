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
// SQL tinggal di ../database agar terpisah dari kode aplikasi web.
const MIGRATIONS = path.join(ROOT, "..", "database", "migrations");
const SEEDS = path.join(ROOT, "..", "database", "seed");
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

  // ---------------------------------------------------------------------
  // Uji perilaku gerbang reward. Bukan sekadar "fungsi bisa dipanggil":
  // ketiga jalur di bawah harus memberi jawaban yang berbeda dan benar.
  // Data uji hanya hidup di PGlite in-memory, tidak menyentuh Supabase.
  // ---------------------------------------------------------------------
  const behavior = await db.query(`
    with reward as (
      insert into rewards (name, unlock_level, repeatable)
      values ('Uji gerbang', 1, false)
      returning id
    ),
    kon as (
      insert into life_constraints (name, kind, metric, limit_value, period, hard)
      values ('Uji batas', 'limit', 'minutes', 60, 'day', true)
      returning id
    ),
    -- Enam hari sebelumnya patuh: kepatuhan 7 hari = 100%, sehingga yang
    -- diuji benar-benar gerbang batas keras, bukan gerbang kepatuhan.
    logs as (
      insert into life_constraint_logs (constraint_id, date, met)
      select kon.id, current_date - g, true
      from kon, generate_series(1, 6) as g
      returning 1
    )
    select (select id from reward) as reward_id
  `);
  const rewardId = behavior.rows[0].reward_id;

  const noToday = await db.query("select claim_reward($1) as r", [rewardId]);
  const noTodayOk = noToday.rows[0].r.ok === false;
  console.log(
    noTodayOk
      ? "claim tanpa log hari ini: DITOLAK (benar)"
      : `claim tanpa log hari ini: LOLOS (salah) -> ${JSON.stringify(noToday.rows[0].r)}`,
  );

  await db.query(`
    insert into life_constraint_logs (constraint_id, date, met)
    select id, current_date, true from life_constraints where name = 'Uji batas'
  `);

  const first = await db.query("select claim_reward($1) as r", [rewardId]);
  const firstOk = first.rows[0].r.ok === true;
  console.log(
    firstOk
      ? "claim setelah semua tercatat: DITERIMA (benar)"
      : `claim setelah semua tercatat: DITOLAK (salah) -> ${JSON.stringify(first.rows[0].r)}`,
  );

  // Klaim kedua pada hari yang sama harus ditolak oleh kunci unik.
  const second = await db.query("select claim_reward($1) as r", [rewardId]);
  const secondRejected = second.rows[0].r.ok === false;
  console.log(
    secondRejected
      ? "claim kedua di hari yang sama: DITOLAK (benar)"
      : `claim kedua di hari yang sama: LOLOS (salah) -> ${JSON.stringify(second.rows[0].r)}`,
  );

  const claimRows = await db.query(
    "select count(*)::int as n from reward_claims where reward_id = $1",
    [rewardId],
  );
  const exactlyOne = claimRows.rows[0].n === 1;
  console.log(
    exactlyOne
      ? "jumlah baris klaim: 1 (benar)"
      : `jumlah baris klaim: ${claimRows.rows[0].n} (salah, seharusnya 1)`,
  );

  const gateChecks = [noTodayOk, firstOk, secondRejected, exactlyOne];
  const gatePassed = gateChecks.every(Boolean);

  const migrations = await db.query("select count(*)::int as n from schema_migrations");
  console.log(`Migrasi tercatat: ${migrations.rows[0].n}`);

  if (!gatePassed) failures += 1;
}

await db.close();
console.log(failures === 0 ? "\nALL GREEN" : "\nHAS FAILURES");
process.exit(failures === 0 ? 0 : 1);
