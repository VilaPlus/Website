import type { Hours, TimeRange, Weekday } from '../content/types';

export const TIMEZONE = 'Europe/Lisbon';
export const DAY_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const;

const WEEKDAY_INDEX: Record<string, Weekday> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const lisbonParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const lisbonDate = new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE });

/** Dia da semana e minuto do dia na hora de Lisboa (independente do fuso do visitante). */
export function lisbonClock(date: Date): { day: Weekday; minutes: number } {
  const parts = Object.fromEntries(lisbonParts.formatToParts(date).map((p) => [p.type, p.value]));
  return { day: WEEKDAY_INDEX[parts.weekday] ?? 0, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** Data em Lisboa (AAAA-MM-DD). */
export const lisbonIso = (date: Date): string => lisbonDate.format(date);

/** AAAA-MM-DD + n dias. */
export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export type Tone = 'open' | 'soon' | 'closed';

export interface OpenStatus {
  open: boolean;
  tone: Tone;
  label: string;
  detail: string;
}

/** Horário de um dia concreto: os dias especiais (feriados) ganham ao horário da semana. */
export function rangesOn(hours: Pick<Hours, 'week' | 'closures'>, iso: string, day: Weekday): { ranges: TimeRange[]; special: string } {
  const c = hours.closures.find((x) => x.date === iso);
  return c ? { ranges: c.ranges, special: c.label } : { ranges: hours.week[day] ?? [], special: '' };
}

/** "Aberto agora · fecha às 22:00" / "Fechado · abre Segunda às 07:00" */
export function getOpenStatus(now: Date, hours: Pick<Hours, 'week' | 'closures'>): OpenStatus {
  const { day, minutes } = lisbonClock(now);
  const iso = lisbonIso(now);
  const today = rangesOn(hours, iso, day);
  const current = today.ranges.find((r) => minutes >= toMinutes(r.start) && minutes < toMinutes(r.end));
  if (current) {
    const left = toMinutes(current.end) - minutes;
    return { open: true, tone: left <= 30 ? 'soon' : 'open', label: 'Aberto agora', detail: `Fecha às ${current.end}` };
  }
  const label = today.special && !today.ranges.length ? `Fechado hoje (${today.special})` : 'Fechado agora';
  for (let offset = 0; offset <= 21; offset++) {
    const d = ((day + offset) % 7) as Weekday;
    const { ranges } = rangesOn(hours, addDays(iso, offset), d);
    const next = ranges.find((r) => offset > 0 || toMinutes(r.start) > minutes);
    if (next) {
      const until = offset * 1440 + toMinutes(next.start) - minutes;
      const when = offset === 0 ? `às ${next.start}` : offset === 1 ? `amanhã às ${next.start}` : `${DAY_NAMES[d]} às ${next.start}`;
      return { open: false, tone: until <= 60 ? 'soon' : 'closed', label, detail: `Abre ${when}` };
    }
  }
  return { open: false, tone: 'closed', label: 'Fechado', detail: '' };
}
