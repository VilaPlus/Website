const eur = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });

/** "29,5" | "29.5" | 29.5 → 29.5 */
export function parsePrice(value: unknown): number {
  const n = Number.parseFloat(String(value ?? '').replace(/\s|€/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export function formatEUR(value: number): string {
  return eur.format(value);
}

/** "XS, S;M | L" → ["XS","S","M","L"] */
export function parseList(value: unknown): string[] {
  return String(value ?? '')
    .split(/[;,|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Aceita "#a,#b", "#a #b" ou "#a#b". */
export function parseHashtags(value: unknown): string[] {
  const tags = String(value ?? '').match(/#[^\s,#]+/g) ?? [];
  return [...new Set(tags)];
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

const monthYear = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

export function formatMonthYear(iso: string): string {
  const d = parseIsoDate(iso);
  if (!d) return '';
  const s = monthYear.format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatDate(iso: string): string {
  const d = parseIsoDate(iso);
  return d ? fullDate.format(d) : '';
}

/** Ordenação por data desc. com datas inválidas no fim. */
export function compareIsoDesc(a: string, b: string): number {
  return (parseIsoDate(b)?.getTime() ?? -Infinity) - (parseIsoDate(a)?.getTime() ?? -Infinity);
}

/** JSON para dentro de <script>: "<" é escapado, para um texto do backoffice nunca conseguir fechar a etiqueta. */
export const jsonLd = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c');
