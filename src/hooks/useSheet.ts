import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { getSheetSnapshot, LOADING, retrySheet, subscribeSheet, type SheetRow } from '../lib/sheets';

export type SheetState<T> =
  | { status: 'loading'; data: null }
  | { status: 'ready'; data: T }
  | { status: 'error'; data: null; error: string };

/**
 * Carrega e converte uma folha da Google Sheet.
 * Na pré-renderização e durante a hidratação fica em "loading" (o HTML coincide sempre).
 * Se a folha falhar e houver `fallback`, usa-o em vez de mostrar erro.
 * Com `enabled = false` não faz nada (o conteúdo vem do backoffice).
 */
export function useSheet<T>(tab: string, parse: (rows: SheetRow[]) => T, fallback?: T, enabled = true): SheetState<T> & { retry: () => void } {
  const entry = useSyncExternalStore(
    useCallback((cb: () => void) => (enabled ? subscribeSheet(tab, cb) : () => {}), [tab, enabled]),
    () => getSheetSnapshot(tab),
    () => LOADING,
  );

  const state = useMemo<SheetState<T>>(() => {
    if (entry.status === 'ready') return { status: 'ready', data: parse(entry.rows) };
    if (entry.status === 'error') {
      return fallback !== undefined ? { status: 'ready', data: fallback } : { status: 'error', data: null, error: entry.error };
    }
    return { status: 'loading', data: null };
    // `parse`/`fallback` são constantes de módulo nos sítios onde o hook é usado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry]);

  const retry = useCallback(() => retrySheet(tab), [tab]);
  return { ...state, retry };
}
