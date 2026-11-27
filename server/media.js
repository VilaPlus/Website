import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { HttpError, nowIso } from './http.js';

/**
 * Fotos e vídeos carregados no backoffice:
 *  - em produção: Vercel Blob (BLOB_READ_WRITE_TOKEN);
 *  - no computador ou num servidor próprio: pasta .data/media, servida em /media/…
 */

const TYPES = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/webm': 'webm',
};
const MIME = Object.fromEntries(Object.entries(TYPES).map(([m, e]) => [e, m]));
const MAX_IMAGE = 8 * 1024 * 1024;
const MAX_VIDEO = 200 * 1024 * 1024;
const MEDIA_FILE = /^[a-z0-9-]{8,80}\.(jpg|png|webp|avif|gif|mp4|webm)$/;

export const mediaDir = (env = process.env) => path.resolve(env.DATA_DIR || '.data', 'media');
const useBlob = (env = process.env) => !!env.BLOB_READ_WRITE_TOKEN;

/** Confirma pelos primeiros bytes que o ficheiro é mesmo o que diz ser. */
export function sniff(buf) {
  const b = Buffer.from(buf.buffer ?? buf, buf.byteOffset ?? 0, Math.min(buf.byteLength ?? buf.length, 16));
  const ascii = (a, z) => b.toString('latin1', a, z);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (ascii(0, 3) === 'GIF') return 'image/gif';
  if (ascii(4, 8) === 'ftyp') return /^(avif|avis)/.test(ascii(8, 12)) ? 'image/avif' : 'video/mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm';
  return null;
}

async function store(name, bytes, type) {
  if (useBlob()) {
    const { put } = await import('@vercel/blob');
    const { url } = await put(`vilaplus/${name}`, Buffer.from(bytes), { access: 'public', contentType: type, addRandomSuffix: false, cacheControlMaxAge: 31536000 });
    return url;
  }
  if (process.env.VERCEL) throw new HttpError(503, 'Falta ligar o Vercel Blob ao projeto para guardar fotos.');
  const dir = mediaDir();
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, name), Buffer.from(bytes), { flag: 'wx' });
  return `/media/${name}`;
}

async function remove(url) {
  if (!url) return;
  if (/^https:\/\//.test(url)) {
    if (!useBlob()) return;
    const { del } = await import('@vercel/blob');
    await del(url);
    return;
  }
  const name = url.replace(/^\/media\//, '');
  if (MEDIA_FILE.test(name)) await fs.promises.rm(path.join(mediaDir(), name), { force: true });
}

const cleanName = (n) => String(n ?? '').replace(/[^\p{L}\p{N} ._()-]/gu, '').trim().slice(0, 120) || 'ficheiro';
const dim = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n < 20000 ? n : null;
};

/** Recebe o formulário do backoffice: `file` e, opcionalmente, `thumb` e `poster` (já preparados no browser). */
export async function upload(db, user, form) {
  const main = form.get('file');
  if (!(main instanceof File) || !main.size) throw new HttpError(400, 'Falta o ficheiro.');
  const bytes = new Uint8Array(await main.arrayBuffer());
  const type = sniff(bytes);
  if (!type) throw new HttpError(415, 'Tipo de ficheiro não aceite. Usa JPG, PNG, WebP, AVIF, GIF, MP4 ou WebM.');
  const isVideo = type.startsWith('video/');
  if (bytes.byteLength > (isVideo ? MAX_VIDEO : MAX_IMAGE)) throw new HttpError(413, isVideo ? 'Vídeo com mais de 200 MB.' : 'Imagem com mais de 8 MB.');

  const id = randomUUID();
  const url = await store(`${id}.${TYPES[type]}`, bytes, type);
  const extra = async (key, suffix) => {
    const f = form.get(key);
    if (!(f instanceof File) || !f.size || f.size > 2 * 1024 * 1024) return null;
    const b = new Uint8Array(await f.arrayBuffer());
    const t = sniff(b);
    return t?.startsWith('image/') ? store(`${id}-${suffix}.${TYPES[t]}`, b, t) : null;
  };
  const row = {
    id, url, thumb: await extra('thumb', 't'), poster: await extra('poster', 'p'), name: cleanName(main.name), type, size: bytes.byteLength,
    width: dim(form.get('width')), height: dim(form.get('height')), created_at: nowIso(), created_by: user.name,
  };
  await insert(db, row);
  return row;
}

async function insert(db, m) {
  await db.run(
    'INSERT INTO media (id, url, thumb, poster, name, type, size, width, height, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    m.id, m.url, m.thumb, m.poster, m.name, m.type, m.size, m.width, m.height, m.created_at, m.created_by,
  );
}

/**
 * Vídeos grandes na Vercel: o browser envia direto para o Blob (as funções não aceitam mais de 4,5 MB).
 * 1.º passo — autorização assinada; 2.º passo — `registerBlob` guarda o registo.
 */
export async function blobToken(body, request) {
  if (!useBlob()) throw new HttpError(503, 'O Vercel Blob não está ligado.');
  const { handleUpload } = await import('@vercel/blob/client');
  return handleUpload({
    body,
    request,
    onBeforeGenerateToken: async (pathname) => {
      if (!/^vilaplus\/[a-z0-9-]{8,80}\.(mp4|webm|jpg|png|webp|avif|gif)$/.test(pathname)) throw new HttpError(400, 'Nome inválido.');
      return { allowedContentTypes: Object.keys(TYPES), maximumSizeInBytes: MAX_VIDEO, addRandomSuffix: false };
    },
  });
}

export async function registerBlob(db, user, body) {
  if (!useBlob()) throw new HttpError(503, 'O Vercel Blob não está ligado.');
  const { head } = await import('@vercel/blob');
  const check = async (u) => {
    if (!u) return null;
    const { hostname, protocol } = new URL(u);
    if (protocol !== 'https:' || !hostname.endsWith('.public.blob.vercel-storage.com')) throw new HttpError(400, 'Endereço inválido.');
    return head(u); // falha se não for do nosso armazenamento
  };
  const main = await check(body.url);
  if (!main || !TYPES[main.contentType]) throw new HttpError(400, 'Ficheiro inválido.');
  const poster = body.poster ? (await check(body.poster)).url : null;
  const row = { id: randomUUID(), url: main.url, thumb: null, poster, name: cleanName(body.name), type: main.contentType, size: main.size, width: dim(body.width), height: dim(body.height), created_at: nowIso(), created_by: user.name };
  await insert(db, row);
  return row;
}

export async function listMedia(db) {
  const rows = await db.all('SELECT * FROM media ORDER BY created_at DESC LIMIT 2000');
  return rows.map((m) => ({ ...m, size: Number(m.size), width: m.width && Number(m.width), height: m.height && Number(m.height) }));
}

/** Não apaga ficheiros que o site (ou um rascunho) ainda usa. */
export async function deleteMedia(db, id) {
  const m = await db.get('SELECT * FROM media WHERE id = ?', String(id));
  if (!m) throw new HttpError(404, 'Ficheiro não encontrado.');
  const used = await db.all('SELECT key FROM docs WHERE INSTR(COALESCE(draft, \'\'), ?) > 0 OR INSTR(COALESCE(published, \'\'), ?) > 0', JSON.stringify(m.url), JSON.stringify(m.url));
  if (used.length) throw new HttpError(409, 'Este ficheiro está a ser usado no site. Tira-o de lá primeiro.', { used: used.map((u) => u.key) });
  await db.run('DELETE FROM media WHERE id = ?', m.id);
  await Promise.allSettled([remove(m.url), remove(m.thumb), remove(m.poster)]);
  return true;
}

/** Serve /media/… quando os ficheiros estão no disco (com suporte para saltar no vídeo). */
export async function serveMedia(req, name) {
  if (!MEDIA_FILE.test(name)) return new Response('Não encontrado', { status: 404 });
  const file = path.join(mediaDir(), name);
  let stat;
  try {
    stat = await fs.promises.stat(file);
  } catch {
    return new Response('Não encontrado', { status: 404 });
  }
  const headers = {
    'Content-Type': MIME[name.split('.').pop()],
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Accept-Ranges': 'bytes',
  };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  let start = 0;
  let end = stat.size - 1;
  let status = 200;
  if (m && (m[1] || m[2])) {
    start = m[1] ? Number(m[1]) : Math.max(0, stat.size - Number(m[2]));
    if (m[1] && m[2]) end = Math.min(Number(m[2]), end);
    if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${stat.size}` } });
    headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
    status = 206;
  }
  headers['Content-Length'] = String(end - start + 1);
  if (req.method === 'HEAD') return new Response(null, { status, headers });
  return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), { status, headers });
}
