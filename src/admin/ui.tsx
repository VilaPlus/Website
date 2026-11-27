import {
  Building2, CalendarDays, CircleAlert, CircleCheck, CircleQuestionMark, Clock, Dumbbell, FileText, Flag, Handshake, House, Images, ListChecks, Mail, MapPin, Megaphone, Menu,
  Newspaper, Palette, PanelTop, Phone, RectangleHorizontal, ShoppingBag, Sparkles, UserPlus, Users, X, type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

const ICONS: Record<string, LucideIcon> = {
  Building2, CalendarDays, CircleQuestionMark, Clock, Dumbbell, FileText, Flag, Handshake, House, Images, ListChecks, Mail, MapPin, Megaphone, Menu, Newspaper, Palette, PanelTop,
  Phone, RectangleHorizontal, ShoppingBag, Sparkles, UserPlus, Users,
};

export function Icon({ name }: { name: string }) {
  const I = ICONS[name] ?? FileText;
  return <I aria-hidden />;
}

/* ===== Avisos ===== */
export interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'error';
}

export function Toasts({ list, onClose }: { list: Toast[]; onClose: (id: number) => void }) {
  return (
    <div className="toasts" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="toast" data-kind={t.kind} role={t.kind === 'error' ? 'alert' : 'status'}>
          {t.kind === 'ok' ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}
          <span>{t.text}</span>
          <button type="button" className="icon-btn" onClick={() => onClose(t.id)} aria-label="Fechar aviso">
            <X aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ===== Janelas ===== */
export function Dialog({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog${wide ? ' dialog--wide' : ''}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="dialog-box">
        <header className="dialog-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X aria-hidden />
          </button>
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

export interface ConfirmOptions {
  title: string;
  text?: string;
  ok: string;
  danger?: boolean;
}

export function ConfirmDialog({ title, text, ok, danger, onClose }: ConfirmOptions & { onClose: (v: boolean) => void }) {
  return (
    <Dialog
      title={title}
      onClose={() => onClose(false)}
      footer={
        <>
          <button type="button" className="b" onClick={() => onClose(false)}>
            Cancelar
          </button>
          <button type="button" className={danger ? 'b b--danger' : 'b b--primary'} onClick={() => onClose(true)} autoFocus>
            {ok}
          </button>
        </>
      }
    >
      {text && <p>{text}</p>}
    </Dialog>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="toggle" onClick={() => onChange(!checked)} disabled={disabled}>
      <span />
    </button>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Page({ title, help, actions, children, wide }: { title: string; help?: string; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`page${wide ? ' page--wide' : ''}`}>
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          {help && <p>{help}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}
