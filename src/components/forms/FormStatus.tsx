import { CircleAlert, CircleCheck } from 'lucide-react';
import type { FormState } from './useFormSubmit';

export function FormStatus({ state }: { state: FormState }) {
  if (state.kind !== 'success' && state.kind !== 'error') return <div aria-live="polite" />;
  return (
    <div className="form-status" data-kind={state.kind} role={state.kind === 'error' ? 'alert' : 'status'} aria-live="polite">
      {state.kind === 'success' ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
      <span>{state.message}</span>
    </div>
  );
}

/** Campo escondido anti-spam (Formspree ignora submissões com este campo preenchido). */
export function Honeypot() {
  return (
    <div className="honeypot" aria-hidden>
      <label>
        Não preencher
        <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
