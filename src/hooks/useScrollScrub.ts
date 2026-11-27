import { useEffect, type RefObject } from 'react';

interface Options {
  /**
   * `pin`  — 0 quando o topo do elemento chega ao topo do ecrã, 1 quando o fundo chega ao fundo (secções "presas").
   * `view` — 0 quando o topo do elemento está em `start` (fração do ecrã), 1 quando chega a `end`.
   */
  mode?: 'pin' | 'view';
  start?: number;
  end?: number;
}

/**
 * Liga uma animação ao scroll: escreve `--p` (0→1) no elemento, com amortecimento para ficar suave
 * mesmo com a roda do rato. Só trabalha com o elemento perto do ecrã; com "reduzir movimento" não faz nada.
 */
export function useScrollScrub(ref: RefObject<HTMLElement | null>, { mode = 'pin', start = 1, end = 0 }: Options = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let current = -1;
    let raf = 0;
    let inView = false;

    const target = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = mode === 'pin' ? -r.top / Math.max(1, r.height - vh) : (vh * start - r.top) / Math.max(1, vh * (start - end));
      return Math.min(1, Math.max(0, p));
    };

    const apply = (p: number) => el.style.setProperty('--p', p.toFixed(4));

    const tick = () => {
      const t = target();
      current = current < 0 ? t : current + (t - current) * 0.16;
      if (Math.abs(t - current) < 0.0006) current = t;
      apply(current);
      raf = inView && current !== t ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (inView && !raf) raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.isIntersecting;
        if (inView) {
          wake();
        } else {
          // fora do ecrã: fica logo no valor final, sem animar
          cancelAnimationFrame(raf);
          raf = 0;
          current = target();
          apply(current);
        }
      },
      { rootMargin: '10% 0px' },
    );
    io.observe(el);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
    };
  }, [ref, mode, start, end]);
}
