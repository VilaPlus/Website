import { ArrowUpRight } from 'lucide-react';
import { useRef } from 'react';
import { useLinks } from '../../content/site';
import { useContent } from '../../content/store';
import { useScrollScrub } from '../../hooks/useScrollScrub';
import { WhatsAppIcon } from '../ui/BrandIcons';
import styles from './CtaBand.module.css';

/**
 * Chamada final antes do rodapé. Duas camadas iguais: por baixo branca com texto escuro, por cima azul com texto
 * branco, recortada pelos oito discos do logótipo — que crescem com o scroll até pintar tudo.
 */
export function CtaBand() {
  const ref = useRef<HTMLElement>(null);
  const { cta } = useContent();
  const links = useLinks();
  const title = (
    <>
      {cta.title1}
      <br />
      {cta.title2}
    </>
  );
  useScrollScrub(ref, { mode: 'view', start: 0.95, end: 0.18 });

  return (
    <section className={styles.band} aria-labelledby="cta-band-title" ref={ref}>
      <div className={`container ${styles.inner} ${styles.under}`} aria-hidden>
        <p className={`display ${styles.title}`}>{title}</p>
        <p className={styles.text}>{cta.text}</p>
        <div className={styles.spacer} />
      </div>
      <div className={styles.over}>
        <div className={`container ${styles.inner}`}>
          <h2 id="cta-band-title" className={styles.title}>
            {title}
          </h2>
          <p className={styles.text}>{cta.text}</p>
          <div className={`btn-row btn-row--center ${styles.spacer}`}>
            <a className="btn btn--gold" href={links.trial} target="_blank" rel="noopener noreferrer">
              {cta.button} <ArrowUpRight aria-hidden />
            </a>
            <a
              className="btn btn--light"
              href={links.whatsapp()}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon /> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
