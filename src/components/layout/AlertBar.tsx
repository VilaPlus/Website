import { ArrowRight, X } from 'lucide-react';
import { useState } from 'react';
import { useContent } from '../../content/store';
import styles from './AlertBar.module.css';

/** Barra dourada no topo (pulsa suavemente, como no site original). Recolhe ao fazer scroll. */
export function AlertBar({ collapsed }: { collapsed: boolean }) {
  const [hidden, setHidden] = useState(false);
  const { alert, contact } = useContent();
  if (!alert.enabled || hidden) return null;
  const url = alert.url || contact.trialUrl;
  const external = /^https?:/.test(url);

  const dismiss = () => {
    setHidden(true);
    try {
      sessionStorage.setItem('vp:alert-dismissed', '1');
    } catch {
      /* ignorar */
    }
    document.documentElement.classList.add('alert-dismissed');
  };

  return (
    <div className={`${styles.wrap} ${collapsed ? styles.collapsed : ''}`} aria-hidden={collapsed || undefined}>
      <div className={styles.bar}>
        <a className={styles.link} href={url} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} tabIndex={collapsed ? -1 : undefined}>
          <span>{alert.text}</span>
          {alert.cta && (
            <span className={styles.cta}>
              {alert.cta} <ArrowRight aria-hidden />
            </span>
          )}
        </a>
        <button type="button" className={styles.close} onClick={dismiss} aria-label="Fechar aviso" tabIndex={collapsed ? -1 : undefined}>
          <X aria-hidden />
        </button>
      </div>
    </div>
  );
}
