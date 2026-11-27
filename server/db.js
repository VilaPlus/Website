import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Base de dados (SQLite):
 *  - em produção: Turso (TURSO_DATABASE_URL + TURSO_AUTH_TOKEN);
 *  - no computador ou num servidor próprio: um ficheiro em .data/vilaplus.db.
 */

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS docs (
    key TEXT PRIMARY KEY, draft TEXT, published TEXT, rev INTEGER NOT NULL DEFAULT 1,
    draft_at TEXT, draft_by TEXT, published_at TEXT, published_by TEXT)`,
  `CREATE TABLE IF NOT EXISTS revisions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL, data TEXT NOT NULL, action TEXT NOT NULL, user TEXT, at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS revisions_key ON revisions (key, id DESC)`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, role TEXT NOT NULL, pass TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1, must_change INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, last_login TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, agent TEXT)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS attempts (key TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS attempts_key ON attempts (key, at)`,
  `CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY, url TEXT NOT NULL UNIQUE, thumb TEXT, poster TEXT, name TEXT NOT NULL, type TEXT NOT NULL,
    size INTEGER NOT NULL, width INTEGER, height INTEGER, created_at TEXT NOT NULL, created_by TEXT)`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, name TEXT, email TEXT, phone TEXT, subject TEXT, data TEXT NOT NULL,
    file_id TEXT, status TEXT NOT NULL DEFAULT 'nova', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_by TEXT)`,
  `CREATE INDEX IF NOT EXISTS messages_at ON messages (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, data BLOB NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, code TEXT NOT NULL, items TEXT NOT NULL, total REAL NOT NULL, status TEXT NOT NULL DEFAULT 'nova',
    customer TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_by TEXT)`,
  `CREATE INDEX IF NOT EXISTS orders_at ON orders (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, path TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path))`,
  `CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT, action TEXT NOT NULL, detail TEXT, at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
];

export class NoDatabaseError extends Error {
  constructor() {
    super('Base de dados por configurar.');
  }
}

/** Cria a ligação. `env` e `dataDir` podem vir dos testes. */
export async function openDb({ env = process.env, dataDir } = {}) {
  const remote = env.TURSO_DATABASE_URL || env.DATABASE_URL;
  let client;
  if (remote && !remote.startsWith('file:')) {
    const { createClient } = await import('@libsql/client/web');
    client = createClient({ url: remote, authToken: env.TURSO_AUTH_TOKEN || env.DATABASE_AUTH_TOKEN });
  } else {
    // Na Vercel o disco não guarda nada: sem Turso não há onde escrever.
    if (env.VERCEL) throw new NoDatabaseError();
    const dir = dataDir ?? path.resolve(env.DATA_DIR || '.data');
    fs.mkdirSync(dir, { recursive: true });
    const { createClient } = await import('@libsql/client');
    client = createClient({ url: remote || pathToFileURL(path.join(dir, 'vilaplus.db')).href });
    await client.execute('PRAGMA journal_mode = WAL');
    await client.execute('PRAGMA busy_timeout = 5000');
  }
  await client.batch(MIGRATIONS, 'write');

  const toObj = (rs) => rs.rows.map((r) => Object.fromEntries(rs.columns.map((c, i) => [c, r[i]])));
  return {
    all: async (sql, ...args) => toObj(await client.execute({ sql, args })),
    get: async (sql, ...args) => toObj(await client.execute({ sql, args }))[0] ?? null,
    run: async (sql, ...args) => (await client.execute({ sql, args })).rowsAffected,
    /** Várias escritas numa só transação: [[sql, ...args], …] */
    batch: async (list) => client.batch(list.map(([sql, ...args]) => ({ sql, args })), 'write'),
    close: () => client.close(),
  };
}

let shared = null;
/** Ligação partilhada do processo. Se falhar, a próxima chamada volta a tentar. */
export function db() {
  shared ??= openDb().catch((err) => {
    shared = null;
    throw err;
  });
  return shared;
}
