import { createHash } from 'node:crypto';
import defaults from '../shared/default-content.json' with { type: 'json' };
import { canEdit, DOC, DOCS, publicContent, validateDoc, withDefaults } from '../shared/schema.js';
import { HttpError, lisbonDay, nowIso } from './http.js';

const KEEP_REVISIONS = 60;

async function loadRows(db) {
  const rows = await db.all('SELECT * FROM docs');
  return Object.fromEntries(rows.map((r) => [r.key, r]));
}

/** Rascunho se existir, senão o publicado, senão o valor de origem. */
export async function draftContent(db) {
  const rows = await loadRows(db);
  const stored = {};
  for (const [k, r] of Object.entries(rows)) stored[k] = JSON.parse(r.draft ?? r.published ?? 'null');
  return withDefaults(defaults, stored);
}

export async function publishedContent(db) {
  const rows = await loadRows(db);
  const stored = {};
  for (const [k, r] of Object.entries(rows)) if (r.published) stored[k] = JSON.parse(r.published);
  return withDefaults(defaults, stored);
}

async function mediaIndex(db) {
  const out = {};
  for (const m of await db.all('SELECT url, thumb, poster, width, height FROM media')) {
    out[m.url] = { ...(m.width ? { w: Number(m.width), h: Number(m.height) } : {}), ...(m.thumb ? { thumb: m.thumb } : {}), ...(m.poster ? { poster: m.poster } : {}) };
  }
  return out;
}

const versionOf = (payload) => createHash('sha1').update(JSON.stringify(payload)).digest('hex').slice(0, 16);

/** O que o site mostra. `version` muda sempre que o conteúdo muda. */
export async function sitePayload(db, { draft = false } = {}) {
  const content = draft ? await draftContent(db) : await publishedContent(db);
  const body = { content: publicContent(content, lisbonDay()), media: await mediaIndex(db) };
  return { version: versionOf(body), ...body };
}

/** Estado de todos os documentos, para o backoffice. */
export async function adminDocs(db) {
  const rows = await loadRows(db);
  const draft = await draftContent(db);
  return DOCS.map((d) => {
    const r = rows[d.key];
    return {
      key: d.key,
      data: draft[d.key],
      rev: Number(r?.rev ?? 0),
      pending: !!r?.draft,
      editedAt: r?.draft_at ?? null,
      editedBy: r?.draft_by ?? null,
      publishedAt: r?.published_at ?? null,
      publishedBy: r?.published_by ?? null,
    };
  });
}

const addRevision = (key, data, action, user) => ['INSERT INTO revisions (key, data, action, user, at) VALUES (?, ?, ?, ?, ?)', key, data, action, user, nowIso()];
const trimRevisions = (key) => ['DELETE FROM revisions WHERE key = ? AND id NOT IN (SELECT id FROM revisions WHERE key = ? ORDER BY id DESC LIMIT ?)', key, key, KEEP_REVISIONS];

/** Guarda o rascunho. `rev` evita que duas pessoas escrevam por cima uma da outra. */
export async function saveDraft(db, user, key, data, rev) {
  if (!DOC[key]) throw new HttpError(404, 'Conteúdo desconhecido.');
  if (!canEdit(user.role, key)) throw new HttpError(403, 'Não tens permissão para editar isto.');
  const { value, errors } = validateDoc(key, data);
  if (errors.length) throw new HttpError(422, 'Há campos por corrigir.', { errors });
  const row = await db.get('SELECT rev, published FROM docs WHERE key = ?', key);
  // rev 0 = nunca foi guardado; se entretanto já existe, também é conflito
  if (rev !== undefined && Number(row?.rev ?? 0) !== Number(rev)) {
    throw new HttpError(409, 'Outra pessoa alterou isto entretanto. Recarrega a página para veres a versão mais recente.');
  }
  const text = JSON.stringify(value);
  const published = row?.published ?? JSON.stringify(validateDoc(key, defaults[key]).value);
  const draft = text === published ? null : text; // voltou ao que está publicado: já não há rascunho
  const now = nowIso();
  if (!row) {
    const n = await db.run(
      'INSERT INTO docs (key, draft, published, rev, draft_at, draft_by) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT (key) DO NOTHING',
      key, draft, published, now, user.name,
    );
    if (!n) throw new HttpError(409, 'Outra pessoa alterou isto entretanto. Recarrega a página.');
  } else {
    const n = await db.run('UPDATE docs SET draft = ?, rev = rev + 1, draft_at = ?, draft_by = ? WHERE key = ? AND rev = ?', draft, now, user.name, key, Number(row.rev));
    if (!n) throw new HttpError(409, 'Outra pessoa alterou isto entretanto. Recarrega a página.');
  }
  return docState(db, key);
}

async function docState(db, key) {
  return (await adminDocs(db)).find((d) => d.key === key);
}

/** Publica os rascunhos pedidos (ou todos os que a pessoa pode editar). */
export async function publish(db, user, keys) {
  const rows = await loadRows(db);
  const wanted = (keys?.length ? keys : Object.keys(rows)).filter((k) => rows[k]?.draft);
  const allowed = wanted.filter((k) => canEdit(user.role, k));
  if (wanted.length && !allowed.length) throw new HttpError(403, 'Não tens permissão para publicar isto.');
  const now = nowIso();
  const ops = [];
  for (const k of allowed) {
    ops.push(addRevision(k, rows[k].draft, 'publicado', user.name));
    ops.push(['UPDATE docs SET published = draft, draft = NULL, rev = rev + 1, published_at = ?, published_by = ? WHERE key = ?', now, user.name, k]);
    ops.push(trimRevisions(k));
  }
  if (ops.length) await db.batch(ops);
  return allowed;
}

/** Deita fora os rascunhos. */
export async function discard(db, user, keys) {
  const rows = await loadRows(db);
  const list = (keys ?? []).filter((k) => rows[k]?.draft && canEdit(user.role, k));
  const ops = list.flatMap((k) => [
    addRevision(k, rows[k].draft, 'rascunho descartado', user.name),
    ['UPDATE docs SET draft = NULL, rev = rev + 1, draft_at = NULL, draft_by = NULL WHERE key = ?', k],
    trimRevisions(k),
  ]);
  if (ops.length) await db.batch(ops);
  return list;
}

export async function listRevisions(db, key) {
  const rows = key
    ? await db.all('SELECT id, key, action, user, at, LENGTH(data) AS size FROM revisions WHERE key = ? ORDER BY id DESC LIMIT 60', key)
    : await db.all('SELECT id, key, action, user, at, LENGTH(data) AS size FROM revisions ORDER BY id DESC LIMIT 120');
  return rows.map((r) => ({ ...r, id: Number(r.id), size: Number(r.size) }));
}

export async function getRevision(db, id) {
  const r = await db.get('SELECT * FROM revisions WHERE id = ?', Number(id));
  if (!r) throw new HttpError(404, 'Versão não encontrada.');
  return { ...r, id: Number(r.id), data: JSON.parse(r.data) };
}

/** Repõe uma versão antiga como rascunho (só fica no site depois de publicar). */
export async function restore(db, user, id) {
  const r = await getRevision(db, id);
  return saveDraft(db, user, r.key, r.data);
}

/** Guarda um documento já publicado (importações e cópias de segurança). */
export async function putPublished(db, user, key, data, action) {
  const { value, errors } = validateDoc(key, data);
  if (errors.length) throw new HttpError(422, `${DOC[key].label}: ${errors[0].message}`, { errors });
  const text = JSON.stringify(value);
  const now = nowIso();
  await db.batch([
    [
      `INSERT INTO docs (key, draft, published, rev, published_at, published_by) VALUES (?, NULL, ?, 1, ?, ?)
       ON CONFLICT (key) DO UPDATE SET draft = NULL, published = excluded.published, rev = rev + 1, published_at = excluded.published_at, published_by = excluded.published_by`,
      key, text, now, user.name,
    ],
    addRevision(key, text, action, user.name),
    trimRevisions(key),
  ]);
}

export { defaults };
