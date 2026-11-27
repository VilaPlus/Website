const dt = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' });
const d = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function when(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return 'agora mesmo';
  if (mins < 60) return `há ${mins} min`;
  if (mins < 24 * 60) return `há ${Math.round(mins / 60)} h`;
  return dt.format(t);
}

export const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? d.format(Date.parse(iso.slice(0, 10))) : '');
export const bytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1).replace('.', ',')} MB`);
export const euro = (n: number) => new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(n || 0);

export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Lê `a.b.0.c` num objeto. */
export function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

/** Descarrega uma tabela para abrir no Excel. */
export function downloadCsv(name: string, header: string[], rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    let s = String(v ?? '').replace(/\r?\n/g, ' ');
    if (/^[=+\-@\t]/.test(s) && typeof v !== 'number') s = `'${s}`; // o Excel não pode tratar texto de visitantes como fórmula
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = '﻿' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Número português para link do WhatsApp. */
export function waLink(phone: string, text = ''): string | null {
  let n = phone.replace(/[^\d+]/g, '').replace(/^00/, '+').replace(/^\+/, '');
  if (/^9\d{8}$/.test(n) || /^2\d{8}$/.test(n)) n = `351${n}`;
  return /^\d{10,15}$/.test(n) ? `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null;
}

export interface Change {
  path: string;
  before: string;
  after: string;
}

const show = (v: unknown) => (v === undefined ? '—' : typeof v === 'string' ? v || '(vazio)' : typeof v === 'boolean' ? (v ? 'sim' : 'não') : Array.isArray(v) ? `${v.length} ${v.length === 1 ? 'item' : 'itens'}` : JSON.stringify(v));

/** Diferenças entre duas versões, campo a campo. */
export function diff(a: unknown, b: unknown, path = '', out: Change[] = []): Change[] {
  if (out.length >= 40 || same(a, b)) return out;
  const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
  if (obj(a) && obj(b) && Array.isArray(a) === Array.isArray(b)) {
    if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) out.push({ path, before: show(a), after: show(b) });
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (Array.isArray(a) && Array.isArray(b) && (Number(k) >= a.length || Number(k) >= b.length)) continue;
      diff(a[k], b[k], path ? `${path} › ${/^\d+$/.test(k) ? Number(k) + 1 : k}` : k, out);
    }
    return out;
  }
  out.push({ path, before: show(a), after: show(b) });
  return out;
}
