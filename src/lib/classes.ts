import type { ClassItem, Closure, Weekday } from '../content/types';
import { normalizeText } from './format';
import { addDays, DAY_NAMES, lisbonClock, lisbonIso, toMinutes, type Tone } from './time';

export type ClassSession = ClassItem;

export const CLASS_DAYS: { id: string; day: Weekday; label: string; short: string }[] = [
  { id: 'segunda', day: 1, label: 'Segunda-feira', short: 'Seg' },
  { id: 'terca', day: 2, label: 'Terça-feira', short: 'Ter' },
  { id: 'quarta', day: 3, label: 'Quarta-feira', short: 'Qua' },
  { id: 'quinta', day: 4, label: 'Quinta-feira', short: 'Qui' },
  { id: 'sexta', day: 5, label: 'Sexta-feira', short: 'Sex' },
  { id: 'sabado', day: 6, label: 'Sábado', short: 'Sáb' },
];

const DAY_BY_NAME: Record<string, Weekday> = {
  domingo: 0,
  segunda: 1,
  'segunda-feira': 1,
  terca: 2,
  'terca-feira': 2,
  quarta: 3,
  'quarta-feira': 3,
  quinta: 4,
  'quinta-feira': 4,
  sexta: 5,
  'sexta-feira': 5,
  sabado: 6,
};

const HHMM = /^(\d{1,2})[:h.](\d{2})$/;
function cleanTime(value: unknown): string | null {
  const m = HHMM.exec(String(value ?? '').trim());
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

/** Converte as linhas da folha "Aulas" (colunas: dia, inicio, fim, aula, ativo). */
export function parseClassRows(rows: Record<string, string>[]): ClassSession[] {
  const out: ClassSession[] = [];
  for (const r of rows) {
    if (String(r.ativo ?? '').trim().toUpperCase() !== 'SIM') continue;
    const day = DAY_BY_NAME[normalizeText(String(r.dia ?? '').trim())];
    const start = cleanTime(r.inicio);
    const end = cleanTime(r.fim);
    const name = String(r.aula ?? '').trim();
    if (day === undefined || !start || !end || !name) continue;
    out.push({ day, start, end, name });
  }
  return sortSessions(out);
}

export function sortSessions(list: ClassSession[]): ClassSession[] {
  return [...list].sort((a, b) => a.day - b.day || toMinutes(a.start) - toMinutes(b.start) || a.name.localeCompare(b.name, 'pt'));
}

export interface ClassStatus {
  tone: Tone;
  label: string;
  classes: string[];
  detail: string;
}

/** "A decorrer agora: Pilates" / "Próxima aula: HIIT · Terça às 19:15" */
export function getClassStatus(now: Date, sessions: ClassSession[], closures: Closure[] = []): ClassStatus | null {
  if (!sessions.length) return null;
  const { day, minutes } = lisbonClock(now);
  const iso = lisbonIso(now);
  // dias em que o ginásio não abre: também não há aulas
  const closed = (offset: number) => closures.some((c) => !c.ranges.length && c.date === addDays(iso, offset));
  const running = closed(0) ? [] : sessions.filter((s) => s.day === day && minutes >= toMinutes(s.start) && minutes < toMinutes(s.end));
  if (running.length) {
    const ends = Math.min(...running.map((s) => toMinutes(s.end)));
    const hh = String(Math.floor(ends / 60)).padStart(2, '0');
    const mm = String(ends % 60).padStart(2, '0');
    return { tone: 'open', label: 'A decorrer agora', classes: unique(running.map((s) => s.name)), detail: `Termina às ${hh}:${mm}` };
  }
  for (let offset = 0; offset <= 21; offset++) {
    if (closed(offset)) continue;
    const d = ((day + offset) % 7) as Weekday;
    const next = sessions.find((s) => s.day === d && (offset > 0 || toMinutes(s.start) > minutes));
    if (next) {
      const sameTime = sessions.filter((s) => s.day === d && s.start === next.start);
      const until = offset * 1440 + toMinutes(next.start) - minutes;
      const when = offset === 0 ? `Hoje às ${next.start}` : offset === 1 ? `Amanhã às ${next.start}` : `${DAY_NAMES[d]} às ${next.start}`;
      return { tone: until <= 120 ? 'soon' : 'closed', label: 'Próxima aula', classes: unique(sameTime.map((s) => s.name)), detail: when };
    }
  }
  return null;
}

export interface PlacedSession extends ClassSession {
  /** Faixa (0…lanes-1) quando há aulas à mesma hora. */
  lane: number;
  lanes: number;
}

/** Distribui as aulas de um dia por faixas, para as que se sobrepõem ficarem lado a lado. */
export function layoutDay(sessions: ClassSession[]): PlacedSession[] {
  const out: PlacedSession[] = [];
  let group: PlacedSession[] = [];
  let ends: number[] = []; // fim da última aula de cada faixa
  const close = () => {
    for (const s of group) s.lanes = ends.length;
    out.push(...group);
    group = [];
    ends = [];
  };
  for (const s of sortSessions(sessions)) {
    const start = toMinutes(s.start);
    if (group.length && start >= Math.max(...ends)) close();
    let lane = ends.findIndex((e) => e <= start);
    if (lane < 0) lane = ends.length;
    ends[lane] = toMinutes(s.end);
    group.push({ ...s, lane, lanes: 1 });
  }
  close();
  return out;
}

function unique(list: string[]): string[] {
  return [...new Set(list)];
}

/**
 * Cópia de segurança do horário das aulas (usada se a Google Sheet não responder).
 * Atualizada em novembro de 2025.
 */
export const FALLBACK_CLASSES: ClassSession[] = sortSessions(
  (
    [
      [1, '09:00', '09:45', 'Circuito'],
      [1, '10:00', '10:45', 'Pilates Clínico'],
      [1, '11:00', '11:45', 'Pilates Clínico'],
      [1, '17:30', '18:15', 'Step'],
      [1, '18:15', '19:00', 'Circuito'],
      [1, '18:15', '19:00', 'Pilates Clínico'],
      [1, '19:30', '20:15', 'Gap'],
      [1, '20:15', '21:00', 'Treino Funcional'],
      [1, '20:15', '21:00', 'Pilates Clínico'],
      [2, '07:05', '07:50', 'Treino Funcional'],
      [2, '09:15', '10:00', 'Pilates Clínico'],
      [2, '18:15', '19:00', 'Pilates Clínico'],
      [2, '18:30', '19:15', 'Circuito'],
      [2, '19:15', '20:00', 'HIIT'],
      [2, '20:15', '21:00', 'Upper'],
      [3, '07:05', '07:50', 'Gap'],
      [3, '09:00', '09:45', 'Treino Funcional'],
      [3, '10:00', '10:45', 'Pilates Clínico'],
      [3, '18:15', '19:00', 'Gap'],
      [3, '18:15', '19:00', 'Pilates Clínico'],
      [3, '19:15', '20:00', 'Zumba'],
      [3, '20:00', '20:45', 'Circuito'],
      [3, '20:00', '20:45', 'Step'],
      [4, '07:05', '07:50', 'Circuito'],
      [4, '09:15', '10:00', 'Pilates Clínico'],
      [4, '18:15', '19:00', 'Treino Funcional'],
      [4, '19:15', '20:00', 'Pilates Clínico'],
      [4, '20:15', '21:00', 'Pilates Clínico'],
      [5, '07:05', '07:50', 'Treino Funcional'],
      [5, '09:00', '09:45', 'Gap'],
      [5, '10:00', '10:45', 'Pilates Clínico'],
      [5, '18:15', '19:00', 'Step'],
      [5, '19:15', '20:00', 'Pilates Clínico'],
      [6, '09:15', '10:00', 'Circuito'],
      [6, '10:00', '10:45', 'Pilates Clínico'],
      [6, '11:00', '11:45', 'Gap'],
      [6, '12:00', '13:00', 'Kickboxing'],
    ] as const
  ).map(([day, start, end, name]) => ({ day: day as Weekday, start, end, name })),
);
