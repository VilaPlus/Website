import { useState, type CSSProperties } from 'react';
import { useContent } from '../../content/store';
import type { Weekday } from '../../content/types';
import { useNow } from '../../hooks/useNow';
import { layoutDay } from '../../lib/classes';
import { addDays, DAY_NAMES, lisbonClock, lisbonIso, rangesOn, toMinutes } from '../../lib/time';
import styles from './DayLine.module.css';
import { useClasses } from './useClasses';

const DAY_START = 6 * 60 + 30;
const DAY_END = 22 * 60 + 30;
const SPAN = DAY_END - DAY_START;
const HOURS = Array.from({ length: 16 }, (_, i) => i + 7);
const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

const DAY_LABEL = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

const pct = (minutes: number) => `${(((minutes - DAY_START) / SPAN) * 100).toFixed(3)}%`;
const len = (minutes: number) => `${((minutes / SPAN) * 100).toFixed(3)}%`;
const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/**
 * O dia no Vila Plus numa linha: horas de abertura, aulas (um disco por aula) e um ponteiro com a hora atual.
 * No telemóvel a linha fica na vertical.
 */
export function DayLine() {
  const now = useNow();
  const classes = useClasses();
  const { hours: opening } = useContent();
  const [picked, setPicked] = useState<Weekday | null>(null);
  const clock = now ? lisbonClock(now) : null;
  const day = picked ?? clock?.day ?? 1;
  const isToday = clock?.day === day;

  const sessions = classes.data ?? [];
  const perDay = WEEK.map((d) => sessions.filter((s) => s.day === d).length);
  const max = Math.max(1, ...perDay);
  // a próxima vez que este dia acontece: apanha feriados e férias
  const date = now && clock ? addDays(lisbonIso(now), (day - clock.day + 7) % 7) : '';
  const { ranges: hours, special } = rangesOn(opening, date, day);
  const blocks = layoutDay(special && !hours.length ? [] : sessions.filter((s) => s.day === day));
  const showNeedle = isToday && clock !== null && clock.minutes >= DAY_START && clock.minutes <= DAY_END;

  return (
    <div className={styles.wrap}>
      <div className={styles.top}>
      <div className={styles.days} role="group" aria-label="Escolher o dia">
        {WEEK.map((d, i) => (
          <button
            key={d}
            type="button"
            className={styles.dayBtn}
            aria-pressed={d === day}
            onClick={() => setPicked(d)}
            aria-label={`${DAY_NAMES[d]}${clock?.day === d ? ' (hoje)' : ''}: ${perDay[i]} aulas`}
          >
            <span className={styles.bar} style={{ '--n': perDay[i] / max } as CSSProperties} aria-hidden />
            <span className={styles.dayName}>{DAY_NAMES[d].slice(0, 3)}</span>
            {clock?.day === d && <span className={styles.todayDot} aria-hidden />}
          </button>
        ))}
      </div>
      <div className={styles.dayInfo} aria-live="polite">
        <strong>{DAY_LABEL[day]}</strong>
        <span>
          {blocks.length > 0 && `${blocks.length} ${blocks.length === 1 ? 'aula' : 'aulas'}`}
          {blocks.length > 0 && hours.length > 0 && ' · '}
          {special && `${special} · `}
          {hours.length ? `aberto ${hours.map((h) => `${h.start}–${h.end}`).join(' e ')}` : 'encerrado'}
        </span>
      </div>
      </div>

      <div className={styles.board} key={day}>
        <div className={styles.axis} aria-hidden>
          {HOURS.filter((h) => !showNeedle || Math.abs(h * 60 - clock.minutes) > 26).map((h) => (
            <span key={h} style={{ '--at': pct(h * 60) } as CSSProperties}>
              {h}h
            </span>
          ))}
        </div>

        <div className={styles.track}>
          {HOURS.map((h) => (
            <i key={h} className={styles.tick} style={{ '--at': pct(h * 60) } as CSSProperties} aria-hidden />
          ))}

          {hours.map((r) => (
            <div
              key={r.start}
              className={styles.open}
              style={{ '--at': pct(toMinutes(r.start)), '--len': len(toMinutes(r.end) - toMinutes(r.start)) } as CSSProperties}
            >
              <span className={styles.openLabel}>
                {r.start}–{r.end}
              </span>
            </div>
          ))}
          {!hours.length && <p className={styles.closed}>{special ? `Fechado: ${special}` : opening.sundayText}</p>}

          <ul className={styles.blocks} aria-label={`Aulas de ${DAY_NAMES[day].toLowerCase()}`}>
            {blocks.map((b, i) => {
              const start = toMinutes(b.start);
              const end = toMinutes(b.end);
              const live = isToday && clock !== null && clock.minutes >= start && clock.minutes < end;
              const past = isToday && clock !== null && clock.minutes >= end;
              return (
                <li
                  key={`${b.start}-${b.name}-${i}`}
                  title={[b.name, `${b.start}–${b.end}`, b.trainer, b.room].filter(Boolean).join(' · ')}
                  className={styles.block}
                  data-state={live ? 'live' : past ? 'past' : undefined}
                  style={
                    {
                      '--at': pct(start),
                      '--len': len(end - start),
                      '--lane': b.lane / b.lanes,
                      '--lanes': b.lanes,
                      '--i': i,
                    } as CSSProperties
                  }
                >
                  <span className={styles.name}>{b.name}</span>
                  <span className={styles.time}>
                    {b.start}
                    <span className={styles.end}>–{b.end}</span>
                  </span>
                </li>
              );
            })}
          </ul>

          {showNeedle && (
            <div className={styles.needle} style={{ '--at': pct(clock.minutes) } as CSSProperties}>
              <span>
                <span className="sr-only">Agora: </span>
                {hhmm(clock.minutes)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
