import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import defaults from '../shared/default-content.json';
import { DOCS, publicContent, validateDoc } from '../shared/schema.js';
import { handle } from './app.js';
import { setupCode } from './auth.js';
import { openDb } from './db.js';
import { sniff } from './media.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-'));
const HOST = 'http://vilaplus.test';
let db;

const SHEETS = {
  Aulas: [
    { dia: 'segunda', inicio: '9:00', fim: '9:45', aula: 'Circuito', ativo: 'SIM' },
    { dia: 'Terça-feira', inicio: '19:15', fim: '20:00', aula: 'HIIT', ativo: 'NAO' },
  ],
  Produtos: [{ id: 'p1', categoria: 'Vestuário', nome: 'Camisola', preco: '29,5', imagem: 'assets/shop/camisola.jpg', tamanhos: 'S, M', cores: '', destaque: 'NAO', ativo: 'SIM' }],
  Noticias: [{ slug: 'natal', categoria: 'Evento', titulo: 'Natal', imagem: '', texto: 'Um\nDois', hashtags: '#a#b', data: '2025-12-24' }],
};

beforeAll(async () => {
  process.env.DATA_DIR = dir;
  db = await openDb({ env: {}, dataDir: dir });
  vi.stubGlobal('fetch', async (url) => Response.json(SHEETS[decodeURIComponent(String(url).split('/').pop())] ?? []));
});
afterAll(() => {
  db.close();
  vi.unstubAllGlobals();
  try {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    /* no Windows o ficheiro da base de dados pode demorar a ser libertado */
  }
});

/** Pedido à API. `as` é a sessão (cookie). */
async function call(method, url, body, { as, headers = {}, raw } = {}) {
  const isForm = body instanceof FormData;
  const res = await handle(
    new Request(HOST + url, {
      method,
      headers: { host: 'vilaplus.test', 'x-vp-admin': '1', ...(as ? { cookie: as } : {}), ...headers },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    }),
    { getDb: async () => db },
  );
  if (raw) return res;
  const data = await res.json().catch(() => null);
  return { status: res.status, data, cookie: res.headers.get('set-cookie')?.split(';')[0], setCookie: res.headers.get('set-cookie') };
}

const doc = async (key, as) => (await call('GET', '/api/admin/docs', undefined, { as })).data.docs.find((d) => d.key === key);
let admin;

describe('esquema', () => {
  it('o conteúdo de origem passa na validação, sem perder nada', () => {
    for (const d of DOCS) {
      const { value, errors } = validateDoc(d.key, defaults[d.key]);
      expect(errors, d.key).toEqual([]);
      expect(Object.keys(value).sort(), d.key).toEqual(Object.keys(defaults[d.key]).sort());
    }
    expect(DOCS.map((d) => d.key).sort()).toEqual(Object.keys(defaults).sort());
  });

  it('recusa endereços perigosos', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//mau.com', 'JaVaScRiPt:1', ' javascript:1']) {
      const { errors } = validateDoc('alert', { ...defaults.alert, url: bad });
      expect(errors.length, bad).toBeGreaterThan(0);
    }
    for (const bad of ['javascript:alert(1)', '"><script>', 'data:image/svg+xml,x']) {
      expect(validateDoc('settings', { ...defaults.settings, ogImage: bad }).errors.length, bad).toBeGreaterThan(0);
    }
    for (const ok of ['https://a.pt/x', '/loja', '#proposta', 'mailto:a@b.pt', 'tel:+351 931 999 690', '']) {
      expect(validateDoc('alert', { ...defaults.alert, url: ok }).errors, ok).toEqual([]);
    }
  });

  it('descarta campos desconhecidos e dá códigos únicos', () => {
    const { value } = validateDoc('faq', { ...defaults.faq, __proto__x: 1, items: [{ q: 'A', a: 'B', hack: 1 }] });
    expect(value).not.toHaveProperty('__proto__x');
    expect(value.items[0]).toEqual({ q: 'A', a: 'B' });
    const news = validateDoc('news', { items: [1, 2].map(() => ({ title: 'Olá Mundo', date: '2026-01-01' })) }).value;
    expect(news.items.map((n) => n.slug)).toEqual(['ola-mundo', 'ola-mundo-2']);
  });

  it('valida horas e aulas', () => {
    const week = { ...defaults.hours.week, 1: [{ start: '10:00', end: '09:00' }] };
    expect(validateDoc('hours', { ...defaults.hours, week }).errors.length).toBe(1);
    const overlap = { ...defaults.hours.week, 1: [{ start: '09:00', end: '12:00' }, { start: '11:00', end: '13:00' }] };
    expect(validateDoc('hours', { ...defaults.hours, week: overlap }).errors[0].message).toContain('sobrepostas');
    expect(validateDoc('classes', { items: [{ name: 'X', day: 9, start: '25:00', end: '1', active: true }] }).errors.length).toBeGreaterThan(1);
  });

  it('o público não vê escondidos, inativos nem notícias com data futura', () => {
    const c = publicContent(
      { ...defaults, news: { items: [{ title: 'a', date: '2026-01-02', visible: true }, { title: 'b', date: '2025-12-31', visible: true }, { title: 'c', date: '', visible: false }] }, classes: { items: [{ active: false }, { active: true }] } },
      '2026-01-01',
    );
    expect(c.news.items.map((n) => n.title)).toEqual(['b']);
    expect(c.classes.items).toHaveLength(1);
  });
});

describe('primeira conta', () => {
  it('só com o código certo, e só uma vez', async () => {
    expect((await call('GET', '/api/auth/me')).data).toEqual({ user: null, setup: true });
    const body = { name: 'Dona', email: 'Dona@Vila.pt', password: 'uma-palavra-boa-1' };
    expect((await call('POST', '/api/auth/setup', { ...body, code: 'errado' })).status).toBe(403);
    const code = await setupCode(db, {});
    expect((await call('POST', '/api/auth/setup', { ...body, code, password: 'curta' })).status).toBe(400);
    const ok = await call('POST', '/api/auth/setup', { ...body, code });
    expect(ok.status).toBe(200);
    expect(ok.data.imported).toEqual({ classes: 2, products: 1, news: 1 });
    expect(ok.setCookie).toMatch(/HttpOnly; SameSite=Lax/);
    admin = ok.cookie;
    expect((await call('POST', '/api/auth/setup', { ...body, email: 'x@y.pt', code })).status).toBe(409);
    expect((await call('GET', '/api/auth/me', undefined, { as: admin })).data.user).toMatchObject({ email: 'dona@vila.pt', role: 'admin' });
  });

  it('na Vercel exige a variável ADMIN_SETUP_CODE', async () => {
    expect(await setupCode(db, { VERCEL: '1' })).toBeNull();
    expect(await setupCode(db, { VERCEL: '1', ADMIN_SETUP_CODE: 'abc' })).toBe('abc');
  });

  it('importou a Google Sheet e o site passou a usar o backoffice', async () => {
    const { data } = await call('GET', '/api/content');
    expect(data.content.settings.dataSource).toBe('backoffice');
    expect(data.content.classes.items.map((c) => c.name)).toEqual(['Circuito']);
    expect(data.content.products.items[0]).toMatchObject({ id: 'p1', price: 29.5, image: '/assets/shop/camisola.jpg', sizes: ['S', 'M'], category: 'vestuario' });
    expect(data.content.news.items[0]).toMatchObject({ slug: 'natal', text: 'Um\n\nDois', hashtags: ['#a', '#b'] });
  });
});

describe('sessão', () => {
  it('a palavra-passe nunca fica em texto', async () => {
    const u = await db.get('SELECT pass FROM users');
    expect(u.pass).toMatch(/^scrypt\$/);
    expect(u.pass).not.toContain('uma-palavra');
    const s = await db.get('SELECT token FROM sessions');
    expect(admin).not.toContain(s.token); // só o resumo do código fica guardado
  });

  it('recusa quem não tem sessão, em todas as rotas privadas', async () => {
    for (const [m, u] of [['GET', '/api/admin/docs'], ['PUT', '/api/admin/docs/faq'], ['POST', '/api/admin/publish'], ['GET', '/api/admin/messages'], ['GET', '/api/admin/users'], ['GET', '/api/admin/backup'], ['GET', '/api/admin/files/x'], ['POST', '/api/admin/media'], ['DELETE', '/api/admin/media/x'], ['GET', '/api/admin/overview'], ['GET', '/api/content?draft=1']]) {
      expect((await call(m, u, m === 'GET' ? undefined : {})).status, `${m} ${u}`).toBe(401);
      expect((await call(m, u, m === 'GET' ? undefined : {}, { as: 'vp_session=inventada' })).status).toBe(401);
    }
  });

  it('recusa pedidos vindos de outros sites', async () => {
    expect((await call('POST', '/api/admin/publish', {}, { as: admin, headers: { origin: 'https://mau.com' } })).status).toBe(403);
    expect((await call('POST', '/api/admin/publish', {}, { as: admin, headers: { 'x-vp-admin': '' } })).status).toBe(403);
    expect((await call('POST', '/api/auth/login', {}, { headers: { 'x-vp-admin': '' } })).status).toBe(403);
    expect((await call('POST', '/api/admin/publish', {}, { as: admin, headers: { origin: HOST } })).status).toBe(200);
  });

  it('em HTTPS o cookie é Secure e preso ao site', async () => {
    const r = await call('POST', '/api/auth/login', { email: 'dona@vila.pt', password: 'uma-palavra-boa-1' }, { headers: { 'x-forwarded-proto': 'https' } });
    expect(r.setCookie).toMatch(/^__Host-vp_session=.*Path=\/; HttpOnly; SameSite=Lax; .*Secure/);
  });

  it('bloqueia depois de várias tentativas erradas', async () => {
    const tries = [];
    for (let i = 0; i < 10; i++) tries.push((await call('POST', '/api/auth/login', { email: 'vitima@vila.pt', password: `x${i}` }, { headers: { 'x-real-ip': '9.9.9.9' } })).status);
    expect(tries.slice(0, 8).every((s) => s === 401)).toBe(true);
    expect(tries.slice(8)).toEqual([429, 429]);
  });

  it('sair termina a sessão', async () => {
    const { cookie } = await call('POST', '/api/auth/login', { email: 'DONA@vila.pt ', password: 'uma-palavra-boa-1' });
    expect((await call('GET', '/api/admin/docs', undefined, { as: cookie })).status).toBe(200);
    await call('POST', '/api/auth/logout', {}, { as: cookie });
    expect((await call('GET', '/api/admin/docs', undefined, { as: cookie })).status).toBe(401);
  });
});

describe('editar e publicar', () => {
  it('guardar não muda o site; publicar muda', async () => {
    const before = await doc('cta', admin);
    const saved = await call('PUT', '/api/admin/docs/cta', { data: { ...before.data, title1: 'Novo título' }, rev: before.rev }, { as: admin });
    expect(saved.data.doc).toMatchObject({ pending: true, editedBy: 'Dona' });
    const v1 = (await call('GET', '/api/content')).data;
    expect(v1.content.cta.title1).toBe('Calça as sapatilhas.');
    expect((await call('GET', '/api/content?draft=1', undefined, { as: admin })).data.content.cta.title1).toBe('Novo título');

    const pub = await call('POST', '/api/admin/publish', { keys: ['cta'] }, { as: admin });
    expect(pub.data.published).toEqual(['cta']);
    const v2 = (await call('GET', '/api/content')).data;
    expect(v2.content.cta.title1).toBe('Novo título');
    expect(v2.version).not.toBe(v1.version);
  });

  it('responde 304 quando nada mudou', async () => {
    const res = await call('GET', '/api/content', undefined, { raw: true });
    const again = await call('GET', '/api/content', undefined, { raw: true, headers: { 'if-none-match': res.headers.get('etag') } });
    expect(again.status).toBe(304);
  });

  it('não deixa duas pessoas escreverem por cima uma da outra', async () => {
    const d = await doc('faq', admin);
    const put = (title, rev) => call('PUT', '/api/admin/docs/faq', { data: { ...d.data, title }, rev }, { as: admin });
    expect((await put('A', d.rev)).status).toBe(200);
    expect((await put('B', d.rev)).status).toBe(409);
    // também quando o documento ainda nunca tinha sido guardado
    const m = await doc('menu', admin);
    expect(m.rev).toBe(0);
    const putMenu = (cta) => call('PUT', '/api/admin/docs/menu', { data: { ...m.data, cta }, rev: 0 }, { as: admin });
    expect((await putMenu('Vem')).status).toBe(200);
    expect((await putMenu('Anda')).status).toBe(409);
    await call('POST', '/api/admin/discard', { keys: ['menu'] }, { as: admin });
  });

  it('descartar volta ao publicado; repor traz a versão antiga como rascunho', async () => {
    await call('POST', '/api/admin/discard', { keys: ['faq'] }, { as: admin });
    expect(await doc('faq', admin)).toMatchObject({ pending: false, data: { title: 'Perguntas frequentes' } });
    const { data } = await call('GET', '/api/admin/revisions?key=faq', undefined, { as: admin });
    const r = await call('POST', `/api/admin/revisions/${data.revisions[0].id}/restore`, {}, { as: admin });
    expect(r.data.doc).toMatchObject({ key: 'faq', pending: true, data: { title: 'A' } });
    await call('POST', '/api/admin/discard', { keys: ['faq'] }, { as: admin });
  });

  it('voltar a escrever o que está publicado deixa de contar como alteração', async () => {
    const d = await doc('theme', admin);
    const a = await call('PUT', '/api/admin/docs/theme', { data: { ...d.data, gold: '#ffffff' }, rev: d.rev }, { as: admin });
    expect(a.data.doc.pending).toBe(true);
    const b = await call('PUT', '/api/admin/docs/theme', { data: d.data, rev: a.data.doc.rev }, { as: admin });
    expect(b.data.doc.pending).toBe(false);
  });

  it('recusa dados inválidos e diz em que campo', async () => {
    const d = await doc('contact', admin);
    const r = await call('PUT', '/api/admin/docs/contact', { data: { ...d.data, email: 'nada', whatsapp: '+351 9' }, rev: d.rev }, { as: admin });
    expect(r.status).toBe(422);
    expect(r.data.errors.map((e) => e.path).sort()).toEqual(['email', 'whatsapp']);
    expect((await call('PUT', '/api/admin/docs/nada', { data: {} }, { as: admin })).status).toBe(404);
  });
});

describe('contas e permissões', () => {
  let desk;
  let deskId;
  it('cria conta com palavra-passe provisória, que tem de ser mudada', async () => {
    const r = await call('POST', '/api/admin/users', { name: 'Receção', email: 'r@vila.pt', role: 'rececao' }, { as: admin });
    expect(r.data.password.length).toBeGreaterThanOrEqual(12);
    desk = (await call('POST', '/api/auth/login', { email: 'r@vila.pt', password: r.data.password })).cookie;
    expect((await call('GET', '/api/admin/docs', undefined, { as: desk })).status).toBe(403);
    expect((await call('POST', '/api/auth/password', { current: 'x', password: 'outra-palavra-boa' }, { as: desk })).status).toBe(400);
    expect((await call('POST', '/api/auth/password', { current: r.data.password, password: 'outra-palavra-boa' }, { as: desk })).status).toBe(200);
    expect((await call('GET', '/api/admin/docs', undefined, { as: desk })).status).toBe(200);
    deskId = (await db.get("SELECT id FROM users WHERE email = 'r@vila.pt'")).id;
  });

  it('a receção mexe nas aulas mas não nos textos, nas contas nem nas cópias', async () => {
    const c = await doc('classes', desk);
    expect((await call('PUT', '/api/admin/docs/classes', { data: c.data, rev: c.rev }, { as: desk })).status).toBe(200);
    const h = await doc('home', desk);
    expect((await call('PUT', '/api/admin/docs/home', { data: h.data, rev: h.rev }, { as: desk })).status).toBe(403);
    for (const [m, u] of [['GET', '/api/admin/users'], ['POST', '/api/admin/users'], ['GET', '/api/admin/backup'], ['POST', '/api/admin/backup'], ['GET', '/api/admin/revisions'], ['POST', '/api/admin/import-sheet'], ['DELETE', '/api/admin/media/x']]) {
      expect((await call(m, u, m === 'GET' ? undefined : {}, { as: desk })).status, `${m} ${u}`).toBe(403);
    }
  });

  it('a receção não publica o que não pode editar', async () => {
    const h = await doc('home', admin);
    await call('PUT', '/api/admin/docs/home', { data: { ...h.data, ctaPrimary: 'Vem daí' }, rev: h.rev }, { as: admin });
    expect((await call('POST', '/api/admin/publish', { keys: ['home'] }, { as: desk })).status).toBe(403);
    expect((await call('GET', '/api/content')).data.content.home.ctaPrimary).toBe('Inscreve-te já');
    await call('POST', '/api/admin/discard', { keys: ['home'] }, { as: desk });
    expect((await doc('home', admin)).pending).toBe(true);
  });

  it('há sempre um administrador, e ninguém se apaga a si próprio', async () => {
    const me = (await call('GET', '/api/auth/me', undefined, { as: admin })).data.user;
    expect((await call('PATCH', `/api/admin/users/${me.id}`, { role: 'editor' }, { as: admin })).status).toBe(409);
    expect((await call('PATCH', `/api/admin/users/${me.id}`, { active: false }, { as: admin })).status).toBe(409);
    expect((await call('DELETE', `/api/admin/users/${me.id}`, {}, { as: admin })).status).toBe(400);
    expect((await call('POST', '/api/admin/users', { name: 'X', email: 'x@v.pt', role: 'dono' }, { as: admin })).status).toBe(400);
  });

  it('desativar uma conta corta logo o acesso', async () => {
    await call('PATCH', `/api/admin/users/${deskId}`, { active: false }, { as: admin });
    expect((await call('GET', '/api/admin/docs', undefined, { as: desk })).status).toBe(401);
    expect((await call('POST', '/api/auth/login', { email: 'r@vila.pt', password: 'outra-palavra-boa' })).status).toBe(401);
  });
});

describe('mensagens e encomendas', () => {
  const form = (o) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.append(k, v);
    return f;
  };

  it('guarda mensagens e ignora robôs', async () => {
    expect((await call('POST', '/api/inbox', form({ _kind: 'contacto', name: 'Rui', email: 'rui@a.pt', subject: 'Planos', message: 'Olá <b>' }))).status).toBe(200);
    expect((await call('POST', '/api/inbox', form({ _gotcha: 'x', name: 'Robô', email: 'b@b.pt' }))).status).toBe(200);
    expect((await call('POST', '/api/inbox', form({ message: 'anónimo' }))).status).toBe(400);
    const { data } = await call('GET', '/api/admin/messages', undefined, { as: admin });
    expect(data.messages).toHaveLength(1);
    expect(data.messages[0]).toMatchObject({ kind: 'contacto', name: 'Rui', subject: 'Planos', status: 'nova', data: { message: 'Olá <b>' } });
  });

  it('guarda o CV e só quem tem sessão o descarrega', async () => {
    const f = form({ _kind: 'candidatura', nome: 'Ana', email: 'ana@a.pt' });
    f.append('cv_file', new File(['%PDF-1.4 teste'], 'cv da ana.pdf', { type: 'application/pdf' }));
    await call('POST', '/api/inbox', f);
    const { data } = await call('GET', '/api/admin/messages', undefined, { as: admin });
    const m = data.messages.find((x) => x.kind === 'candidatura');
    expect((await call('GET', `/api/admin/files/${m.file_id}`)).status).toBe(401);
    const res = await call('GET', `/api/admin/files/${m.file_id}`, undefined, { as: admin, raw: true });
    expect(res.headers.get('content-disposition')).toContain('attachment');
    expect(await res.text()).toBe('%PDF-1.4 teste');
    await call('DELETE', `/api/admin/messages/${m.id}`, {}, { as: admin });
    expect(await db.get('SELECT id FROM files WHERE id = ?', m.file_id)).toBeNull();
  });

  it('muda estado e notas', async () => {
    const { data } = await call('GET', '/api/admin/messages', undefined, { as: admin });
    const id = data.messages[0].id;
    expect((await call('PATCH', `/api/admin/messages/${id}`, { status: 'respondida', notes: 'liguei' }, { as: admin })).status).toBe(200);
    expect((await call('PATCH', `/api/admin/messages/${id}`, { status: 'xpto' }, { as: admin })).status).toBe(400);
    expect(await db.get('SELECT status, notes FROM messages WHERE id = ?', id)).toEqual({ status: 'respondida', notes: 'liguei' });
  });

  it('o preço da encomenda é o da loja, não o que o browser manda', async () => {
    const r = await call('POST', '/api/orders', { items: [{ productId: 'p1', name: 'Grátis!', price: 0.01, qty: 2, size: 'M' }] });
    expect(r.data.code).toMatch(/^VP-\d{6}-[0-9A-F]{4}$/);
    const { data } = await call('GET', '/api/admin/orders', undefined, { as: admin });
    expect(data.orders[0]).toMatchObject({ total: 59, items: [{ name: 'Camisola', price: 29.5, qty: 2, size: 'M' }] });
    expect((await call('POST', '/api/orders', { items: [] })).status).toBe(400);
  });

  it('limita o envio repetido', async () => {
    const codes = [];
    for (let i = 0; i < 14; i++) codes.push((await call('POST', '/api/inbox', form({ name: 'Spam', email: 's@s.pt' }), { headers: { 'x-real-ip': '7.7.7.7' } })).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(12);
    expect(codes.at(-1)).toBe(429);
  });

  it('conta visitas sem guardar nada da pessoa', async () => {
    for (const p of ['/', '/', '/loja/', '/admin', '/../x', '/noticias/natal']) await call('POST', '/api/hit', { path: p });
    const rows = await db.all('SELECT path, n FROM hits ORDER BY path');
    expect(rows.map((r) => [r.path, Number(r.n)])).toEqual([['/', 2], ['/loja', 1], ['/noticias/natal', 1]]);
  });
});

describe('ficheiros', () => {
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  it('reconhece o tipo pelo conteúdo, não pelo nome', () => {
    expect(sniff(PNG)).toBe('image/png');
    expect(sniff(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
    expect(sniff(new TextEncoder().encode('<!doctype html><script>'))).toBeNull();
  });

  it('carrega, mostra no conteúdo, protege os usados e apaga os outros', async () => {
    const f = new FormData();
    f.append('file', new File([PNG], '../../foto.png', { type: 'image/png' }));
    f.append('width', '800');
    f.append('height', '600');
    const { data } = await call('POST', '/api/admin/media', f, { as: admin });
    expect(data.media.url).toMatch(/^\/media\/[0-9a-f-]{36}\.png$/);
    expect((await call('GET', '/api/content')).data.media[data.media.url]).toEqual({ w: 800, h: 600 });
    expect(fs.existsSync(path.join(dir, 'media', path.basename(data.media.url)))).toBe(true);

    const s = await doc('popup', admin);
    await call('PUT', '/api/admin/docs/popup', { data: { ...s.data, image: data.media.url }, rev: s.rev }, { as: admin });
    const blocked = await call('DELETE', `/api/admin/media/${data.media.id}`, {}, { as: admin });
    expect(blocked.status).toBe(409);
    expect(blocked.data.used).toEqual(['popup']);
    await call('POST', '/api/admin/discard', { keys: ['popup'] }, { as: admin });
    expect((await call('DELETE', `/api/admin/media/${data.media.id}`, {}, { as: admin })).status).toBe(200);
    expect(fs.existsSync(path.join(dir, 'media', path.basename(data.media.url)))).toBe(false);
  });

  it('recusa ficheiros disfarçados', async () => {
    const f = new FormData();
    f.append('file', new File(['<script>alert(1)</script>'], 'foto.png', { type: 'image/png' }));
    expect((await call('POST', '/api/admin/media', f, { as: admin })).status).toBe(415);
  });
});

describe('cópia de segurança', () => {
  it('exporta e volta a carregar como rascunho', async () => {
    const res = await call('GET', '/api/admin/backup', undefined, { as: admin, raw: true });
    const backup = await res.json();
    expect(JSON.stringify(backup)).not.toContain('scrypt$');
    backup.content.cta.title1 = 'Da cópia';
    const r = await call('POST', '/api/admin/backup', backup, { as: admin });
    expect(r.status).toBe(200);
    expect(await doc('cta', admin)).toMatchObject({ pending: true, data: { title1: 'Da cópia' } });
    expect((await call('GET', '/api/content')).data.content.cta.title1).toBe('Novo título');
    expect((await call('POST', '/api/admin/backup', { nada: 1 }, { as: admin })).status).toBe(400);
  });
});

describe('robustez', () => {
  it('pedidos estranhos não rebentam', async () => {
    expect((await call('GET', '/api/nada')).status).toBe(404);
    expect((await call('DELETE', '/api/content')).status).toBe(405);
    const bad = await handle(new Request(`${HOST}/api/auth/login`, { method: 'POST', headers: { 'x-vp-admin': '1' }, body: '{nope' }), { getDb: async () => db });
    expect(bad.status).toBe(400);
    expect((await call('GET', '/api/admin/files/%E0%A4%A', undefined, { as: admin })).status).toBe(400);
  });

  it('sem base de dados responde 503 em vez de falhar', async () => {
    const { NoDatabaseError } = await import('./db.js');
    const res = await handle(new Request(`${HOST}/api/auth/me`), {
      getDb: async () => {
        throw new NoDatabaseError();
      },
    });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ setupDatabase: true });
    await expect(openDb({ env: { VERCEL: '1' } })).rejects.toBeInstanceOf(NoDatabaseError);
  });

  it('funciona com o endereço reescrito pela Vercel', async () => {
    const res = await handle(new Request(`${HOST}/api/index?__path=auth/me`), { getDb: async () => db });
    expect((await res.json()).setup).toBe(false);
  });
});
