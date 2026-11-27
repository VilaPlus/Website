import { useState, type FormEvent } from 'react';
import { submitForm, type FormKind } from '../../lib/forms';

export type FormState = { kind: 'idle' } | { kind: 'sending' } | { kind: 'success'; message: string } | { kind: 'error'; message: string };

interface Options {
  /** Aviso por email (Formspree). */
  endpoint: string;
  /** Tipo de mensagem no backoffice. */
  kind: FormKind;
  successMessage?: string;
  /** Validação extra antes de enviar (devolve mensagem de erro ou null). */
  validate?: (data: FormData, form: HTMLFormElement) => string | null;
}

/** Envio de formulários (Formspree) com estados "a enviar", sucesso e erro — sem alert(). */
export function useFormSubmit({ endpoint, kind, successMessage, validate }: Options) {
  const [state, setState] = useState<FormState>({ kind: 'idle' });

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const data = new FormData(form);
    const problem = validate?.(data, form);
    if (problem) {
      setState({ kind: 'error', message: problem });
      return;
    }
    setState({ kind: 'sending' });
    const result = await submitForm(endpoint, data, kind);
    if (result.ok) {
      form.reset();
      setState({ kind: 'success', message: successMessage ?? 'Obrigado! Recebemos a tua mensagem e vamos responder em breve.' });
    } else {
      setState({ kind: 'error', message: result.message });
    }
  }

  return { state, onSubmit, sending: state.kind === 'sending', reset: () => setState({ kind: 'idle' }) };
}
