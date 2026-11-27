import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ROLES } from '../shared/schema.js';
import { addAttempt, clientKey, HttpError, isHttps, nowIso, rateLimit } from './http.js';

const scryptAsync = promisify(scrypt);
const SESSION_DAYS = 14;
const N = 2 ** 15;
const PARAMS = { N, r: 8, p: 1, maxmem: 128 * N * 8 * 2 };
const MIN_PASSWORD = 10;

/* ================= Palavras-passe ================= */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password.normalize('NFKC'), salt, 64, PARAMS);
  return `scrypt$${N}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [, n, salt, key] = String(stored).split('$');
  const expected = Buffer.from(key ?? '', 'base64');
  const got = await scryptAsync(String(password).normalize('NFKC'), Buffer.from(salt ?? '', 'base64'), 64, { ...PARAMS, N: Number(n) || N });
  return expected.length === got.length && timingSafeEqual(expected, got);
}

// usado quando o email não existe, para a resposta demorar o mesmo
let dummy = null;
const dummyHash = () => (dummy ??= hashPassword(randomBytes(12).toString('hex')));

export function checkPassword(password) {
  const p = String(password ?? '');
  if (p.length < MIN_PASSWORD) throw new HttpError(400, `A palavra-passe precisa de pelo menos ${MIN_PASSWORD} caracteres.`);
  if (p.length > 200) throw new HttpError(400, 'Palavra-passe demasiado comprida.');
  if (new Set(p).size < 5) throw new HttpError(400, 'Escolhe uma palavra-passe menos repetitiva.');
  return p;
}

export function cleanEmail(value) {
  const email = String(value ?? '').trim().toLowerCase();
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(email) || email.length > 120) throw new HttpError(400, 'Email inválido.');
  return email;
}

export function cleanName(value) {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!name || name.length > 60) throw new HttpError(400, 'Escreve um nome (até 60 letras).');
  return name;
}

export function cleanRole(value) {
  if (!Object.hasOwn(ROLES, String(value))) throw new HttpError(400, 'Permissão inválida.');
  return value;
}

/* ================= Sessões ================= */
const sha = (v) => createHash('sha256').update(v).digest('hex');
const cookieName = (req) => (isHttps(req) ? '__Host-vp_session' : 'vp_session');

function readCookie(req, name) {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function cookie(req, value, maxAge) {
  return `${cookieName(req)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isHttps(req) ? '; Secure' : ''}`;
}

export async function startSession(db, req, userId) {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 864e5);
  await db.batch([
    ['INSERT INTO sessions (token, user_id, created_at, expires_at, agent) VALUES (?, ?, ?, ?, ?)', sha(token), userId, now.toISOString(), expires.toISOString(), (req.headers.get('user-agent') ?? '').slice(0, 200)],
    ['UPDATE users SET last_login = ? WHERE id = ?', now.toISOString(), userId],
    ['DELETE FROM sessions WHERE expires_at < ?', now.toISOString()],
  ]);
  return cookie(req, token, SESSION_DAYS * 86400);
}

export async function endSession(db, req) {
  const token = readCookie(req, cookieName(req));
  if (token) await db.run('DELETE FROM sessions WHERE token = ?', sha(token));
  return cookie(req, '', 0);
}

/** Utilizador da sessão, ou null. */
export async function currentUser(db, req) {
  const token = readCookie(req, cookieName(req));
  if (!token) return null;
  const row = await db.get(
    `SELECT u.id, u.email, u.name, u.role, u.must_change FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ? AND u.active = 1`,
    sha(token),
    nowIso(),
  );
  return row ? { id: row.id, email: row.email, name: row.name, role: row.role, mustChange: !!Number(row.must_change), session: sha(token) } : null;
}

/**
 * Proteção contra pedidos forjados por outros sites: cabeçalho próprio (que outro site não consegue enviar)
 * e, quando o browser manda a origem, tem de ser a nossa.
 */
export function checkOrigin(req) {
  if (req.headers.get('x-vp-admin') !== '1') throw new HttpError(403, 'Pedido recusado.');
  const origin = req.headers.get('origin');
  if (!origin) return;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host;
  let from = '';
  try {
    from = new URL(origin).host;
  } catch {
    /* origem ilegível */
  }
  if (from !== host) throw new HttpError(403, 'Pedido recusado.');
}

/* ================= Primeira conta ================= */
export async function setupNeeded(db) {
  return Number((await db.get('SELECT COUNT(*) AS n FROM users')).n) === 0;
}

/** Código pedido para criar a primeira conta (variável ADMIN_SETUP_CODE, ou gerado e mostrado na consola do servidor). */
export async function setupCode(db, env = process.env) {
  if (env.ADMIN_SETUP_CODE) return env.ADMIN_SETUP_CODE;
  if (env.VERCEL) return null;
  const row = await db.get('SELECT v FROM meta WHERE k = ?', 'setup_code');
  if (row) return row.v;
  const code = randomBytes(4).toString('hex').toUpperCase();
  await db.run('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO NOTHING', 'setup_code', code);
  return (await db.get('SELECT v FROM meta WHERE k = ?', 'setup_code')).v;
}

export async function createFirstUser(db, req, body, env = process.env) {
  const key = `setup:${clientKey(req)}`;
  await rateLimit(db, key, 8, 15 * 60e3);
  if (!(await setupNeeded(db))) throw new HttpError(409, 'A primeira conta já foi criada.');
  const code = await setupCode(db, env);
  if (!code) throw new HttpError(503, 'Falta definir ADMIN_SETUP_CODE no servidor.');
  const given = Buffer.from(sha(String(body.code ?? '').trim()));
  if (!timingSafeEqual(given, Buffer.from(sha(code)))) {
    await addAttempt(db, key);
    throw new HttpError(403, 'Código de instalação errado.');
  }
  const id = randomUUID();
  const email = cleanEmail(body.email);
  const name = cleanName(body.name);
  const pass = await hashPassword(checkPassword(body.password));
  // só entra se ainda não houver ninguém (dois pedidos ao mesmo tempo)
  const n = await db.run(
    'INSERT INTO users (id, email, name, role, pass, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM users)',
    id, email, name, 'admin', pass, nowIso(),
  );
  if (!n) throw new HttpError(409, 'A primeira conta já foi criada.');
  return id;
}

export async function login(db, req, body) {
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 120);
  const ipKey = `login:${clientKey(req)}`;
  const mailKey = `login:${sha(email).slice(0, 24)}`;
  await rateLimit(db, ipKey, 30, 15 * 60e3);
  await rateLimit(db, mailKey, 8, 15 * 60e3);
  const user = await db.get('SELECT id, pass, active FROM users WHERE email = ?', email);
  const ok = await verifyPassword(body.password ?? '', user?.pass ?? (await dummyHash()));
  if (!user || !ok || !Number(user.active)) {
    await addAttempt(db, ipKey);
    await addAttempt(db, mailKey);
    throw new HttpError(401, 'Email ou palavra-passe errados.');
  }
  await db.run('DELETE FROM attempts WHERE key = ?', mailKey);
  return user.id;
}

export const tempPassword = () => randomBytes(9).toString('base64url');
