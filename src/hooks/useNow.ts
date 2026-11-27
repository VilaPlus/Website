import { useSyncExternalStore } from 'react';

const TICK_MS = 30_000;
let now: Date | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === undefined) {
    now = new Date();
    timer = window.setInterval(() => {
      now = new Date();
      listeners.forEach((l) => l());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

/**
 * Hora atual (relógio partilhado, atualizado a cada 30 s).
 * Devolve `null` na pré-renderização e durante a hidratação, para o HTML coincidir.
 */
export function useNow(): Date | null {
  return useSyncExternalStore(
    subscribe,
    () => now ?? (now = new Date()),
    () => null,
  );
}
