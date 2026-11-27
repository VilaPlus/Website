import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { Img } from '../../components/ui/Img';
import { useContent } from '../../content/store';
import styles from './TrainersBarbell.module.css';

/** Perfil do halter: baixo nas pontas, alto ao centro (funciona com qualquer número de pessoas). */
function profile(i: number, n: number): number {
  const mid = (n - 1) / 2;
  const d = Math.abs(i - mid) / Math.max(1, mid); // 0 no centro, 1 nas pontas
  return 1 - 0.56 * Math.pow(d, 1.15);
}

/** A equipa em discos: um por pessoa. Abre a que estiver sob o rato; sem rato, vai rodando sozinho. */
export function TrainersBarbell() {
  const { trainers } = useContent();
  const team = trainers.items;
  const count = team.length;
  const [picked, setActive] = useState(Math.max(0, Math.floor(count / 2) - 1));
  const active = Math.min(picked, count - 1);
  const ref = useRef<HTMLUListElement>(null);
  const paused = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer = 0;
    const stop = () => window.clearInterval(timer);
    const io = new IntersectionObserver(
      ([e]) => {
        stop();
        if (!e.isIntersecting) return;
        timer = window.setInterval(() => {
          if (!paused.current && !document.hidden) setActive((a) => (a + 1) % Math.max(1, count));
        }, 2800);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      stop();
    };
  }, [count]);

  return (
    <ul
      className={styles.row}
      ref={ref}
      onPointerEnter={() => (paused.current = true)}
      onPointerLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      {team.map((t, i) => (
        <li
          key={t.id}
          className={styles.plate}
          data-active={i === active || undefined}
          style={{ '--h': profile(i, count).toFixed(3), '--i': i } as CSSProperties}
          onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
        >
          <Link to={`/treinadores?perfil=${t.id}`} className={styles.link} onFocus={() => setActive(i)} aria-label={`${t.name}, ${t.role}`}>
            <Img src={t.photo} alt="" className={styles.photo} style={{ objectPosition: `50% ${t.focusY}%` }} />
            <span className={styles.info}>
              <strong>{t.name}</strong>
              <span>{t.role}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
