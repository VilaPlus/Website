import { DatabaseBackup, ExternalLink, History, Image, Inbox, LayoutDashboard, LogOut, Menu, Package, Rocket, UserCog, X } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { canEdit, DOC, DOCS, ROLES } from '../../shared/schema.js';
import { Logo } from '../components/layout/Logo';
import { api, ApiError, setExpiredHandler, type DocState, type Me } from './api';
import { AdminProvider, go, useAdmin, useRoute } from './ctx';
import { DocEditor } from './DocEditor';
import { Account } from './screens/Account';
import { Backup } from './screens/Backup';
import { Dashboard } from './screens/Dashboard';
import { HistoryScreen } from './screens/HistoryScreen';
import { Login, NoServer, PasswordChange, Setup } from './screens/Login';
import { MediaScreen } from './media/MediaLibrary';
import { Messages } from './screens/Messages';
import { Orders } from './screens/Orders';
import { UsersScreen } from './screens/UsersScreen';
import { Dialog, Icon } from './ui';
import { when } from './util';

type State = { kind: 'loading' } | { kind: 'setup' } | { kind: 'login' } | { kind: 'error'; error: ApiError } | { kind: 'in'; me: Me; docs: DocState[] };

export function App() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  const load = useCallback(async () => {
    try {
      const { user, setup } = await api<{ user: Me | null; setup: boolean }>('GET', '/auth/me');
      if (!user) return setState({ kind: setup ? 'setup' : 'login' });
      const docs = user.mustChange ? [] : (await api<{ docs: DocState[] }>('GET', '/admin/docs')).docs;
      setState({ kind: 'in', me: user, docs });
    } catch (err) {
      setState({ kind: 'error', error: err instanceof ApiError ? err : new ApiError(0, {}) });
    }
  }, []);

  useEffect(() => {
    setExpiredHandler(() => setState({ kind: 'login' }));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- primeira leitura da sessão
    void load();
  }, [load]);

  switch (state.kind) {
    case 'loading':
      return (
        <div className="gate">
          <Logo className="gate-logo" />
        </div>
      );
    case 'setup':
      return <Setup onDone={load} />;
    case 'login':
      return <Login onDone={load} />;
    case 'error':
      return <NoServer error={state.error} onRetry={load} />;
    case 'in':
      if (state.me.mustChange) return <PasswordChange onDone={load} />;
      return (
        <AdminProvider key={state.me.id} me={state.me} setMe={(me) => setState({ ...state, me })} onLogout={() => setState({ kind: 'login' })} initialDocs={state.docs}>
          <Shell />
        </AdminProvider>
      );
  }
}

function NavItem({ to, icon, label, badge, dot, active }: { to: string; icon: ReactNode; label: string; badge?: number; dot?: 'unsaved' | 'pending' | null; active: boolean }) {
  return (
    <li>
      <a href={`#/${to}`} className="nav-item" aria-current={active ? 'page' : undefined}>
        {icon}
        <span>{label}</span>
        {!!badge && <b className="badge">{badge}</b>}
        {dot && <i className="dot" data-kind={dot} title={dot === 'unsaved' ? 'Por guardar' : 'Por publicar'} />}
      </a>
    </li>
  );
}

function Shell() {
  const { me, logout, docs, edits, pending, unsaved, badges, can } = useAdmin();
  const route = useRoute();
  const [menu, setMenu] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [first = '', second] = route;

  const here = route.join('/');
  const [lastHere, setLastHere] = useState(here);
  if (lastHere !== here) {
    setLastHere(here);
    setMenu(false);
  }
  useEffect(() => {
    document.querySelector('.main')?.scrollTo({ top: 0 });
    const d = first === 'c' ? DOC[second ?? ''] : null;
    document.title = `${d?.label ?? 'Backoffice'} · Vila Plus`;
  }, [first, second]);

  const groups = [...new Set(DOCS.map((d) => d.group))];
  const dotOf = (key: string) => (edits[key] ? 'unsaved' : docs[key]?.pending ? 'pending' : null);

  return (
    <div className="shell" data-menu={menu || undefined}>
      <aside className="side" id="menu">
        <a href="#/" className="side-logo" aria-label="Painel">
          <Logo />
        </a>
        <nav aria-label="Backoffice">
          <ul>
            <NavItem to="" icon={<LayoutDashboard aria-hidden />} label="Painel" active={first === ''} />
            {can('inbox') && <NavItem to="mensagens" icon={<Inbox aria-hidden />} label="Mensagens" badge={badges.messages} active={first === 'mensagens'} />}
            {can('orders') && <NavItem to="encomendas" icon={<Package aria-hidden />} label="Encomendas" badge={badges.orders} active={first === 'encomendas'} />}
          </ul>
          {groups.map((g) => {
            const list = DOCS.filter((d) => d.group === g && canEdit(me.role, d.key));
            if (!list.length) return null;
            return (
              <div key={g}>
                <h2>{g}</h2>
                <ul>
                  {list.map((d) => (
                    <NavItem key={d.key} to={`c/${d.key}`} icon={<Icon name={d.icon} />} label={d.label} dot={dotOf(d.key)} active={first === 'c' && second === d.key} />
                  ))}
                </ul>
              </div>
            );
          })}
          <h2>Sistema</h2>
          <ul>
            {can('media') && <NavItem to="ficheiros" icon={<Image aria-hidden />} label="Fotos e vídeos" active={first === 'ficheiros'} />}
            {can('history') && <NavItem to="historico" icon={<History aria-hidden />} label="Histórico" active={first === 'historico'} />}
            {can('users') && <NavItem to="contas" icon={<UserCog aria-hidden />} label="Contas" active={first === 'contas'} />}
            {(can('backup') || can('sheet')) && <NavItem to="copias" icon={<DatabaseBackup aria-hidden />} label="Cópias e sistema" active={first === 'copias'} />}
          </ul>
        </nav>
        <footer className="side-foot">
          <a href="#/conta">
            <strong>{me.name}</strong>
            <small>{ROLES[me.role].label}</small>
          </a>
          <button type="button" className="icon-btn" onClick={() => void logout()} aria-label="Sair" title="Sair">
            <LogOut aria-hidden />
          </button>
        </footer>
      </aside>
      <button type="button" className="side-veil" aria-label="Fechar menu" onClick={() => setMenu(false)} tabIndex={-1} />

      <div className="work">
        <header className="top">
          <button type="button" className="icon-btn top-menu" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-controls="menu" aria-label="Menu">
            {menu ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
          <span className="top-state">
            {unsaved.length > 0 ? `${unsaved.length} ${unsaved.length === 1 ? 'página' : 'páginas'} por guardar` : pending.length ? `${pending.length} por publicar` : 'Tudo publicado'}
          </span>
          <a className="b b--ghost top-site" href="/?preview=1" target="_blank" rel="noopener">
            <ExternalLink aria-hidden /> <span>Ver site</span>
          </a>
          <button type="button" className="b b--primary" disabled={!pending.length && !unsaved.length} onClick={() => setPublishing(true)}>
            <Rocket aria-hidden /> Publicar
          </button>
        </header>
        <main className="main">
          <Screen route={route} />
        </main>
      </div>
      {publishing && <PublishDialog onClose={() => setPublishing(false)} />}
    </div>
  );
}

function Screen({ route }: { route: string[] }) {
  const { me, can } = useAdmin();
  const [first = '', second, third] = route;
  if (first === 'c' && second && DOC[second] && canEdit(me.role, second)) return <DocEditor key={second} docKey={second} item={third} />;
  if (first === 'mensagens' && can('inbox')) return <Messages selected={second} />;
  if (first === 'encomendas' && can('orders')) return <Orders selected={second} />;
  if (first === 'ficheiros' && can('media')) return <MediaScreen />;
  if (first === 'historico' && can('history')) return <HistoryScreen />;
  if (first === 'contas' && can('users')) return <UsersScreen />;
  if (first === 'copias' && (can('backup') || can('sheet'))) return <Backup />;
  if (first === 'conta') return <Account />;
  return <Dashboard />;
}

/** Lista do que vai para o site, com opção de deitar fora. */
function PublishDialog({ onClose }: { onClose: () => void }) {
  const { docs, pending, unsaved, publish, discard, confirm } = useAdmin();
  const keys = [...new Set([...unsaved, ...pending])];
  const [picked, setPicked] = useState(() => new Set(keys));
  const [busy, setBusy] = useState(false);
  const chosen = keys.filter((k) => picked.has(k));

  const run = async () => {
    setBusy(true);
    // `publish` guarda primeiro o que estiver por guardar
    if (await publish(chosen)) return onClose();
    setBusy(false);
    const bad = chosen.find((k) => unsaved.includes(k));
    if (bad) {
      onClose();
      go(`c/${bad}`);
    }
  };

  return (
    <Dialog
      title="Publicar no site"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="b" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="b b--primary" disabled={!chosen.length || busy} onClick={() => void run()}>
            {busy ? 'A publicar…' : `Publicar ${chosen.length}`}
          </button>
        </>
      }
    >
      {keys.length === 0 && <p>Está tudo publicado.</p>}
      <ul className="checklist">
        {keys.map((k) => (
          <li key={k}>
            <label>
              <input
                type="checkbox"
                checked={picked.has(k)}
                onChange={() =>
                  setPicked((p) => {
                    const n = new Set(p);
                    if (!n.delete(k)) n.add(k);
                    return n;
                  })
                }
              />
              <span>
                <strong>{DOC[k].label}</strong>
                <small>{unsaved.includes(k) ? 'por guardar' : `${docs[k].editedBy ?? ''}, ${when(docs[k].editedAt)}`}</small>
              </span>
            </label>
            <button
              type="button"
              className="b b--ghost b--sm"
              onClick={async () => {
                if (await confirm({ title: `Descartar alterações em “${DOC[k].label}”?`, text: 'Volta a ficar como está no site.', ok: 'Descartar', danger: true })) await discard([k]);
              }}
            >
              Descartar
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
