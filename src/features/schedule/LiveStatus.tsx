import { useContent } from '../../content/store';
import { useNow } from '../../hooks/useNow';
import { getClassStatus } from '../../lib/classes';
import { getOpenStatus } from '../../lib/time';
import styles from './LiveStatus.module.css';
import { useClasses } from './useClasses';

/**
 * Estado em tempo real (hora de Lisboa): ginásio aberto/fechado + aula a decorrer/próxima.
 * `inline` = uma linha (hero); `block` = lista (cartão escuro).
 */
export function LiveStatus({ variant = 'block' }: { variant?: 'block' | 'inline' | 'gym' }) {
  const now = useNow();
  const classes = useClasses();
  const { hours } = useContent();
  const open = now ? getOpenStatus(now, hours) : null;
  const cls = now && classes.data ? getClassStatus(now, classes.data, hours.closures) : null;

  const gym = open ? (
    <span className={styles.item}>
      <span className="status-dot" data-tone={open.tone} />
      <strong>{open.label}</strong>
      {open.detail && <span className={styles.detail}>{open.detail}</span>}
    </span>
  ) : (
    <span className={`${styles.item} ${styles.placeholder}`} aria-hidden />
  );

  if (variant === 'gym') return <div className={styles.inline} role="status">{gym}</div>;

  const klass = cls ? (
    <span className={styles.item}>
      <span className="status-dot" data-tone={cls.tone} />
      <strong>{cls.label}:</strong>
      <span className={styles.classes}>{cls.classes.join(' + ')}</span>
      <span className={styles.detail}>{cls.detail}</span>
    </span>
  ) : null;

  if (variant === 'inline') {
    return (
      <div className={styles.inline} role="status" aria-live="polite">
        {gym}
        {klass}
      </div>
    );
  }

  return (
    <div className={styles.block} role="status" aria-live="polite">
      <div className={styles.row}>
        <span className={styles.kicker}>Ginásio</span>
        {gym}
      </div>
      <div className={styles.row}>
        <span className={styles.kicker}>Aulas de grupo</span>
        {klass ?? (now && classes.status !== 'loading' ? <span className={styles.detail}>Sem aulas programadas</span> : <span className={`${styles.item} ${styles.placeholder}`} aria-hidden />)}
      </div>
    </div>
  );
}
