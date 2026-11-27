import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * `false` na pré-renderização e durante a hidratação; `true` depois.
 * Útil para conteúdo que depende do URL (?f=…) ou do browser, sem erros de hidratação.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
