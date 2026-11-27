import { History, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DOC, DOCS, HOME_SECTIONS, type Field } from '../../../shared/schema.js';
import { api, type Data, type DocState, type Revision } from '../api';
import { go, useAdmin } from '../ctx';
import { Dialog, Empty, Page } from '../ui';
import { diff, when, type Change } from '../util';

/** "items › 2 › title" → "Notícias › 2 › Título" */
function fieldNames(key: string, path: string): string {
  const d = DOC[key];
  let fields: Field[] | undefined = d?.fields;
  return path
    .split(' › ')
    .map((seg) => {
      if (/^\d+$/.test(seg)) return seg;
      const tab = d?.tabs?.find((t) => t.key === seg);
      if (tab) {
        fields = tab.fields;
        return tab.label;
      }
      if (seg === 'items' && d?.collection) {
        fields = d.collection.fields;
        return d.collection.noun[1].replace(/^./, (c) => c.toUpperCase());
      }
      const f: Field | undefined = fields?.find((x) => x.name === seg);
      if (f?.fields) fields = f.fields;
      return f?.label ?? { id: 'Secção', visible: 'Visível', src: 'Ficheiro', alt: 'Descrição', start: 'Início', end: 'Fim' }[seg] ?? seg;
    })
    .join(' › ');
}
const valueName = (v: string) => HOME_SECTIONS.find((h) => h.id === v)?.label ?? v;

export function HistoryScreen() {
  const { docs, edits, applyDocs, fail, toast, revert } = useAdmin();
  const [key, setKey] = useState('');
  const [list, setList] = useState<Revision[] | null>(null);
  const [open, setOpen] = useState<{ rev: Revision; changes: Change[] } | null>(null);

  const load = useCallback(() => {
    api<{ revisions: Revision[] }>('GET', `/admin/revisions${key ? `?key=${key}` : ''}`).then((r) => setList(r.revisions)).catch(fail);
  }, [fail, key]);
  useEffect(load, [load]);

  const view = async (rev: Revision) => {
    try {
      const full = await api<Revision & { data: Data }>('GET', `/admin/revisions/${rev.id}`);
      setOpen({ rev, changes: diff(edits[rev.key] ?? docs[rev.key]?.data, full.data) });
    } catch (err) {
      fail(err);
    }
  };

  const restore = async (rev: Revision) => {
    try {
      const { doc } = await api<{ doc: DocState }>('POST', `/admin/revisions/${rev.id}/restore`, {});
      revert(rev.key);
      applyDocs([doc]);
      toast('Versão reposta como rascunho. Publica para ir para o site.');
      go(`c/${rev.key}`);
    } catch (err) {
      fail(err);
    }
  };

  return (
    <Page
      title="Histórico"
      help="Cada publicação fica guardada. Podes voltar atrás."
      actions={
        <select className="in in--short" value={key} onChange={(e) => setKey(e.target.value)} aria-label="Mostrar">
          <option value="">Tudo</option>
          {DOCS.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
      }
    >
      {list && !list.length && <Empty icon={<History aria-hidden />} title="Ainda não há versões guardadas" />}
      <ul className="rows">
        {list?.map((r) => (
          <li key={r.id}>
            <div className="row">
              <button type="button" className="row-main" onClick={() => void view(r)}>
                <strong>{DOC[r.key]?.label ?? r.key}</strong>
                <small>
                  {r.action} por {r.user ?? 'sistema'} · {when(r.at)}
                </small>
              </button>
              <button type="button" className="b b--sm" onClick={() => void view(r)}>
                Comparar
              </button>
            </div>
          </li>
        ))}
      </ul>
      {open && (
        <Dialog
          wide
          title={`${DOC[open.rev.key]?.label ?? open.rev.key}, ${when(open.rev.at)}`}
          onClose={() => setOpen(null)}
          footer={
            <>
              <button type="button" className="b" onClick={() => setOpen(null)}>
                Fechar
              </button>
              <button type="button" className="b b--primary" disabled={!open.changes.length} onClick={() => void restore(open.rev)}>
                <RotateCcw aria-hidden /> Repor esta versão
              </button>
            </>
          }
        >
          {open.changes.length ? (
            <table className="diff">
              <thead>
                <tr>
                  <th>Campo</th>
                  <th>Agora</th>
                  <th>Nesta versão</th>
                </tr>
              </thead>
              <tbody>
                {open.changes.map((c, i) => (
                  <tr key={i}>
                    <td>{fieldNames(open.rev.key, c.path)}</td>
                    <td>{valueName(c.before)}</td>
                    <td>{valueName(c.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>Esta versão é igual à atual.</p>
          )}
        </Dialog>
      )}
    </Page>
  );
}
