import { useState, type FormEvent } from 'react';
import { ROLES } from '../../../shared/schema.js';
import { api } from '../api';
import { useAdmin } from '../ctx';
import { Page } from '../ui';

export function Account() {
  const { me, setMe, toast, fail, logout } = useAdmin();
  const [name, setName] = useState(me.name);

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api('PATCH', '/auth/me', { name });
      setMe({ ...me, name });
      toast('Nome guardado.');
    } catch (err) {
      fail(err);
    }
  };

  const savePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (d.password !== d.again) return toast('As palavras-passe não são iguais.', 'error');
    try {
      await api('POST', '/auth/password', d);
      form.reset();
      toast('Palavra-passe mudada. Os outros dispositivos saíram da conta.');
    } catch (err) {
      fail(err);
    }
  };

  return (
    <Page title="A minha conta" help={`${me.email} · ${ROLES[me.role].label}`}>
      <form className="form card" onSubmit={(e) => void saveName(e)}>
        <label className="fld">
          <span className="fld-label">Nome</span>
          <input className="in" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
        </label>
        <div className="btns">
          <button type="submit" className="b" disabled={name === me.name}>
            Guardar nome
          </button>
        </div>
      </form>
      <form className="form card" onSubmit={(e) => void savePassword(e)}>
        <h2>Mudar palavra-passe</h2>
        <input type="email" value={me.email} autoComplete="username" readOnly hidden />
        <label className="fld">
          <span className="fld-label">Palavra-passe atual</span>
          <input className="in" name="current" type="password" autoComplete="current-password" required />
        </label>
        <label className="fld">
          <span className="fld-label">Nova</span>
          <input className="in" name="password" type="password" autoComplete="new-password" minLength={10} required />
        </label>
        <label className="fld">
          <span className="fld-label">Repete a nova</span>
          <input className="in" name="again" type="password" autoComplete="new-password" required />
        </label>
        <div className="btns">
          <button type="submit" className="b b--primary">
            Mudar
          </button>
        </div>
      </form>
      <button type="button" className="b" onClick={() => void logout()}>
        Sair da conta
      </button>
    </Page>
  );
}
