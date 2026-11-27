import { useEffect } from 'react';

let locks = 0;

/** Bloqueia o scroll da página enquanto `active` (suporta vários modais em simultâneo). */
export function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const body = document.body;
    if (locks === 0) {
      const scrollbar = window.innerWidth - document.documentElement.clientWidth;
      body.style.setProperty('--scrollbar-gap', `${scrollbar}px`);
      body.classList.add('scroll-locked');
    }
    locks++;
    return () => {
      locks--;
      if (locks === 0) {
        body.classList.remove('scroll-locked');
        body.style.removeProperty('--scrollbar-gap');
      }
    };
  }, [active]);
}
