import { Readable } from 'node:stream';
import { handle } from './app.js';
import { setupCode, setupNeeded } from './auth.js';
import { db } from './db.js';
import { serveMedia } from './media.js';

/** Liga a API a um servidor Node (usado no `npm run dev` e no `npm start`). Devolve true se tratou o pedido. */
export async function nodeHandler(req, res) {
  const path = (req.url ?? '/').split('?')[0];
  if (!path.startsWith('/api/') && !path.startsWith('/media/')) return false;
  const proto = req.headers['x-forwarded-proto']?.split(',')[0] ?? 'http';
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  // Só confia nos cabeçalhos de proxy quando o pedido vem deste computador (túnel ou proxy local).
  const remote = req.socket.remoteAddress ?? '';
  const local = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  if (!local) {
    for (const h of ['x-real-ip', 'cf-connecting-ip', 'x-forwarded-for', 'x-forwarded-host']) headers.delete(h);
    headers.set('x-real-ip', remote);
  }
  const hasBody = !['GET', 'HEAD'].includes(req.method ?? 'GET');
  let request;
  try {
    request = new Request(`${proto === 'https' ? 'https' : 'http'}://${req.headers.host ?? 'localhost'}${req.url}`, {
      method: req.method,
      headers,
      ...(hasBody ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
    });
  } catch {
    res.writeHead(400).end();
    return true;
  }
  const response = path.startsWith('/media/') ? await serveMedia(request, path.slice('/media/'.length)) : await handle(request);
  const out = {};
  response.headers.forEach((v, k) => {
    if (k !== 'set-cookie') out[k] = v;
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) out['set-cookie'] = cookies;
  res.writeHead(response.status, out);
  if (req.method === 'HEAD' || !response.body) {
    res.end();
  } else {
    Readable.fromWeb(response.body).on('error', () => res.destroy()).pipe(res);
  }
  return true;
}

/** Mostra na consola o código para criar a primeira conta. */
export async function announceSetup(origin) {
  try {
    const d = await db();
    if (!(await setupNeeded(d))) return;
    const code = await setupCode(d);
    console.log(`\n  Backoffice: ${origin}/admin/\n  Primeira conta — código de instalação: ${code}\n`);
  } catch (err) {
    console.warn('  Backoffice sem base de dados:', err instanceof Error ? err.message : err);
  }
}
