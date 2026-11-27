import { randomBytes, randomUUID } from 'node:crypto';
import { CAN, canEdit, DOC, DOCS } from '../shared/schema.js';
import * as auth from './auth.js';
import * as content from './content.js';
import { db as sharedDb, NoDatabaseError } from './db.js';
import { addAttempt, clientKey, HttpError, json, lisbonDay, nowIso, rateLimit, readJson } from './http.js';
import * as media from './media.js';
import { classesFromRows, fetchTab, newsFromRows, productsFromRows } from './sheet.js';

/**
 * API do site e do backoffice. Recebe um Request e devolve um Response (formato standard da Web),
 * por isso corre igual na Vercel, no `npm run dev` e num servidor Node.
 */

const MESSAGE_STATUS = ['nova', 'lida', 'respondida', 'arquivada'];
const ORDER_STATUS = ['nova', 'confirmada', 'pronta', 'entregue', 'cancelada'];
const KINDS = ['contacto', 'candidatura', 'projeto', 'parceria', 'prozis', 'encomenda', 'outro'];
const PAGES = new Set(['/', '/servicos', '/projetos', '/galeria', '/treinadores', '/parcerias', '/loja', '/noticias', '/contactos']);
const FILE_TYPES = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

const routes = [];
const on = (method, pattern, handler, opts = {}) =>
  routes.push({ method, re: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), handler, ...opts });

const audit = (db, user, action, detail = '') => db.run('INSERT INTO audit (user, action, detail, at) VALUES (?, ?, ?, ?)', user?.name ?? null, action, String(detail).slice(0, 300), nowIso());

/* ================= Público ================= */
on('GET', '/api/content', async ({ db, req, url, user }) => {
  const draft = url.searchParams.get('draft') === '1';
  if (draft && !(await user())) throw new HttpError(401, 'Sessão terminada.');
  const payload = await content.sitePayload(db, { draft });
  const etag = `"${payload.version}"`;
  const headers = draft ? {} : { ETag: etag, 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=300' };
  if (!draft && req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return json(payload, { headers });
});

on('POST', '/api/inbox', async ({ db, req }) => {
  const key = `inbox:${clientKey(req)}`;
  await rateLimit(db, key, 12, 10 * 60e3);
  const size = Number(req.headers.get('content-length') ?? 0);
  if (size > 2 * 1024 * 1024) throw new HttpError(413, 'Mensagem demasiado grande.');
  let form;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, 'Pedido inválido.');
  }
  if (String(form.get('_gotcha') ?? '')) return json({ ok: true }); // robô
  await addAttempt(db, key);

  const data = {};
  let file = null;
  let count = 0;
  for (const [k, v] of form.entries()) {
    if (k.startsWith('_') || ++count > 40) continue;
    if (v instanceof File) {
      if (v.size && !file) file = v;
      continue;
    }
    const value = String(v).trim().slice(0, 5000);
    if (value) data[String(k).slice(0, 60)] = value;
  }
  const pick = (...names) => names.map((n) => data[n]).find(Boolean) ?? '';
  const email = pick('email').slice(0, 120);
  const name = pick('name', 'nome', 'empresa').slice(0, 120);
  if (!name && !email) throw new HttpError(400, 'Faltam os teus dados.');
  const kind = KINDS.includes(String(form.get('_kind'))) ? String(form.get('_kind')) : 'outro';

  const id = randomUUID();
  let fileId = null;
  const ops = [];
  if (file && file.size <= 1024 * 1024) {
    const ext = String(file.name).toLowerCase().split('.').pop();
    if (FILE_TYPES[ext]) {
      fileId = randomUUID();
      const bytes = new Uint8Array(await file.arrayBuffer());
      ops.push(['INSERT INTO files (id, name, type, data, created_at) VALUES (?, ?, ?, ?, ?)', fileId, String(file.name).replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 120), FILE_TYPES[ext], bytes, nowIso()]);
    }
  }
  ops.push([
    'INSERT INTO messages (id, kind, name, email, phone, subject, data, file_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, kind, name, email, pick('phone', 'telefone').slice(0, 40), (pick('subject', 'area', 'produto') || String(form.get('_subject') ?? '')).slice(0, 160), JSON.stringify(data), fileId, nowIso(),
  ]);
  await db.batch(ops);
  return json({ ok: true });
});

on('POST', '/api/orders', async ({ db, req }) => {
  const key = `order:${clientKey(req)}`;
  await rateLimit(db, key, 15, 10 * 60e3);
  const body = await readJson(req);
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 60) throw new HttpError(400, 'Encomenda inválida.');
  await addAttempt(db, key);
  const site = await content.publishedContent(db);
  const fromShop = site.settings.dataSource === 'backoffice';
  const catalog = new Map(site.products.items.map((p) => [p.id, p]));
  const items = body.items.map((i) => {
    const p = fromShop ? catalog.get(String(i.productId)) : null;
    const s = (v, n) => (v ? String(v).trim().slice(0, n) : '');
    // com a loja no backoffice, o preço é sempre o nosso e não o que o browser diz
    const price = p ? Number(p.price) : Math.max(0, Math.min(10000, Number(i.price) || 0));
    return { productId: s(i.productId, 80), name: p?.name ?? s(i.name, 100), size: s(i.size, 30), color: s(i.color, 30), qty: Math.max(1, Math.min(99, Math.trunc(Number(i.qty)) || 1)), price };
  });
  const total = Math.round(items.reduce((n, i) => n + i.qty * i.price, 0) * 100) / 100;
  const code = `VP-${lisbonDay().slice(2).replace(/-/g, '')}-${randomBytes(2).toString('hex').toUpperCase()}`;
  await db.run('INSERT INTO orders (id, code, items, total, created_at) VALUES (?, ?, ?, ?, ?)', randomUUID(), code, JSON.stringify(items), total, nowIso());
  return json({ ok: true, code });
});

/** Contador de visitas: só página e dia. Sem cookies, sem IP, sem nada da pessoa. */
on('POST', '/api/hit', async ({ db, req }) => {
  const body = await readJson(req);
  const path = String(body.path ?? '').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const known = PAGES.has(path);
  if (!known && !/^\/noticias\/[a-z0-9-]{1,80}$/.test(path)) return json({ ok: true });
  // um robô não consegue encher a base de dados com endereços inventados
  if (!known && Number((await db.get('SELECT COUNT(*) AS n FROM hits WHERE day = ?', lisbonDay())).n) > 150) return json({ ok: true });
  await db.run('INSERT INTO hits (day, path, n) VALUES (?, ?, 1) ON CONFLICT (day, path) DO UPDATE SET n = n + 1', lisbonDay(), path);
  return json({ ok: true });
});

/* ================= Sessão ================= */
on('GET', '/api/auth/me', async ({ db, user }) => {
  const u = await user();
  const pub = u && { id: u.id, name: u.name, email: u.email, role: u.role, mustChange: u.mustChange };
  return json({ user: pub, setup: !u && (await auth.setupNeeded(db)) });
});

on('POST', '/api/auth/setup', async ({ db, req }) => {
  auth.checkOrigin(req);
  const id = await auth.createFirstUser(db, req, await readJson(req));
  const me = await db.get('SELECT name FROM users WHERE id = ?', id);
  // primeira vez: traz logo as aulas, os produtos e as notícias da Google Sheet
  let imported = null;
  try {
    imported = await importSheet(db, me);
  } catch {
    /* sem internet: dá para importar mais tarde */
  }
  await audit(db, me, 'primeira conta criada');
  return json({ ok: true, imported }, { headers: { 'Set-Cookie': await auth.startSession(db, req, id) } });
});

on('POST', '/api/auth/login', async ({ db, req }) => {
  auth.checkOrigin(req);
  const id = await auth.login(db, req, await readJson(req));
  return json({ ok: true }, { headers: { 'Set-Cookie': await auth.startSession(db, req, id) } });
});

on('POST', '/api/auth/logout', async ({ db, req }) => {
  auth.checkOrigin(req);
  return json({ ok: true }, { headers: { 'Set-Cookie': await auth.endSession(db, req) } });
});

on('POST', '/api/auth/password', async ({ db, req, me }) => {
  const body = await readJson(req);
  const key = `pw:${me.id}`;
  await rateLimit(db, key, 8, 15 * 60e3);
  const row = await db.get('SELECT pass FROM users WHERE id = ?', me.id);
  if (!(await auth.verifyPassword(body.current ?? '', row.pass))) {
    await addAttempt(db, key);
    throw new HttpError(400, 'A palavra-passe atual está errada.');
  }
  const pass = await auth.hashPassword(auth.checkPassword(body.password));
  await db.batch([
    ['UPDATE users SET pass = ?, must_change = 0 WHERE id = ?', pass, me.id],
    ['DELETE FROM sessions WHERE user_id = ? AND token <> ?', me.id, me.session], // sai dos outros dispositivos
  ]);
  return json({ ok: true });
}, { private: true, allowMustChange: true });

on('PATCH', '/api/auth/me', async ({ db, req, me }) => {
  const body = await readJson(req);
  await db.run('UPDATE users SET name = ? WHERE id = ?', auth.cleanName(body.name), me.id);
  return json({ ok: true });
}, { private: true });

/* ================= Conteúdo ================= */
on('GET', '/api/admin/docs', async ({ db }) => json({ docs: await content.adminDocs(db) }), { private: true });

on('PUT', '/api/admin/docs/:key', async ({ db, req, me, params }) => {
  const body = await readJson(req);
  const doc = await content.saveDraft(db, me, params.key, body.data, body.rev);
  return json({ doc });
}, { private: true });

on('POST', '/api/admin/publish', async ({ db, req, me }) => {
  const body = await readJson(req);
  const keys = await content.publish(db, me, Array.isArray(body.keys) ? body.keys.map(String) : null);
  if (keys.length) await audit(db, me, 'publicou', keys.map((k) => DOC[k]?.label ?? k).join(', '));
  return json({ published: keys, deploy: keys.length ? await triggerDeploy() : 'nada', docs: await content.adminDocs(db) });
}, { private: true });

on('POST', '/api/admin/discard', async ({ db, req, me }) => {
  const body = await readJson(req);
  const keys = await content.discard(db, me, (body.keys ?? []).map(String));
  if (keys.length) await audit(db, me, 'descartou rascunho', keys.map((k) => DOC[k]?.label ?? k).join(', '));
  return json({ discarded: keys, docs: await content.adminDocs(db) });
}, { private: true });

on('GET', '/api/admin/revisions', async ({ db, url }) => json({ revisions: await content.listRevisions(db, url.searchParams.get('key')) }), { private: true, roles: CAN.history });
on('GET', '/api/admin/revisions/:id', async ({ db, params }) => json(await content.getRevision(db, params.id)), { private: true, roles: CAN.history });
on('POST', '/api/admin/revisions/:id/restore', async ({ db, me, params }) => {
  const doc = await content.restore(db, me, params.id);
  await audit(db, me, 'repôs versão antiga', DOC[doc.key].label);
  return json({ doc });
}, { private: true, roles: CAN.history });

/* ================= Média ================= */
on('GET', '/api/admin/media', async ({ db }) => json({ media: await media.listMedia(db), blob: !!process.env.BLOB_READ_WRITE_TOKEN }), { private: true, roles: CAN.media });
on('POST', '/api/admin/media', async ({ db, req, me }) => {
  let form;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, 'Envio interrompido. Tenta outra vez.');
  }
  return json({ media: await media.upload(db, me, form) });
}, { private: true, roles: CAN.media });
on('POST', '/api/admin/media/blob', async ({ req }) => json(await media.blobToken(await readJson(req), req)), { private: true, roles: CAN.media });
on('POST', '/api/admin/media/register', async ({ db, req, me }) => json({ media: await media.registerBlob(db, me, await readJson(req)) }), { private: true, roles: CAN.media });
on('DELETE', '/api/admin/media/:id', async ({ db, me, params }) => {
  await media.deleteMedia(db, params.id);
  await audit(db, me, 'apagou ficheiro', params.id);
  return json({ ok: true });
}, { private: true, roles: CAN.mediaDelete });

/* ================= Mensagens ================= */
on('GET', '/api/admin/messages', async ({ db }) => {
  const rows = await db.all('SELECT * FROM messages ORDER BY created_at DESC LIMIT 1000');
  return json({ messages: rows.map((m) => ({ ...m, data: JSON.parse(m.data) })) });
}, { private: true, roles: CAN.inbox });

on('PATCH', '/api/admin/messages/:id', async ({ db, req, me, params }) => {
  const body = await readJson(req);
  const row = await db.get('SELECT id FROM messages WHERE id = ?', params.id);
  if (!row) throw new HttpError(404, 'Mensagem não encontrada.');
  if (body.status !== undefined) {
    if (!MESSAGE_STATUS.includes(body.status)) throw new HttpError(400, 'Estado inválido.');
    await db.run('UPDATE messages SET status = ?, updated_by = ? WHERE id = ?', body.status, me.name, params.id);
  }
  if (body.notes !== undefined) await db.run('UPDATE messages SET notes = ?, updated_by = ? WHERE id = ?', String(body.notes).slice(0, 4000), me.name, params.id);
  return json({ ok: true });
}, { private: true, roles: CAN.inbox });

on('DELETE', '/api/admin/messages/:id', async ({ db, me, params }) => {
  const row = await db.get('SELECT file_id FROM messages WHERE id = ?', params.id);
  if (!row) throw new HttpError(404, 'Mensagem não encontrada.');
  const ops = [['DELETE FROM messages WHERE id = ?', params.id]];
  if (row.file_id) ops.push(['DELETE FROM files WHERE id = ?', row.file_id]);
  await db.batch(ops);
  await audit(db, me, 'apagou mensagem');
  return json({ ok: true });
}, { private: true, roles: CAN.inbox });

on('GET', '/api/admin/files/:id', async ({ db, params }) => {
  const f = await db.get('SELECT * FROM files WHERE id = ?', params.id);
  if (!f) throw new HttpError(404, 'Ficheiro não encontrado.');
  return new Response(new Uint8Array(f.data), {
    headers: {
      'Content-Type': f.type,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
}, { private: true, roles: CAN.inbox });

/* ================= Encomendas ================= */
on('GET', '/api/admin/orders', async ({ db }) => {
  const rows = await db.all('SELECT * FROM orders ORDER BY created_at DESC LIMIT 1000');
  return json({ orders: rows.map((o) => ({ ...o, total: Number(o.total), items: JSON.parse(o.items) })) });
}, { private: true, roles: CAN.orders });

on('PATCH', '/api/admin/orders/:id', async ({ db, req, me, params }) => {
  const body = await readJson(req);
  if (!(await db.get('SELECT id FROM orders WHERE id = ?', params.id))) throw new HttpError(404, 'Encomenda não encontrada.');
  if (body.status !== undefined) {
    if (!ORDER_STATUS.includes(body.status)) throw new HttpError(400, 'Estado inválido.');
    await db.run('UPDATE orders SET status = ?, updated_by = ? WHERE id = ?', body.status, me.name, params.id);
  }
  for (const [k, max] of [['customer', 100], ['phone', 40], ['notes', 4000]]) {
    if (body[k] !== undefined) await db.run(`UPDATE orders SET ${k} = ?, updated_by = ? WHERE id = ?`, String(body[k]).slice(0, max), me.name, params.id);
  }
  return json({ ok: true });
}, { private: true, roles: CAN.orders });

on('DELETE', '/api/admin/orders/:id', async ({ db, me, params }) => {
  if (!(await db.run('DELETE FROM orders WHERE id = ?', params.id))) throw new HttpError(404, 'Encomenda não encontrada.');
  await audit(db, me, 'apagou encomenda');
  return json({ ok: true });
}, { private: true, roles: CAN.orders });

/* ================= Painel ================= */
on('GET', '/api/admin/overview', async ({ db, me }) => {
  const since = lisbonDay(new Date(Date.now() - 29 * 864e5));
  const [messages, orders, hits, pages, activity, mediaCount] = await Promise.all([
    db.get("SELECT COUNT(*) AS n FROM messages WHERE status = 'nova'"),
    db.get("SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS total FROM orders WHERE status = 'nova'"),
    db.all('SELECT day, SUM(n) AS n FROM hits WHERE day >= ? GROUP BY day ORDER BY day', since),
    db.all('SELECT path, SUM(n) AS n FROM hits WHERE day >= ? GROUP BY path ORDER BY n DESC LIMIT 6', since),
    CAN.history.includes(me.role) ? db.all('SELECT user, action, detail, at FROM audit ORDER BY id DESC LIMIT 8') : [],
    db.get('SELECT COUNT(*) AS n, COALESCE(SUM(size), 0) AS size FROM media'),
  ]);
  return json({
    newMessages: Number(messages.n),
    newOrders: Number(orders.n),
    newOrdersTotal: Number(orders.total),
    since,
    today: lisbonDay(),
    hits: hits.map((h) => ({ day: h.day, n: Number(h.n) })),
    pages: pages.map((p) => ({ path: p.path, n: Number(p.n) })),
    activity,
    media: { count: Number(mediaCount.n), size: Number(mediaCount.size) },
    system: {
      database: process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL ? 'Turso' : 'ficheiro local',
      storage: process.env.BLOB_READ_WRITE_TOKEN ? 'Vercel Blob' : 'pasta local',
      deployHook: !!process.env.DEPLOY_HOOK_URL,
    },
  });
}, { private: true });

/* ================= Contas ================= */
const admins = async (db) => Number((await db.get("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND active = 1")).n);

on('GET', '/api/admin/users', async ({ db }) => {
  const rows = await db.all('SELECT id, email, name, role, active, must_change, created_at, last_login FROM users ORDER BY name');
  return json({ users: rows.map((u) => ({ ...u, active: !!Number(u.active), must_change: !!Number(u.must_change) })) });
}, { private: true, roles: CAN.users });

on('POST', '/api/admin/users', async ({ db, req, me }) => {
  const body = await readJson(req);
  const email = auth.cleanEmail(body.email);
  const name = auth.cleanName(body.name);
  const role = auth.cleanRole(body.role);
  if (await db.get('SELECT id FROM users WHERE email = ?', email)) throw new HttpError(409, 'Já existe uma conta com esse email.');
  const password = auth.tempPassword();
  await db.run('INSERT INTO users (id, email, name, role, pass, must_change, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)', randomUUID(), email, name, role, await auth.hashPassword(password), nowIso());
  await audit(db, me, 'criou conta', email);
  return json({ ok: true, password });
}, { private: true, roles: CAN.users });

on('PATCH', '/api/admin/users/:id', async ({ db, req, me, params }) => {
  const body = await readJson(req);
  const u = await db.get('SELECT * FROM users WHERE id = ?', params.id);
  if (!u) throw new HttpError(404, 'Conta não encontrada.');
  const role = body.role !== undefined ? auth.cleanRole(body.role) : u.role;
  const active = body.active !== undefined ? !!body.active : !!Number(u.active);
  const name = body.name !== undefined ? auth.cleanName(body.name) : u.name;
  const losesAdmin = u.role === 'admin' && Number(u.active) && (role !== 'admin' || !active);
  if (losesAdmin && (await admins(db)) <= 1) throw new HttpError(409, 'Tem de haver sempre pelo menos um administrador.');
  const ops = [['UPDATE users SET role = ?, active = ?, name = ? WHERE id = ?', role, active ? 1 : 0, name, u.id]];
  if (!active) ops.push(['DELETE FROM sessions WHERE user_id = ?', u.id]);
  await db.batch(ops);
  await audit(db, me, 'alterou conta', u.email);
  return json({ ok: true });
}, { private: true, roles: CAN.users });

on('POST', '/api/admin/users/:id/reset', async ({ db, me, params }) => {
  const u = await db.get('SELECT id, email FROM users WHERE id = ?', params.id);
  if (!u) throw new HttpError(404, 'Conta não encontrada.');
  if (u.id === me.id) throw new HttpError(400, 'Para a tua própria conta usa “A minha conta”.');
  const password = auth.tempPassword();
  await db.batch([
    ['UPDATE users SET pass = ?, must_change = 1 WHERE id = ?', await auth.hashPassword(password), u.id],
    ['DELETE FROM sessions WHERE user_id = ?', u.id],
  ]);
  await audit(db, me, 'repôs palavra-passe', u.email);
  return json({ ok: true, password });
}, { private: true, roles: CAN.users });

on('DELETE', '/api/admin/users/:id', async ({ db, me, params }) => {
  const u = await db.get('SELECT * FROM users WHERE id = ?', params.id);
  if (!u) throw new HttpError(404, 'Conta não encontrada.');
  if (u.id === me.id) throw new HttpError(400, 'Não podes apagar a tua própria conta.');
  if (u.role === 'admin' && Number(u.active) && (await admins(db)) <= 1) throw new HttpError(409, 'Tem de haver sempre pelo menos um administrador.');
  await db.batch([
    ['DELETE FROM sessions WHERE user_id = ?', u.id],
    ['DELETE FROM users WHERE id = ?', u.id],
  ]);
  await audit(db, me, 'apagou conta', u.email);
  return json({ ok: true });
}, { private: true, roles: CAN.users });

/* ================= Google Sheet, cópias de segurança ================= */
async function importSheet(db, user) {
  const site = await content.publishedContent(db);
  const id = site.settings.sheetId;
  const [a, p, n] = await Promise.all(['Aulas', 'Produtos', 'Noticias'].map((t) => fetchTab(id, t)));
  const classes = { items: classesFromRows(a) };
  const shop = productsFromRows(p, site.products.categories);
  const news = { items: newsFromRows(n) };
  await content.putPublished(db, user, 'classes', classes, 'importado da Google Sheet');
  await content.putPublished(db, user, 'products', { ...site.products, ...shop }, 'importado da Google Sheet');
  await content.putPublished(db, user, 'news', news, 'importado da Google Sheet');
  await content.putPublished(db, user, 'settings', { ...site.settings, dataSource: 'backoffice' }, 'importado da Google Sheet');
  return { classes: classes.items.length, products: shop.items.length, news: news.items.length };
}

on('POST', '/api/admin/import-sheet', async ({ db, me }) => {
  const imported = await importSheet(db, me);
  await audit(db, me, 'importou da Google Sheet', JSON.stringify(imported));
  return json({ imported, docs: await content.adminDocs(db) });
}, { private: true, roles: CAN.sheet });

on('GET', '/api/admin/backup', async ({ db }) => {
  const body = { vilaplus: 1, at: nowIso(), content: await content.draftContent(db), published: await content.publishedContent(db) };
  return new Response(JSON.stringify(body, null, 1), {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="vilaplus-${lisbonDay()}.json"`, 'Cache-Control': 'no-store' },
  });
}, { private: true, roles: CAN.backup });

on('POST', '/api/admin/backup', async ({ db, req, me }) => {
  const body = await readJson(req);
  if (body.vilaplus !== 1 || !body.content) throw new HttpError(400, 'Este ficheiro não é uma cópia de segurança do Vila Plus.');
  const changed = [];
  for (const d of DOCS) {
    if (!body.content[d.key] || !canEdit(me.role, d.key)) continue;
    await content.saveDraft(db, me, d.key, body.content[d.key]); // entra como rascunho: revê-se antes de publicar
    changed.push(d.key);
  }
  await audit(db, me, 'carregou cópia de segurança');
  return json({ changed, docs: await content.adminDocs(db) });
}, { private: true, roles: CAN.backup });

/** Pede à Vercel um build novo, para o Google ver já os textos atualizados (opcional). */
async function triggerDeploy() {
  const hook = process.env.DEPLOY_HOOK_URL;
  if (!hook) return 'sem hook';
  try {
    const res = await fetch(hook, { method: 'POST', signal: AbortSignal.timeout(5000) });
    return res.ok ? 'pedido' : 'falhou';
  } catch {
    return 'falhou';
  }
}

/* ================= Entrada ================= */
export async function handle(req, { getDb = sharedDb } = {}) {
  const url = new URL(req.url);
  // Na Vercel o caminho original pode vir em ?__path= (regra de rewrite)
  const forwarded = url.searchParams.get('__path');
  const path = (forwarded ? `/api/${forwarded}` : url.pathname).replace(/\/+$/, '');
  try {
    const route = routes.find((r) => r.method === (req.method === 'HEAD' ? 'GET' : req.method) && r.re.test(path));
    if (!route) throw new HttpError(routes.some((r) => r.re.test(path)) ? 405 : 404, 'Não encontrado.');
    const db = await getDb();
    let cached;
    const user = async () => (cached === undefined ? (cached = await auth.currentUser(db, req)) : cached);
    let me = null;
    if (route.private) {
      if (!['GET', 'HEAD'].includes(req.method)) auth.checkOrigin(req);
      me = await user();
      if (!me) throw new HttpError(401, 'Sessão terminada. Entra outra vez.');
      if (me.mustChange && !route.allowMustChange) throw new HttpError(403, 'Escolhe primeiro uma palavra-passe nova.');
      if (route.roles && !route.roles.includes(me.role)) throw new HttpError(403, 'Não tens permissão para isto.');
    }
    const params = Object.fromEntries(Object.entries(route.re.exec(path).groups ?? {}).map(([k, v]) => [k, decodeURIComponent(v)]));
    return await route.handler({ db, req, url, params, me, user });
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message, ...(err.extra ?? {}) }, { status: err.status });
    if (err instanceof NoDatabaseError) return json({ error: 'Base de dados por configurar.', setupDatabase: true }, { status: 503 });
    if (err instanceof URIError) return json({ error: 'Endereço inválido.' }, { status: 400 });
    console.error('[api]', req.method, path, err);
    return json({ error: 'Algo correu mal no servidor. Tenta outra vez.' }, { status: 500 });
  }
}
