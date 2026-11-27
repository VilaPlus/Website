import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ROLES, type Role } from '../../../shared/schema.js';
import { api, type UserRow } from '../api';
import { useAdmin } from '../ctx';
import { Dialog, Page, Toggle } from '../ui';
import { when } from '../util';

const roles = Object.entries(ROLES) as [Role, { label: string; help: string }][];

export function UsersScreen() {
  const { me, fail, toast, confirm } = useAdmin();
  const [list, setList] = useState<UserRow[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [secret, setSecret] = useState<{ email: string; password: string } | null>(null);

  const load = useCallback(() => {
    api<{ users: UserRow[] }>('GET', '/admin/users').then((r) => setList(r.users)).catch(fail);
  }, [fail]);
  useEffect(load, [load]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn();
      if (ok) toast(ok);
    } catch (err) {
      fail(err);
    }
    load();
  };

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const r = await api<{ password: string }>('POST', '/admin/users', d);
      setAdding(false);
      setSecret({ email: d.email, password: r.password });
      load();
    } catch (err) {
      fail(err);
    }
  };

  return (
    <Page
      title="Contas"
      help="Quem entra no backoffice e o que pode fazer."
      actions={
        <button type="button" className="b b--primary" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Nova conta
        </button>
      }
    >
      <ul className="rows">
        {list?.map((u) => (
          <li key={u.id}>
            <div className="row" data-off={!u.active || undefined}>
              <div className="row-main">
                <strong>
                  {u.name} {u.id === me.id && <em>(tu)</em>}
                </strong>
                <small>
                  {u.email} · {u.last_login ? `entrou ${when(u.last_login)}` : 'ainda não entrou'}
                  {u.must_change && ' · palavra-passe provisória'}
                </small>
              </div>
              <select className="in in--short" value={u.role} aria-label={`Permissão de ${u.name}`} onChange={(e) => void act(() => api('PATCH', `/admin/users/${u.id}`, { role: e.target.value }), 'Permissão alterada.')}>
                {roles.map(([k, r]) => (
                  <option key={k} value={k}>
                    {r.label}
                  </option>
                ))}
              </select>
              <Toggle checked={u.active} label={`Conta de ${u.name} ativa`} disabled={u.id === me.id} onChange={(v) => void act(() => api('PATCH', `/admin/users/${u.id}`, { active: v }), v ? 'Conta ativada.' : 'Conta desativada.')} />
              <button
                type="button"
                className="icon-btn"
                disabled={u.id === me.id}
                title="Nova palavra-passe provisória"
                aria-label={`Nova palavra-passe para ${u.name}`}
                onClick={async () => {
                  if (!(await confirm({ title: `Nova palavra-passe para ${u.name}?`, text: 'A atual deixa de funcionar e a sessão aberta termina.', ok: 'Criar nova' }))) return;
                  await act(async () => {
                    const r = await api<{ password: string }>('POST', `/admin/users/${u.id}/reset`, {});
                    setSecret({ email: u.email, password: r.password });
                  });
                }}
              >
                <KeyRound aria-hidden />
              </button>
              <button
                type="button"
                className="icon-btn"
                disabled={u.id === me.id}
                aria-label={`Apagar conta de ${u.name}`}
                title="Apagar"
                onClick={async () => {
                  if (await confirm({ title: `Apagar a conta de ${u.name}?`, ok: 'Apagar', danger: true })) await act(() => api('DELETE', `/admin/users/${u.id}`, {}), 'Conta apagada.');
                }}
              >
                <Trash2 aria-hidden />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <dl className="legend">
        {roles.map(([k, r]) => (
          <div key={k}>
            <dt>{r.label}</dt>
            <dd>{r.help}</dd>
          </div>
        ))}
      </dl>

      {adding && (
        <Dialog
          title="Nova conta"
          onClose={() => setAdding(false)}
          footer={
            <button type="submit" form="new-user" className="b b--primary">
              Criar conta
            </button>
          }
        >
          <form id="new-user" className="form" onSubmit={(e) => void create(e)}>
            <label className="fld">
              <span className="fld-label">Nome</span>
              <input className="in" name="name" required autoFocus />
            </label>
            <label className="fld">
              <span className="fld-label">Email</span>
              <input className="in" name="email" type="email" required />
            </label>
            <label className="fld">
              <span className="fld-label">Permissão</span>
              <select className="in" name="role" defaultValue="editor">
                {roles.map(([k, r]) => (
                  <option key={k} value={k}>
                    {r.label}: {r.help}
                  </option>
                ))}
              </select>
            </label>
          </form>
        </Dialog>
      )}
      {secret && (
        <Dialog
          title="Palavra-passe provisória"
          onClose={() => setSecret(null)}
          footer={
            <button type="button" className="b b--primary" onClick={() => setSecret(null)}>
              Já guardei
            </button>
          }
        >
          <p>
            Envia isto a <strong>{secret.email}</strong>. Só aparece desta vez; ao entrar, escolhe uma nova.
          </p>
          <p className="secret">{secret.password}</p>
          <button type="button" className="b b--sm" onClick={() => void navigator.clipboard.writeText(secret.password).then(() => toast('Copiada.'))}>
            Copiar
          </button>
        </Dialog>
      )}
    </Page>
  );
}
