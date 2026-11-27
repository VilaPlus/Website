import { slugify } from '../shared/schema.js';
import { HttpError, lisbonDay } from './http.js';

/** Importa as aulas, os produtos e as notícias da Google Sheet antiga. */

const DAY = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
const time = (v) => {
  const m = /^(\d{1,2})[:h.](\d{2})$/.exec(String(v ?? '').trim());
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
};
const str = (v) => String(v ?? '').trim();
const yes = (v) => str(v).toUpperCase() === 'SIM';
const splitList = (v) => str(v).split(/[;,|]/).map((s) => s.trim()).filter(Boolean);
const file = (v) => {
  const s = str(v);
  if (!s || /^https?:\/\//i.test(s)) return s;
  return '/' + s.replace(/^(\.\.\/|\.\/)+/, '').replace(/^\/+/, '');
};

export async function fetchTab(sheetId, tab, fetchImpl = fetch) {
  if (!/^[\w-]{20,100}$/.test(String(sheetId))) throw new HttpError(400, 'Código da Google Sheet inválido.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetchImpl(`https://opensheet.elk.sh/${sheetId}/${encodeURIComponent(tab)}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    if (!Array.isArray(rows)) throw new Error('formato');
    return rows;
  } catch {
    throw new HttpError(502, `Não consegui ler a folha “${tab}” da Google Sheet.`);
  } finally {
    clearTimeout(timer);
  }
}

export function classesFromRows(rows) {
  const items = [];
  for (const r of rows) {
    const day = DAY[slugify(str(r.dia)).replace(/-feira$/, '')];
    const c = { name: str(r.aula), day, start: time(r.inicio), end: time(r.fim), trainer: '', room: '', active: yes(r.ativo) };
    if (c.name && day !== undefined && c.start && c.end && c.start < c.end) items.push(c);
  }
  return items;
}

export function productsFromRows(rows, categories) {
  const hasActive = rows.some((r) => 'ativo' in r);
  const known = new Map(categories.map((c) => [c.id, c]));
  const cats = [...categories];
  const items = [];
  for (const r of rows) {
    const name = str(r.nome);
    const image = file(r.imagem);
    if (!name || !image) continue;
    const category = slugify(r.categoria) || 'outros';
    if (!known.has(category)) {
      const c = { id: category, label: str(r.categoria) || 'Outros' };
      known.set(category, c);
      cats.push(c);
    }
    const price = Number.parseFloat(str(r.preco).replace(/\s|€/g, '').replace(',', '.'));
    items.push({
      id: slugify(r.id) || slugify(name), name: name.slice(0, 100), price: Number.isFinite(price) ? price : 0, oldPrice: 0, category, image,
      description: str(r.descricao).slice(0, 600), sizes: splitList(r.tamanhos), colors: splitList(r.cores),
      featured: yes(r.destaque), soldOut: false, visible: hasActive ? yes(r.ativo) : true,
    });
  }
  return { items, categories: cats };
}

export function newsFromRows(rows) {
  const items = [];
  for (const r of rows) {
    const title = str(r.titulo);
    if (!title) continue;
    const date = /^\d{4}-\d{2}-\d{2}/.exec(str(r.data))?.[0] ?? lisbonDay();
    items.push({
      title: title.slice(0, 120), category: (str(r.categoria) || 'Notícia').slice(0, 40), date, image: file(r.imagem),
      text: str(r.texto).replace(/\n+/g, '\n\n').slice(0, 12000),
      hashtags: [...new Set(str(r.hashtags).match(/#[^\s,#]+/g) ?? [])], visible: true, slug: slugify(r.slug) || slugify(title),
    });
  }
  return items.sort((a, b) => (a.date < b.date ? 1 : -1));
}
