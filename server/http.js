import { createHash } from 'node:crypto';

/** Erro com código HTTP — a mensagem é mostrada ao utilizador. */
export class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export function json(data, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

const MAX_JSON = 3 * 1024 * 1024;

export async function readJson(req) {
  const raw = await req.text();
  if (raw.length > MAX_JSON) throw new HttpError(413, 'Pedido demasiado grande.');
  try {
    const data = JSON.parse(raw || '{}');
    if (!data || typeof data !== 'object') throw new Error();
    return data;
  } catch {
    throw new HttpError(400, 'Pedido inválido.');
  }
}

export const isHttps = (req) => new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto')?.split(',')[0].trim() === 'https';

/** Identificador anónimo do visitante (só para limitar abusos, nunca guarda o IP). */
export function clientKey(req) {
  const ip = req.headers.get('x-real-ip') || req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  return createHash('sha256').update(`vp:${ip}`).digest('hex').slice(0, 24);
}

/** Limita tentativas: no máximo `max` em `windowMs` por chave. */
export async function rateLimit(db, key, max, windowMs) {
  const now = Date.now();
  const row = await db.get('SELECT COUNT(*) AS n FROM attempts WHERE key = ? AND at > ?', key, now - windowMs);
  if (Number(row.n) >= max) throw new HttpError(429, 'Demasiadas tentativas. Espera uns minutos e tenta outra vez.');
}

export async function addAttempt(db, key) {
  const now = Date.now();
  await db.batch([
    ['INSERT INTO attempts (key, at) VALUES (?, ?)', key, now],
    ['DELETE FROM attempts WHERE at < ?', now - 24 * 3600 * 1000],
  ]);
}

export const lisbonDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(d);
export const nowIso = () => new Date().toISOString();
