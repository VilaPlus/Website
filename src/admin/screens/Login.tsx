import { useState, type FormEvent, type ReactNode } from 'react';
import { Logo } from '../../components/layout/Logo';
import { api, ApiError } from '../api';

function Gate({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <div className="gate">
      <div className="gate-box">
        <Logo className="gate-logo" />
        <h1>{title}</h1>
        {text && <p>{text}</p>}
        {children}
      </div>
    </div>
  );
}

function useSubmit(run: (data: Record<string, string>) => Promise<unknown>, onDone: () => void) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await run(Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo correu mal.');
      setBusy(false);
    }
  };
  return { error, busy, onSubmit };
}

const Err = ({ text }: { text: string }) => (text ? <p className="gate-error" role="alert">{text}</p> : null);

export function Login({ onDone }: { onDone: () => void }) {
  const { error, busy, onSubmit } = useSubmit((d) => api('POST', '/auth/login', d), onDone);
  return (
    <Gate title="Entrar">
      <form className="gate-form" onSubmit={onSubmit}>
        <label>
          Email
          <input className="in" name="email" type="email" autoComplete="username" required autoFocus />
        </label>
        <label>
          Palavra-passe
          <input className="in" name="password" type="password" autoComplete="current-password" required />
        </label>
        <Err text={error} />
        <button type="submit" className="b b--primary b--block" disabled={busy}>
          {busy ? 'A entrar…' : 'Entrar'}
        </button>
      </form>
      <p className="gate-note">Esqueceste-te da palavra-passe? Um administrador pode dar-te uma nova em “Contas”.</p>
    </Gate>
  );
}

export function Setup({ onDone }: { onDone: () => void }) {
  const { error, busy, onSubmit } = useSubmit((d) => {
    if (d.password !== d.again) throw new Error('As palavras-passe não são iguais.');
    return api('POST', '/auth/setup', d);
  }, onDone);
  return (
    <Gate title="Criar a primeira conta" text="Esta conta fica como administradora. As aulas, os produtos e as notícias da Google Sheet são importados automaticamente.">
      <form className="gate-form" onSubmit={onSubmit}>
        <label>
          Código de instalação
          <input className="in" name="code" required autoComplete="off" autoFocus />
          <small>Aparece na janela onde o servidor arrancou.</small>
        </label>
        <label>
          O teu nome
          <input className="in" name="name" required autoComplete="name" />
        </label>
        <label>
          Email
          <input className="in" name="email" type="email" required autoComplete="username" />
        </label>
        <label>
          Palavra-passe
          <input className="in" name="password" type="password" required minLength={10} autoComplete="new-password" />
          <small>Pelo menos 10 caracteres.</small>
        </label>
        <label>
          Repete a palavra-passe
          <input className="in" name="again" type="password" required autoComplete="new-password" />
        </label>
        <Err text={error} />
        <button type="submit" className="b b--primary b--block" disabled={busy}>
          {busy ? 'A preparar…' : 'Criar conta e entrar'}
        </button>
      </form>
    </Gate>
  );
}

export function PasswordChange({ onDone }: { onDone: () => void }) {
  const { error, busy, onSubmit } = useSubmit((d) => {
    if (d.password !== d.again) throw new Error('As palavras-passe não são iguais.');
    return api('POST', '/auth/password', d);
  }, onDone);
  return (
    <Gate title="Escolhe a tua palavra-passe" text="A que te deram é provisória.">
      <form className="gate-form" onSubmit={onSubmit}>
        <label>
          Palavra-passe provisória
          <input className="in" name="current" type="password" required autoComplete="current-password" autoFocus />
        </label>
        <label>
          Nova palavra-passe
          <input className="in" name="password" type="password" required minLength={10} autoComplete="new-password" />
          <small>Pelo menos 10 caracteres.</small>
        </label>
        <label>
          Repete a nova
          <input className="in" name="again" type="password" required autoComplete="new-password" />
        </label>
        <Err text={error} />
        <button type="submit" className="b b--primary b--block" disabled={busy}>
          Guardar e entrar
        </button>
      </form>
    </Gate>
  );
}

export function NoServer({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const noDb = !!error.data.setupDatabase;
  return (
    <Gate
      title={noDb ? 'Falta ligar a base de dados' : 'O backoffice não está disponível'}
      text={noDb ? 'O site está a funcionar, mas o backoffice precisa de uma base de dados. O passo a passo está no README, em “Backoffice”.' : error.message}
    >
      <button type="button" className="b b--primary b--block" onClick={onRetry}>
        Tentar outra vez
      </button>
    </Gate>
  );
}
