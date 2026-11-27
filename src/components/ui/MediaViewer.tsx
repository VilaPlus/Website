import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { assetUrl, encodePath, posterUrl, thumbUrl } from '../../lib/media';
import type { MediaItem } from '../../types';
import styles from './MediaViewer.module.css';

interface MediaViewerProps {
  items: MediaItem[];
  title: string;
  initialIndex?: number;
  /** "dark" para o ecrã inteiro (galeria). */
  theme?: 'light' | 'dark';
}

function poster(item: MediaItem): string | undefined {
  return item.poster ? encodePath(assetUrl(item.poster)) : posterUrl(item.src) && encodePath(posterUrl(item.src)!);
}

/** Visualizador de fotos e vídeos com miniaturas, setas, teclado (← →) e swipe. */
export function MediaViewer({ items, title, initialIndex = 0, theme = 'light' }: MediaViewerProps) {
  const [index, setIndex] = useState(initialIndex);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const count = items.length;
  const current = items[index];

  const go = (next: number) => {
    const i = (next + count) % count;
    setIndex(i);
  };

  useEffect(() => {
    if (count < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % count);
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count]);

  useEffect(() => {
    const strip = thumbsRef.current;
    const active = strip?.querySelector<HTMLElement>('[aria-current="true"]');
    if (strip && active) {
      strip.scrollTo({ left: active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2, behavior: 'smooth' });
    }
  }, [index]);

  if (!current) return null;

  const onPointerDown = (e: ReactPointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start || count < 2) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1));
  };

  return (
    <div className={`${styles.viewer} ${theme === 'dark' ? styles.dark : ''}`}>
      <div className={styles.stage} onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        {current.type === 'video' ? (
          <video
            key={current.src}
            className={styles.media}
            src={encodePath(assetUrl(current.src))}
            poster={poster(current)}
            controls
            playsInline
            preload="metadata"
            aria-label={current.alt ?? title}
          />
        ) : (
          <img
            key={current.src}
            className={styles.media}
            src={encodePath(assetUrl(current.src))}
            alt={current.alt ?? `${title} — ${index + 1} de ${count}`}
            decoding="async"
          />
        )}

        {count > 1 && (
          <>
            <button type="button" className={`${styles.nav} ${styles.prev}`} onClick={() => go(index - 1)} aria-label="Anterior">
              <ChevronLeft aria-hidden />
            </button>
            <button type="button" className={`${styles.nav} ${styles.next}`} onClick={() => go(index + 1)} aria-label="Seguinte">
              <ChevronRight aria-hidden />
            </button>
            <span className={styles.counter} aria-live="polite">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className={styles.thumbs} ref={thumbsRef} role="list" aria-label="Miniaturas">
          {items.map((item, i) => {
            const src = item.type === 'video' ? poster(item) : encodePath(thumbUrl(item.src));
            return (
              <button
                key={item.src + i}
                type="button"
                role="listitem"
                className={styles.thumb}
                aria-current={i === index}
                aria-label={`${item.type === 'video' ? 'Vídeo' : 'Imagem'} ${i + 1}`}
                onClick={() => go(i)}
              >
                {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <span className={styles.thumbFallback} />}
                {item.type === 'video' && (
                  <span className={styles.play}>
                    <Play aria-hidden />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
