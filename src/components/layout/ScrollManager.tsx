import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router';

/**
 * Ao mudar de página volta ao topo; se o link tiver âncora (#secção),
 * desliza até ela (espera um pouco caso o conteúdo ainda esteja a carregar).
 */
export function ScrollManager() {
  const { pathname, hash } = useLocation();
  const first = useRef(true);
  const lastPath = useRef(pathname);

  // Antes da pintura: a página nova começa sempre no topo (também para a transição a apanhar no sítio certo).
  useLayoutEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  useEffect(() => {
    const isFirst = first.current;
    first.current = false;

    if (!hash) return;

    let id = '';
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      id = hash.slice(1);
    }
    let tries = 0;
    let timer = 0;
    const attempt = () => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: isFirst ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      if (tries++ < 20) timer = window.setTimeout(attempt, 100);
    };
    // espera pela pintura da nova página
    const raf = requestAnimationFrame(attempt);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
    // Mudanças só nos filtros (?f=…) não fazem scroll.
  }, [pathname, hash]);

  return null;
}
