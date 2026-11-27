import { useMemo } from 'react';
import { useContent } from './store';
import type { Content, Hours, TimeRange } from './types';

/** Endereço do site (links de partilha e sitemap). Muda-se com a variável VITE_SITE_URL. */
export const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined) ?? 'https://www.vilaplus.pt';

export function whatsappLink(contact: Content['contact'], message?: string): string {
  const base = `https://wa.me/${contact.whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Links do costume (telefone, WhatsApp, marcação…) já prontos a usar. */
export function useLinks() {
  const { contact } = useContent();
  return useMemo(
    () => ({
      contact,
      trial: contact.trialUrl,
      phone: telHref(contact.phone),
      mail: `mailto:${contact.email}`,
      whatsapp: (message: string = contact.whatsappMessage) => whatsappLink(contact, message),
    }),
    [contact],
  );
}

const ORDER = [1, 2, 3, 4, 5, 6, 0];
const SHORT: Record<number, string> = { 0: 'Dom', 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex', 6: 'Sáb' };
const LONG: Record<number, string> = { 0: 'Domingo', 1: 'Segunda', 2: 'Terça', 3: 'Quarta', 4: 'Quinta', 5: 'Sexta', 6: 'Sábado' };

export interface DayGroup {
  short: string;
  long: string;
  days: number[];
  ranges: TimeRange[];
}

/** Junta dias seguidos com o mesmo horário: "Seg–Sex", "Sábado", "Domingo". */
export function groupWeek(week: Hours['week']): DayGroup[] {
  const groups: DayGroup[] = [];
  let key = '';
  for (const d of ORDER) {
    const ranges = week[d] ?? [];
    const k = JSON.stringify(ranges);
    const last = groups[groups.length - 1];
    if (last && k === key) last.days.push(d);
    else groups.push({ short: '', long: '', days: [d], ranges });
    key = k;
  }
  for (const g of groups) {
    const a = g.days[0];
    const z = g.days[g.days.length - 1];
    g.short = g.days.length === 1 ? LONG[a] : `${SHORT[a]}–${SHORT[z]}`;
    g.long = g.days.length === 1 ? LONG[a] : `${LONG[a]} a ${LONG[z].toLowerCase()}`;
  }
  return groups;
}

export const formatRanges = (ranges: TimeRange[], closed = 'Fechado') => (ranges.length ? ranges.map((r) => `${r.start}–${r.end}`).join(' · ') : closed);
