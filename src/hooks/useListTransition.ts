import { useCallback, useLayoutEffect, useRef } from 'react';
import { runViewTransition } from '../lib/viewTransition';

/**
 * Filtros animados: os cartões deslizam para a nova posição em vez de "saltarem".
 * `key` é o valor do filtro — a transição avança quando o React acaba de o desenhar.
 * Os cartões precisam de `data-vt-item` e de um `--vt-name` único.
 */
export function useListTransition(key: unknown) {
  const done = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    done.current?.();
    done.current = null;
  }, [key]);

  return useCallback((update: () => void) => {
    runViewTransition(
      'list',
      () =>
        new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 300); // rede de segurança
          done.current = () => {
            window.clearTimeout(timer);
            resolve();
          };
          update();
        }),
    );
  }, []);
}

/** Nome válido e único para o cartão (só letras, números e hífenes). */
export function vtName(prefix: string, id: string): string {
  return `${prefix}-${id.replace(/[^a-z0-9]+/gi, '-')}`;
}
