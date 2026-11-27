import { useEffect, useState } from 'react';
import { exitPreview, isEmbedded, isPreview, startPreview } from '../../content/preview';
import styles from './PreviewBar.module.css';

/** Aviso de que se está a ver um rascunho (só aparece a quem tem sessão no backoffice). */
export function PreviewBar() {
  const [state, setState] = useState<'off' | 'on' | 'denied'>('off');

  useEffect(() => {
    if (!isPreview()) return;
    let alive = true;
    void startPreview().then((ok) => alive && setState(ok ? 'on' : 'denied'));
    return () => {
      alive = false;
    };
  }, []);

  if (state === 'off' || (state === 'on' && isEmbedded())) return null;
  return (
    <div className={styles.bar} role="status">
      <span>{state === 'on' ? 'Pré-visualização: isto ainda não está publicado.' : 'Entra no backoffice para veres os rascunhos.'}</span>
      <button type="button" onClick={exitPreview}>
        Sair
      </button>
    </div>
  );
}
