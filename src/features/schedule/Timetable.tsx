import { CalendarX2 } from 'lucide-react';
import { useState } from 'react';
import { useNow } from '../../hooks/useNow';
import { CLASS_DAYS } from '../../lib/classes';
import { lisbonClock, toMinutes } from '../../lib/time';
import styles from './Timetable.module.css';
import { useClasses } from './useClasses';

/** Horário semanal das aulas de grupo, com filtro por dia e destaque do dia/aula atual. */
export function Timetable() {
  const classes = useClasses();
  const now = useNow();
  const [selected, setSelected] = useState<string>('todos');
  const clock = now ? lisbonClock(now) : null;

  const days = selected === 'todos' ? CLASS_DAYS : CLASS_DAYS.filter((d) => d.id === selected);

  return (
    <div className={styles.wrap}>
      <div className="tabs tabs--scroll" role="group" aria-label="Filtrar por dia">
        <button type="button" className="tab" aria-pressed={selected === 'todos'} onClick={() => setSelected('todos')}>
          Semana
        </button>
        {CLASS_DAYS.map((d) => (
          <button key={d.id} type="button" className="tab" aria-pressed={selected === d.id} onClick={() => setSelected(d.id)}>
            {d.label.replace('-feira', '')}
            {clock?.day === d.day && <sup>hoje</sup>}
          </button>
        ))}
      </div>

      <div className={`${styles.grid} ${selected !== 'todos' ? styles.single : ''}`}>
        {days.map((d) => {
          const isToday = clock?.day === d.day;
          const sessions = classes.data?.filter((s) => s.day === d.day) ?? [];
          return (
            <section key={d.id} className={`${styles.day} ${isToday ? styles.today : ''}`} aria-label={d.label}>
              <header className={styles.dayHeader}>
                <h3>{d.label.replace('-feira', '')}</h3>
                {isToday && <span className={styles.todayTag}>Hoje</span>}
              </header>
              {classes.status === 'loading' ? (
                <div className={styles.list}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className={`skeleton ${styles.rowSkeleton}`} />
                  ))}
                </div>
              ) : sessions.length ? (
                <ul className={styles.list}>
                  {sessions.map((s, i) => {
                    const live = isToday && clock !== null && clock.minutes >= toMinutes(s.start) && clock.minutes < toMinutes(s.end);
                    const past = isToday && clock !== null && clock.minutes >= toMinutes(s.end);
                    return (
                      <li key={`${s.start}-${s.name}-${i}`} className={`${styles.row} ${live ? styles.live : ''} ${past ? styles.past : ''}`}>
                        <span className={styles.time}>
                          {s.start}
                          <span aria-hidden>–</span>
                          <span className="sr-only"> às </span>
                          {s.end}
                        </span>
                        <span className={styles.name}>{s.name}</span>
                        {(s.trainer || s.room) && <span className={styles.time}>{[s.trainer, s.room].filter(Boolean).join(' · ')}</span>}
                        {live && (
                          <span className={styles.liveTag}>
                            <span className="status-dot" data-tone="open" /> A decorrer
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className={styles.none}>
                  <CalendarX2 aria-hidden /> Sem aulas
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
