"use client";

// Lapisan SQLite aplikasi standalone.
//
//   - Di dalam aplikasi Tauri (Windows/macOS/Android): @tauri-apps/plugin-sql,
//     file database `catskd.db` di folder data aplikasi.
//   - Di browser biasa (mis. `npm run dev` tanpa Tauri): sql.js (SQLite WASM)
//     yang isinya disimpan ke localStorage — hanya untuk pengembangan/pratinjau.
//
// Semua query memakai placeholder posisi `?` agar sama di kedua mesin.

export type SqlValue = string | number | null;

export interface Db {
  execute(sql: string, params?: SqlValue[]): Promise<void>;
  select<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
}

export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

// --- Skema ---------------------------------------------------------------------

const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      target_institution TEXT,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      password_iter INTEGER NOT NULL,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS exam_sessions (
      user_id TEXT NOT NULL,
      package_id TEXT NOT NULL,
      attempt_id TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      deadline INTEGER NOT NULL,
      seq INTEGER NOT NULL DEFAULT 0,
      answers TEXT NOT NULL DEFAULT '{}',
      PRIMARY KEY (user_id, package_id)
    )`,
    `CREATE TABLE IF NOT EXISTS exam_results (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      package_id TEXT NOT NULL,
      twk INTEGER NOT NULL,
      tiu INTEGER NOT NULL,
      tkp INTEGER NOT NULL,
      total INTEGER NOT NULL,
      is_passed INTEGER NOT NULL,
      answers TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      finished_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_results_user_pkg ON exam_results (user_id, package_id, finished_at)`,
    `CREATE INDEX IF NOT EXISTS idx_results_pkg ON exam_results (package_id, finished_at)`,
    `CREATE TABLE IF NOT EXISTS practice_answers (
      user_id TEXT NOT NULL,
      slug TEXT NOT NULL,
      number INTEGER NOT NULL,
      answer TEXT NOT NULL,
      PRIMARY KEY (user_id, slug, number)
    )`,
  ],
  // v2 (rilis 1.1.0): bank soal kini 3 tingkat per paket dengan ID paket & slug latihan baru.
  // Riwayat lama merujuk soal yang sudah tidak ada, jadi dihapus; akun tetap dipertahankan.
  [`DELETE FROM exam_sessions`, `DELETE FROM exam_results`, `DELETE FROM practice_answers`],
];

async function migrate(db: Db) {
  const rows = await db.select<{ user_version: number }>("PRAGMA user_version");
  let version = Number(rows[0]?.user_version ?? 0);
  for (; version < MIGRATIONS.length; version++) {
    for (const stmt of MIGRATIONS[version]) await db.execute(stmt);
    await db.execute(`PRAGMA user_version = ${version + 1}`);
  }
}

// --- Tauri (plugin-sql) --------------------------------------------------------

async function openTauri(): Promise<Db> {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  const conn = await Database.load("sqlite:catskd.db");
  return {
    execute: async (sql, params = []) => {
      await conn.execute(sql, params);
    },
    select: (sql, params = []) => conn.select(sql, params),
  };
}

// --- Browser (sql.js) ----------------------------------------------------------

const BROWSER_KEY = "catskd.sqlite.v1";

async function openBrowser(): Promise<Db> {
  const { default: initSqlJs } = await import("sql.js");
  const SQL = await initSqlJs({ locateFile: (f: string) => `/sqljs/${f}` });
  let saved: Uint8Array | undefined;
  try {
    const b64 = window.localStorage.getItem(BROWSER_KEY);
    if (b64) saved = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  } catch {
    saved = undefined;
  }
  const db = new SQL.Database(saved);
  db.run("PRAGMA foreign_keys = ON");

  let timer: ReturnType<typeof setTimeout> | undefined;
  const persist = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        const bytes = db.export();
        let bin = "";
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        window.localStorage.setItem(BROWSER_KEY, btoa(bin));
      } catch {
        /* kuota penuh: data hanya bertahan selama halaman terbuka */
      }
    }, 50);
  };
  window.addEventListener("pagehide", () => {
    clearTimeout(timer);
    try {
      const bytes = db.export();
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      window.localStorage.setItem(BROWSER_KEY, btoa(bin));
    } catch {
      /* abaikan */
    }
  });

  return {
    execute: async (sql, params = []) => {
      db.run(sql, params);
      persist();
    },
    select: async <T,>(sql: string, params: SqlValue[] = []) => {
      const stmt = db.prepare(sql);
      try {
        stmt.bind(params);
        const out: T[] = [];
        while (stmt.step()) out.push(stmt.getAsObject() as T);
        return out;
      } finally {
        stmt.free();
      }
    },
  };
}

// --- Koneksi tunggal -------------------------------------------------------------

let dbPromise: Promise<Db> | null = null;

export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = isTauri() ? await openTauri() : await openBrowser();
      await db.execute("PRAGMA foreign_keys = ON");
      await migrate(db);
      return db;
    })();
    dbPromise.catch(() => {
      dbPromise = null; // izinkan percobaan ulang
    });
  }
  return dbPromise;
}

// Operasi baca-ubah-tulis (mulai/submit ujian, daftar akun) dijalankan berurutan.
let chain: Promise<unknown> = Promise.resolve();
export function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}
