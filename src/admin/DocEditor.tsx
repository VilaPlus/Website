import { ArrowLeft, Copy, Eye, EyeOff, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DOC, emptyItem, lisbonToday, type Collection, type FieldError } from '../../shared/schema.js';
import { normalizeText } from '../lib/format';
import type { Data } from './api';
import { go, useAdmin } from './ctx';
import { ClassesEditor } from './editors/ClassesEditor';
import { Form, Sortable } from './fields/Fields';
import { Preview } from './Preview';
import { Empty, Page } from './ui';
import { day, euro, when } from './util';

const PREVIEW_KEY = 'vp:admin:preview';
const readPreview = () => {
  try {
    return localStorage.getItem(PREVIEW_KEY) !== '0';
  } catch {
    return true;
  }
};

/** Editor de um documento: formulário, lista de itens ou as duas coisas, com pré-visualização ao lado. */
export function DocEditor({ docKey, item }: { docKey: string; item?: string }) {
  const { docs, edits, errors, edit, revert, save, publish, discard, confirm } = useAdmin();
  const def = DOC[docKey];
  const state = docs[docKey];
  const data = edits[docKey] ?? state.data;
  const errs = errors[docKey] ?? [];
  const dirty = !!edits[docKey];
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(readPreview);
  const [tab, setTab] = useState(def.tabs?.[0].key ?? 'items');

  const set = (d: Data) => edit(docKey, d);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    await fn();
    setBusy(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save(docKey);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docKey, save]);

  const togglePreview = () => {
    const v = !preview;
    setPreview(v);
    try {
      localStorage.setItem(PREVIEW_KEY, v ? '1' : '0');
    } catch {
      /* ignorar */
    }
  };

  const items = Array.isArray(data.items) ? (data.items as Data[]) : [];
  const index = item !== undefined ? Number(item) : -1;
  const editing = def.collection && !def.editor && index >= 0 && index < items.length;
  const tabPage = def.tabs?.find((t) => t.key === tab);
  const path = def.tabs ? `/${tab}` : def.key === 'news' && editing && items[index].slug ? `/noticias/${String(items[index].slug)}` : (def.preview ?? '/');

  return (
    <div className="split" data-preview={preview || undefined}>
      <Page
        title={def.label}
        help={editing ? undefined : def.help}
        actions={
          <button type="button" className="b b--ghost hide-narrow" onClick={togglePreview} aria-pressed={preview}>
            {preview ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {preview ? 'Esconder site' : 'Ver site'}
          </button>
        }
      >
        {def.tabs && (
          <div className="tabs" role="tablist">
            {def.tabs.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} data-error={errs.some((e) => e.path.startsWith(`${t.key}.`)) || undefined}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        {def.collection && def.fields && !editing && (
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'items'} onClick={() => setTab('items')}>
              {def.collection.noun[1].replace(/^./, (c) => c.toUpperCase())}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'texts'} onClick={() => setTab('texts')} data-error={errs.some((e) => !e.path.startsWith('items')) || undefined}>
              Textos e opções
            </button>
          </div>
        )}

        {tabPage ? (
          <Form key={tab} fields={tabPage.fields} value={(data[tab] ?? {}) as Data} onChange={(v) => set({ ...data, [tab]: v })} path={tab} errors={errs} />
        ) : def.editor === 'classes' ? (
          <ClassesEditor items={items} onChange={(v) => set({ ...data, items: v })} errors={errs} fields={def.collection!.fields} />
        ) : editing ? (
          <ItemEditor key={index} collection={def.collection!} docKey={docKey} items={items} index={index} onChange={(v) => set({ ...data, items: v })} errors={errs} />
        ) : def.collection && tab === 'items' ? (
          <CollectionList collection={def.collection} docKey={docKey} items={items} onChange={(v) => set({ ...data, items: v })} errors={errs} />
        ) : (
          <Form fields={def.fields ?? []} value={data} onChange={set} errors={errs} />
        )}

        <footer className="save" data-dirty={dirty || undefined}>
          <span className="save-state" role="status">
            {dirty ? 'Por guardar' : state.pending ? `Rascunho de ${state.editedBy}, ${when(state.editedAt)}` : state.publishedAt ? `Publicado por ${state.publishedBy}, ${when(state.publishedAt)}` : 'Como no site'}
          </span>
          {dirty && (
            <button
              type="button"
              className="b b--ghost"
              disabled={busy}
              onClick={async () => {
                if (await confirm({ title: 'Desfazer o que escreveste?', text: 'Perdes as alterações que ainda não guardaste.', ok: 'Desfazer', danger: true })) revert(docKey);
              }}
            >
              Desfazer
            </button>
          )}
          {!dirty && state.pending && (
            <button
              type="button"
              className="b b--ghost"
              disabled={busy}
              onClick={async () => {
                if (await confirm({ title: 'Descartar o rascunho?', text: 'Volta a ficar como está no site.', ok: 'Descartar', danger: true })) await run(() => discard([docKey]));
              }}
            >
              Descartar rascunho
            </button>
          )}
          <button type="button" className="b" disabled={!dirty || busy} onClick={() => void run(() => save(docKey))}>
            Guardar
          </button>
          <button type="button" className="b b--primary" disabled={(!dirty && !state.pending) || busy} onClick={() => void run(() => publish([docKey]))}>
            Publicar
          </button>
        </footer>
      </Page>
      {preview && <Preview path={path} docKey={docKey} data={data} />}
    </div>
  );
}

/* ===== Lista ===== */
const asText = (key: string, v: unknown): string => {
  if (v === undefined || v === null || v === '') return '';
  if (key === 'price') return euro(Number(v));
  if (key === 'date') return day(String(v));
  return String(v);
};

function imageOf(c: Collection, it: Data): string {
  const own = c.image ? String(it[c.image] ?? '') : '';
  if (own) return own;
  const list = c.imageFromMedia ? (it[c.imageFromMedia] as { type: string; src: string; poster?: string }[] | undefined) : undefined;
  const first = list?.[0];
  return first ? (first.type === 'video' ? (first.poster ?? '') : first.src) : '';
}

function CollectionList({ collection: c, docKey, items, onChange, errors }: { collection: Collection; docKey: string; items: Data[]; onChange: (v: Data[]) => void; errors: FieldError[] }) {
  const { confirm, docs, edits } = useAdmin();
  const [q, setQ] = useState('');
  const today = lisbonToday();
  const hasVisible = c.fields.some((f) => f.name === 'visible');
  const term = normalizeText(q.trim());
  const catLabels = useMemo(() => {
    const f = c.fields.find((x) => x.name === 'category' && x.optionsFrom?.value);
    if (!f?.optionsFrom) return null;
    const list = (edits[f.optionsFrom.doc] ?? docs[f.optionsFrom.doc]?.data)?.[f.optionsFrom.path];
    return Array.isArray(list) ? new Map(list.map((x: Data) => [String(x.id), String(x.label)])) : null;
  }, [c.fields, docs, edits]);

  const add = () => {
    const it = emptyItem(c.fields);
    if (c.newFirst) onChange([it, ...items]);
    else onChange([...items, it]);
    go(`c/${docKey}/${c.newFirst ? 0 : items.length}`);
  };

  const row = (it: Data, i: number, handle?: React.ReactNode) => {
    const img = imageOf(c, it);
    const name = String(it[c.title] || `(sem ${c.title === 'q' ? 'pergunta' : 'nome'})`);
    const sub = (c.subtitle ?? []).map((k) => (k === 'category' && catLabels ? (catLabels.get(String(it[k])) ?? String(it[k] ?? '')) : asText(k, it[k]))).filter(Boolean).join(' · ');
    return (
      <div className="row" data-error={errors.some((e) => e.path.startsWith(`items.${i}.`)) || undefined} data-off={it.visible === false || undefined}>
        {handle}
        {(c.image || c.imageFromMedia) && (img ? <img src={encodeURI(img)} alt="" loading="lazy" className="thumb" /> : <span className="thumb" />)}
        <a href={`#/c/${docKey}/${i}`} className="row-main">
          <strong>{name}</strong>
          {sub && <small>{sub}</small>}
        </a>
        {it.visible === false && <span className="tag">Escondido</span>}
        {docKey === 'news' && it.visible !== false && String(it.date ?? '') > today && <span className="tag tag--blue">Agendada</span>}
        {it.soldOut === true && <span className="tag">Esgotado</span>}
        {it.featured === true && <span className="tag tag--blue">Destaque</span>}
        {hasVisible && (
          <button type="button" className="icon-btn" onClick={() => onChange(items.map((x, j) => (j === i ? { ...x, visible: x.visible === false } : x)))} aria-label={it.visible === false ? `Mostrar ${name}` : `Esconder ${name}`} title={it.visible === false ? 'Mostrar no site' : 'Esconder do site'}>
            {it.visible === false ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          title="Duplicar"
          aria-label={`Duplicar ${name}`}
          onClick={() => {
            const copy = structuredClone(it);
            for (const s of c.fields.filter((f) => f.type === 'slug')) copy[s.name] = '';
            copy[c.title] = `${name} (cópia)`;
            onChange([...items.slice(0, i + 1), copy, ...items.slice(i + 1)]);
          }}
        >
          <Copy aria-hidden />
        </button>
        <button
          type="button"
          className="icon-btn"
          title="Apagar"
          aria-label={`Apagar ${name}`}
          onClick={async () => {
            if (await confirm({ title: `Apagar “${name}”?`, text: 'Só sai do site quando publicares. Até lá podes desfazer.', ok: 'Apagar', danger: true })) onChange(items.filter((_, j) => j !== i));
          }}
        >
          <Trash2 aria-hidden />
        </button>
      </div>
    );
  };

  return (
    <>
      <div className="bar">
        <label className="search">
          <Search aria-hidden />
          <input className="in" type="search" placeholder="Procurar" aria-label="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button type="button" className="b b--primary" onClick={add}>
          <Plus aria-hidden /> Juntar {c.noun[0]}
        </button>
      </div>
      {!items.length ? (
        <Empty icon={<Plus aria-hidden />} title={`Ainda não há ${c.noun[1]}`} />
      ) : term || c.sortBy ? (
        <ul className="rows">
          {items
            .map((it, i) => ({ it, i }))
            .filter(({ it }) => !term || normalizeText(JSON.stringify(it)).includes(term))
            .sort((a, b) => (c.sortBy && !term ? String(b.it[c.sortBy.slice(1)] ?? '').localeCompare(String(a.it[c.sortBy.slice(1)] ?? '')) : 0))
            .map(({ it, i }) => (
              <li key={i}>{row(it, i)}</li>
            ))}
        </ul>
      ) : (
        <Sortable className="rows" items={items} onChange={onChange} itemKey={(_, i) => i}>
          {row}
        </Sortable>
      )}
    </>
  );
}

function ItemEditor({ collection: c, docKey, items, index, onChange, errors }: { collection: Collection; docKey: string; items: Data[]; index: number; onChange: (v: Data[]) => void; errors: FieldError[] }) {
  const it = items[index];
  return (
    <>
      <div className="crumb">
        <a className="b b--ghost b--sm" href={`#/c/${docKey}`}>
          <ArrowLeft aria-hidden /> Voltar à lista
        </a>
        <strong>{String(it[c.title] || `Novo: ${c.noun[0]}`)}</strong>
      </div>
      <Form fields={c.fields} value={it} onChange={(v) => onChange(items.map((x, j) => (j === index ? v : x)))} path={`items.${index}`} errors={errors} />
    </>
  );
}
