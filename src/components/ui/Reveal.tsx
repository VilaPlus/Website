import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

let observer: IntersectionObserver | null = null;
const callbacks = new WeakMap<Element, () => void>();

function getObserver() {
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            callbacks.get(e.target)?.();
            observer?.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
  }
  return observer;
}

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** Atraso em ms (para entradas em cascata). */
  delay?: number;
  as?: 'div' | 'section' | 'article' | 'li';
  id?: string;
  style?: CSSProperties;
}

/** Faz o conteúdo aparecer suavemente quando entra no ecrã. */
export function Reveal({ children, className, delay = 0, as: Tag = 'div', id, style }: RevealProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) return; // já está visível: não animar
    el.classList.add('reveal--pending');
    callbacks.set(el, () => el.classList.remove('reveal--pending'));
    const io = getObserver();
    io.observe(el);
    return () => {
      io.unobserve(el);
      callbacks.delete(el);
    };
  }, []);

  return (
    <Tag
      ref={ref as never}
      id={id}
      className={className ? `reveal ${className}` : 'reveal'}
      style={delay ? ({ ...style, '--reveal-delay': `${delay}ms` } as CSSProperties) : style}
    >
      {children}
    </Tag>
  );
}
