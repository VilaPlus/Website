import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CAN, canEdit, DOC, type FieldError } from '../../shared/schema.js';
import { api, ApiError, type Data, type DocState, type Me } from './api';
import { ConfirmDialog, Toasts, type ConfirmOptions, type Toast } from './ui';
import { same } from './util';

interface Ctx {
  me: Me;
  setMe: (me: Me) => void;
  logout: () => Promise<void>;
  docs: Record<string, DocState>;
  applyDocs: (list: DocState[]) => void;
  /** Alterações ainda não guardadas, por documento. Ficam guardadas ao mudar de ecrã. */
  edits: Record<string, Data>;
  errors: Record<string, FieldError[]>;
  edit: (key: string, data: Data) => void;
  revert: (key: string) => void;
  save: (key: string) => Promise<boolean>;
  publish: (keys?: string[]) => Promise<boolean>;
  discard: (keys: string[]) => Promise<void>;
  pending: string[];
  unsaved: string[];
  badges: { messages: number; orders: number };
  refreshBadges: () => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  fail: (err: unknown) => void;
  confirm: (o: ConfirmOptions) => Promise<boolean>;
  can: (what: keyof typeof CAN) => boolean;
}

const AdminContext = createContext<Ctx | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export function useAdmin(): Ctx {
  const c = use(AdminContext);
  if (!c) throw new Error('useAdmin fora do backoffice');
  return c;
}

/* ===== Endereço (#/…) ===== */
const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

// eslint-disable-next-line react-refresh/only-export-components
export function useRoute(): string[] {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => '');
  return useMemo(() => hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent), [hash]);
}

// eslint-disable-next-line react-refresh/only-export-components
export const go = (path: string) => {
  window.location.hash = `#/${path}`;
};

export function AdminProvider({ me, setMe, onLogout, initialDocs, children }: { me: Me; setMe: (m: Me) => void; onLogout: () => void; initialDocs: DocState[]; children: ReactNode }) {
  const [docs, setDocs] = useState<Record<string, DocState>>(() => Object.fromEntries(initialDocs.map((d) => [d.key, d])));
  const [edits, setEdits] = useState<Record<string, Data>>({});
  const [errors, setErrors] = useState<Record<string, FieldError[]>>({});
  const [badges, setBadges] = useState({ messages: 0, orders: 0 });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [ask, setAsk] = useState<(ConfirmOptions & { done: (v: boolean) => void }) | null>(null);
  const nextId = useRef(1);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 7000 : 3500);
  }, []);
  const fail = useCallback((err: unknown) => toast(err instanceof Error ? err.message : 'Algo correu mal.', 'error'), [toast]);
  const confirm = useCallback((o: ConfirmOptions) => new Promise<boolean>((done) => setAsk({ ...o, done })), []);

  const applyDocs = useCallback((list: DocState[]) => setDocs((d) => ({ ...d, ...Object.fromEntries(list.map((x) => [x.key, x])) })), []);

  const drop = (o: Record<string, unknown>, key: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

  const edit = useCallback(
    (key: string, data: Data) => {
      setEdits((e) => (same(data, docs[key]?.data) ? (drop(e, key) as Record<string, Data>) : { ...e, [key]: data }));
      setErrors((e) => (e[key] ? (drop(e, key) as Record<string, FieldError[]>) : e));
    },
    [docs],
  );
  const revert = useCallback((key: string) => {
    setEdits((e) => drop(e, key) as Record<string, Data>);
    setErrors((e) => drop(e, key) as Record<string, FieldError[]>);
  }, []);

  const save = useCallback(
    async (key: string) => {
      const data = edits[key];
      if (!data) return true;
      try {
        const { doc } = await api<{ doc: DocState }>('PUT', `/admin/docs/${key}`, { data, rev: docs[key]?.rev ?? 0 });
        applyDocs([doc]);
        // se continuou a escrever enquanto guardava, mantém o que escreveu
        setEdits((e) => (same(e[key], data) ? (drop(e, key) as Record<string, Data>) : e));
        setErrors((e) => drop(e, key) as Record<string, FieldError[]>);
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.errors.length) {
          setErrors((e) => ({ ...e, [key]: err.errors }));
          toast(err.errors.length === 1 ? 'Há um campo por corrigir.' : `Há ${err.errors.length} campos por corrigir.`, 'error');
        } else {
          fail(err);
        }
        return false;
      }
    },
    [applyDocs, docs, edits, fail, toast],
  );

  const publish = useCallback(
    async (keys?: string[]) => {
      for (const k of keys ?? []) if (!(await save(k))) return false;
      try {
        const r = await api<{ published: string[]; docs: DocState[]; deploy: string }>('POST', '/admin/publish', { keys });
        applyDocs(r.docs);
        toast(r.published.length ? 'Publicado. Já está no site.' : 'Não havia nada por publicar.');
        return true;
      } catch (err) {
        fail(err);
        return false;
      }
    },
    [applyDocs, fail, save, toast],
  );

  const discard = useCallback(
    async (keys: string[]) => {
      try {
        const r = await api<{ docs: DocState[] }>('POST', '/admin/discard', { keys });
        applyDocs(r.docs);
        keys.forEach(revert);
        toast('Rascunho descartado.');
      } catch (err) {
        fail(err);
      }
    },
    [applyDocs, fail, revert, toast],
  );

  const refreshBadges = useCallback(() => {
    api<{ newMessages: number; newOrders: number }>('GET', '/admin/overview')
      .then((o) => setBadges({ messages: o.newMessages, orders: o.newOrders }))
      .catch(() => {});
  }, []);
  useEffect(() => {
    refreshBadges();
    const t = window.setInterval(() => !document.hidden && refreshBadges(), 60_000);
    return () => window.clearInterval(t);
  }, [refreshBadges]);

  const unsaved = useMemo(() => Object.keys(edits), [edits]);
  useEffect(() => {
    if (!unsaved.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved.length]);

  const pending = useMemo(() => Object.values(docs).filter((d) => d.pending && DOC[d.key] && canEdit(me.role, d.key)).map((d) => d.key), [docs, me.role]);

  const logout = useCallback(async () => {
    if (Object.keys(edits).length && !(await confirm({ title: 'Sair sem guardar?', text: 'Tens alterações por guardar que se vão perder.', ok: 'Sair', danger: true }))) return;
    await api('POST', '/auth/logout', {}).catch(() => {});
    onLogout();
  }, [confirm, edits, onLogout]);

  const can = useCallback((what: keyof typeof CAN) => CAN[what].includes(me.role), [me.role]);

  const value = useMemo<Ctx>(
    () => ({ me, setMe, logout, docs, applyDocs, edits, errors, edit, revert, save, publish, discard, pending, unsaved, badges, refreshBadges, toast, fail, confirm, can }),
    [me, setMe, logout, docs, applyDocs, edits, errors, edit, revert, save, publish, discard, pending, unsaved, badges, refreshBadges, toast, fail, confirm, can],
  );

  return (
    <AdminContext value={value}>
      {children}
      <Toasts list={toasts} onClose={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
      {ask && (
        <ConfirmDialog
          {...ask}
          onClose={(v) => {
            ask.done(v);
            setAsk(null);
          }}
        />
      )}
    </AdminContext>
  );
}
