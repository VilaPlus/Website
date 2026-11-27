import { X } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef } from 'react';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import type { MediaItem } from '../../types';
import styles from './Lightbox.module.css';
import { MediaViewer } from './MediaViewer';

interface LightboxProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  items: MediaItem[];
}

/** Visualizador em ecrã inteiro (galeria). */
export function Lightbox({ open, onClose, title, subtitle, items }: LightboxProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const requestClose = useEffectEvent(() => onClose());
  useBodyScrollLock(open);

  useEffect(() => {
    const d = ref.current;
    if (!open || !d) return;
    const prev = document.activeElement as HTMLElement | null;
    d.showModal();
    const onCancel = (e: Event) => {
      e.preventDefault();
      requestClose();
    };
    d.addEventListener('cancel', onCancel);
    return () => {
      d.removeEventListener('cancel', onCancel);
      if (d.open) d.close();
      prev?.focus?.({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog ref={ref} className={styles.lightbox} aria-labelledby={titleId}>
      <header className={styles.header}>
        <div>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button type="button" className={styles.close} onClick={onClose} aria-label="Fechar">
          <X aria-hidden />
        </button>
      </header>
      <div className={styles.body}>
        <MediaViewer items={items} title={title} theme="dark" />
      </div>
    </dialog>
  );
}
