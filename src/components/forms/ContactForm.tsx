import { Send } from 'lucide-react';
import { useId, type Ref } from 'react';
import { useContent } from '../../content/store';
import { FormStatus, Honeypot } from './FormStatus';
import { useFormSubmit } from './useFormSubmit';

interface ContactFormProps {
  /** Assunto pré-selecionado. */
  defaultSubject?: string;
  /** Mostra o campo de telefone. */
  withPhone?: boolean;
  /** Referência ao primeiro campo (para lhe dar foco). */
  nameInputRef?: Ref<HTMLInputElement>;
}

export function ContactForm({ defaultSubject = '', withPhone = true, nameInputRef }: ContactFormProps) {
  const id = useId();
  const { forms } = useContent();
  const { state, onSubmit, sending } = useFormSubmit({ endpoint: forms.general, kind: 'contacto', successMessage: forms.success });
  // o assunto da campanha aparece mesmo que não esteja na lista
  const subjects = defaultSubject && !forms.subjects.includes(defaultSubject) ? [defaultSubject, ...forms.subjects] : forms.subjects;

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <input type="hidden" name="_subject" value="Nova mensagem do site — Vila Plus" />
      <Honeypot />
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${id}-name`}>
            Nome<span className="req">*</span>
          </label>
          <input ref={nameInputRef} id={`${id}-name`} name="name" className="input" autoComplete="name" required />
        </div>
        <div className="field">
          <label htmlFor={`${id}-email`}>
            Email<span className="req">*</span>
          </label>
          <input id={`${id}-email`} name="email" type="email" className="input" autoComplete="email" required />
        </div>
        {withPhone && (
          <div className="field">
            <label htmlFor={`${id}-phone`}>Telefone</label>
            <input id={`${id}-phone`} name="phone" type="tel" className="input" autoComplete="tel" inputMode="tel" />
          </div>
        )}
        <div className={`field${withPhone ? '' : ' span-2'}`}>
          <label htmlFor={`${id}-subject`}>
            Assunto<span className="req">*</span>
          </label>
          <select id={`${id}-subject`} name="subject" className="input" required defaultValue={defaultSubject} key={defaultSubject}>
            <option value="" disabled>
              Escolhe um assunto
            </option>
            {subjects.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="field span-2">
          <label htmlFor={`${id}-message`}>
            Mensagem<span className="req">*</span>
          </label>
          <textarea id={`${id}-message`} name="message" className="input" required placeholder="Em que podemos ajudar?" />
        </div>
      </div>
      {forms.privacy && <p className="form-note">{forms.privacy}</p>}
      <div className="btn-row">
        <button type="submit" className="btn btn--dark" disabled={sending}>
          <Send aria-hidden />
          {sending ? 'A enviar…' : 'Enviar mensagem'}
        </button>
      </div>
      <FormStatus state={state} />
    </form>
  );
}
