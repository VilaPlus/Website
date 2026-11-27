import { getContent } from '../content/store';

export type SheetRow = Record<string, string>;

export type SheetEntry =
  | { status: 'loading' }
  | { status: 'ready'; rows: SheetRow[] }
  | { status: 'error'; error: string };

const CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 12_000;

export const LOADING: SheetEntry = { status: 'loading' };

const entries = new Map<string, SheetEntry>();
const listeners = new Map<string, Set<() => void>>();

export function sheetUrl(tab: string): string {
  return `https://opensheet.elk.sh/${getContent().settings.sheetId}/${encodeURIComponent(tab)}`;
}

function readSession(tab: string): SheetRow[] | null {
  try {
    const raw = sessionStorage.getItem(`vp:sheet:${tab}`);
    if (!raw) return null;
    const { at, rows } = JSON.parse(raw) as { at: number; rows: SheetRow[] };
    return Date.now() - at < CACHE_TTL_MS && Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

function writeSession(tab: string, rows: SheetRow[]) {
  try {
    sessionStorage.setItem(`vp:sheet:${tab}`, JSON.stringify({ at: Date.now(), rows }));
  } catch {
    /* modo privado / quota — ignorar */
  }
}

function set(tab: string, entry: SheetEntry) {
  entries.set(tab, entry);
  listeners.get(tab)?.forEach((l) => l());
}

async function load(tab: string) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(sheetUrl(tab), { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: unknown = await res.json();
    if (!Array.isArray(data)) throw new Error('Formato inesperado da folha');
    writeSession(tab, data as SheetRow[]);
    set(tab, { status: 'ready', rows: data as SheetRow[] });
  } catch (err) {
    set(tab, { status: 'error', error: err instanceof Error ? err.message : String(err) });
  } finally {
    clearTimeout(timer);
  }
}

function ensureLoaded(tab: string) {
  if (entries.has(tab)) return;
  const cached = readSession(tab);
  if (cached) {
    entries.set(tab, { status: 'ready', rows: cached });
    return;
  }
  entries.set(tab, LOADING);
  void load(tab);
}

/**
 * Pequena "store" das folhas da Google Sheet (via opensheet): pedidos repetidos são partilhados
 * entre componentes e o resultado fica em cache na sessão durante 5 minutos.
 */
export function subscribeSheet(tab: string, listener: () => void): () => void {
  let subs = listeners.get(tab);
  if (!subs) listeners.set(tab, (subs = new Set()));
  subs.add(listener);
  ensureLoaded(tab);
  return () => subs.delete(listener);
}

export function getSheetSnapshot(tab: string): SheetEntry {
  return entries.get(tab) ?? LOADING;
}

export function retrySheet(tab: string) {
  entries.delete(tab);
  ensureLoaded(tab);
  listeners.get(tab)?.forEach((l) => l());
}
