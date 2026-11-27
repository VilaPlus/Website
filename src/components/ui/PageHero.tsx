import { useRef, type ReactNode } from 'react';
import { useScrollScrub } from '../../hooks/useScrollScrub';
import { assetUrl, encodePath } from '../../lib/media';
import styles from './PageHero.module.css';

interface PageHeroProps {
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
  image: string;
  /** Zona da foto a manter visível (object-position). */
  focus?: string;
}

/**
 * Topo das páginas interiores: título grande sobre branco e a fotografia cortada pelos oito discos
 * do logótipo. Ao fazer scroll os discos juntam-se e a fotografia fica inteira.
 */
export function PageHero({ title, lead, children, image, focus = '50% 50%' }: PageHeroProps) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollScrub(ref, { mode: 'view', start: 0.62, end: 0.06 });

  return (
    <section className={styles.hero}>
      <div className={`container ${styles.head}`}>
        <h1 className={styles.title}>
          {title.split(' ').map((w, i) => (
            <span key={i} className={styles.mask}>
              <span style={{ animationDelay: `${0.05 + i * 0.07}s` }}>{w}</span>{' '}
            </span>
          ))}
        </h1>
        <div className={styles.side}>
          {lead && <p className={styles.lead}>{lead}</p>}
          {children && <div className={styles.extra}>{children}</div>}
        </div>
      </div>
      <div className={styles.media} aria-hidden ref={ref}>
        <img src={encodePath(assetUrl(image))} alt="" fetchPriority="high" decoding="async" style={{ objectPosition: focus }} />
      </div>
    </section>
  );
}
