import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { runViewTransition } from '../../lib/viewTransition';

/**
 * Transição entre páginas: a página nova entra por oito barras verticais — os discos do logótipo.
 * Intercepta os cliques em links internos; o CSS da animação está em styles/transitions.css.
 * Em browsers sem View Transitions (ou com "reduzir movimento") a navegação é a normal.
 */
export function PageTransitions() {
  const navigate = useNavigate();
  const location = useLocation();
  const done = useRef<(() => void) | null>(null);

  // A página nova já está no ecrã: a transição pode avançar.
  useLayoutEffect(() => {
    done.current?.();
    done.current = null;
  }, [location]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (typeof document.startViewTransition !== 'function') return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return; // ficheiros
      e.preventDefault();
      runViewTransition(
        'page',
        () =>
          new Promise<void>((resolve) => {
            const timer = window.setTimeout(resolve, 600); // rede de segurança
            done.current = () => {
              window.clearTimeout(timer);
              resolve();
            };
            navigate(url.pathname + url.search + url.hash);
          }),
      );
    };
    // Fase de captura: corre antes do <Link> do router, que respeita o preventDefault().
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [navigate]);

  return null;
}
