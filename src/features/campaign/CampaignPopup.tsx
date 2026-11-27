import { useEffect, useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Img } from '../../components/ui/Img';
import { isEmbedded, isPreview } from '../../content/preview';
import { useContent } from '../../content/store';
import { lisbonIso } from '../../lib/time';
import styles from './CampaignPopup.module.css';

/** Popup da campanha — aparece uma vez por visita, pouco depois de a página abrir. */
export function CampaignPopup({ onCta }: { onCta: () => void }) {
  const [open, setOpen] = useState(false);
  const { popup } = useContent();
  const storageKey = `vp:campaign:${popup.id}`;

  useEffect(() => {
    // na pré-visualização do backoffice só aparece quando é o popup que está a ser editado
    if (isEmbedded() && isPreview()) {
      if (!new URLSearchParams(window.location.search).has('popup')) return;
      const t = window.setTimeout(() => setOpen(popup.enabled), 300);
      return () => window.clearTimeout(t);
    }
    if (!popup.enabled) return;
    const today = lisbonIso(new Date());
    if ((popup.start && today < popup.start) || (popup.end && today > popup.end)) return;
    try {
      if (sessionStorage.getItem(storageKey)) return;
    } catch {
      /* ignorar */
    }
    const t = window.setTimeout(() => setOpen(true), 1800);
    return () => window.clearTimeout(t);
  }, [popup.enabled, popup.start, popup.end, storageKey]);

  const close = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(storageKey, '1');
    } catch {
      /* ignorar */
    }
  };

  return (
    <Modal open={open} onClose={close} title={popup.title} size="sm" hideTitle>
      <div className={styles.content}>
        {popup.image && <Img src={popup.image} alt="" className={styles.image} />}
        {popup.eyebrow && <p className="label">{popup.eyebrow}</p>}
        <p className={styles.title} aria-hidden>
          {popup.title}
        </p>
        {popup.highlight && <p className={styles.highlight}>{popup.highlight}</p>}
        {popup.text && <p className={styles.text}>{popup.text}</p>}
        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn--dark btn--block"
            onClick={() => {
              close();
              onCta();
            }}
          >
            {popup.cta}
          </button>
          <button type="button" className={styles.skip} onClick={close}>
            Agora não
          </button>
        </div>
      </div>
    </Modal>
  );
}
