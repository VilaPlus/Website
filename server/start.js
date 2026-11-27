#!/usr/bin/env node
/**
 * Servidor completo (site + API + backoffice) para correr fora da Vercel:
 *   npm run build && npm start
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { announceSetup, nodeHandler } from './node.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', process.env.SITE_DIR || 'dist');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
  console.error('Falta o build do site. Corre primeiro: npm run build');
  process.exit(1);
}
const root = fs.realpathSync(ROOT);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
};
const ZIP = new Set(['.html', '.js', '.css', '.json', '.svg', '.xml', '.txt']);
const REDIRECTS = {
  '/index.html': '/', '/pages/index.html': '/', '/pages/servicosv2.html': '/servicos', '/pages/projetosv2.html': '/projetos',
  '/pages/portfoliov2.html': '/galeria', '/pages/treinadoresv2.html': '/treinadores', '/pages/parceriasv2.html': '/parcerias',
  '/pages/lojav2.html': '/loja', '/pages/noticiasv2.html': '/noticias', '/pages/contactsv2.html': '/contactos', '/equipa': '/treinadores', '/admin': '/admin/',
};

export const ADMIN_CSP =
  "default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https://*.vercel-storage.com https://vercel.com; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'";

/** Caminho real dentro da pasta do site, ou null (bloqueia "..", ficheiros escondidos e atalhos para fora). */
function resolveSafe(urlPath) {
  if (/[\0\\:]/.test(urlPath)) return null;
  const parts = urlPath.split('/').filter(Boolean);
  if (parts.some((p) => p.startsWith('.'))) return null;
  const abs = path.resolve(root, ...parts);
  if (abs !== root && !abs.startsWith(root + path.sep)) return null;
  for (const c of [abs, path.join(abs, 'index.html')]) {
    try {
      const real = fs.realpathSync(c);
      if (fs.statSync(real).isFile() && real.startsWith(root + path.sep) && TYPES[path.extname(real).toLowerCase()]) return real;
    } catch {
      /* não existe */
    }
  }
  return null;
}

function send(req, res, file, status, url) {
  const ext = path.extname(file).toLowerCase();
  const { size } = fs.statSync(file);
  const admin = url.startsWith('/admin');
  const headers = {
    'Content-Type': TYPES[ext],
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'X-Frame-Options': admin ? 'DENY' : 'SAMEORIGIN',
    'Cache-Control': url.startsWith('/_app/') ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=86400',
    ...(admin ? { 'Content-Security-Policy': ADMIN_CSP, 'X-Robots-Tag': 'noindex, nofollow' } : {}),
    ...(process.env.NOINDEX ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
  };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end) return void res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
    res.writeHead(206, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return void res.end();
    return void fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
  }
  if (ZIP.has(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    res.writeHead(status, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    if (req.method === 'HEAD') return void res.end();
    return void fs.createReadStream(file).on('error', () => res.destroy()).pipe(zlib.createGzip()).pipe(res);
  }
  res.writeHead(status, { ...headers, 'Accept-Ranges': 'bytes', 'Content-Length': size });
  if (req.method === 'HEAD') return void res.end();
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

http
  .createServer(async (req, res) => {
    try {
      if (await nodeHandler(req, res)) return;
      if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end();
      const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (REDIRECTS[url]) return void res.writeHead(url === '/admin' || url === '/equipa' ? 302 : 301, { Location: REDIRECTS[url] }).end();
      const file = resolveSafe(url);
      if (file) return send(req, res, file, 200, url);
      if (/^\/noticias\/[^/]+\/?$/.test(url)) return send(req, res, path.join(root, 'spa.html'), 200, url);
      send(req, res, path.join(root, '404.html'), 404, url);
    } catch {
      if (!res.headersSent) res.writeHead(400);
      res.end();
    }
  })
  .listen(PORT, HOST, () => {
    console.log(`Vila Plus em http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}`);
    void announceSetup(`http://localhost:${PORT}`);
  });
