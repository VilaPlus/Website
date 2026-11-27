import { ArrowUpRight } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { Img } from '../../components/ui/Img';
import { useLinks } from '../../content/site';
import { useContent } from '../../content/store';
import { LiveStatus } from '../../features/schedule/LiveStatus';
import { useScrollScrub } from '../../hooks/useScrollScrub';
import { assetUrl, encodePath } from '../../lib/media';
import styles from './Hero.module.css';

interface Plate {
  /** -1 = lado esquerdo, 1 = lado direito */
  side: -1 | 1;
  /** posição a partir do centro (0 = disco maior) */
  k: 0 | 1 | 2 | 3;
  /** índice na lista do backoffice */
  index: number;
}

/** O logótipo: quatro discos de cada lado. Os grandes são vídeo, os pequenos fotografia. */
const PLATES: Plate[] = [
  { side: -1, k: 3, index: 6 },
  { side: -1, k: 2, index: 4 },
  { side: -1, k: 1, index: 2 },
  { side: -1, k: 0, index: 0 },
  { side: 1, k: 0, index: 1 },
  { side: 1, k: 1, index: 3 },
  { side: 1, k: 2, index: 5 },
  { side: 1, k: 3, index: 7 },
];

type Conn = { saveData?: boolean; effectiveType?: string };

/** Vídeo só se o visitante não pediu "reduzir movimento" nem "poupança de dados". */
function canPlayVideo(): boolean {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conn = (navigator as Navigator & { connection?: Conn }).connection;
  const slow = !!conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? '');
  return !reduce && !slow;
}

/** Toca os vídeos só enquanto o topo está no ecrã e o separador ativo. */
function useClips(ref: RefObject<HTMLElement | null>, clipsKey: string) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !canPlayVideo()) return;
    const clips = [...root.querySelectorAll('video')];
    let inView = true;
    const sync = () => {
      for (const v of clips) {
        if (inView && !document.hidden) v.play().catch(() => {});
        else v.pause();
      }
    };
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      sync();
    });
    io.observe(root);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [ref, clipsKey]);
}

/**
 * Topo da página inicial: o halter do logótipo em grande, com os discos a servir de janela para o ginásio.
 * Ao entrar, os discos são carregados na barra; ao fazer scroll, abrem até encher o ecrã.
 */
export function HeroBarbell() {
  const ref = useRef<HTMLElement>(null);
  const { home, settings } = useContent();
  const links = useLinks();
  useScrollScrub(ref);
  useClips(ref, home.plates.map((p) => p.video).join('|'));

  return (
    <section className={styles.hero} id="home" ref={ref}>
      <div className={styles.stage}>
        <div className={styles.rod} aria-hidden />

        <div className={styles.copy}>
          <h1 className={styles.title}>
            <span className={styles.line}>
              <span>{home.titleLine1}</span>
            </span>
            <span className={styles.line}>
              <span>
                {home.titleLine2} <em>{home.titleHighlight}</em>
              </span>
            </span>
            <span className={styles.line}>
              <span>{home.titleLine3}</span>
            </span>
          </h1>
          {home.lead && <p className={styles.lead}>{home.lead}</p>}
          <div className={`btn-row btn-row--center ${styles.ctas}`}>
            <a className="btn btn--gold" href={links.trial} target="_blank" rel="noopener noreferrer">
              {home.ctaPrimary} <ArrowUpRight aria-hidden />
            </a>
            <a className="btn" href="#servicos">
              {home.ctaSecondary}
            </a>
          </div>
          <div className={styles.status}>
            <LiveStatus variant="inline" />
          </div>
        </div>

        <div className={styles.plates} aria-hidden>
          {PLATES.map((p) => {
            const m = home.plates[p.index];
            return (
            <div
              key={`${p.side}${p.k}`}
              className={styles.plate}
              data-k={p.k}
              style={{ '--s': p.side, '--k': p.k } as CSSProperties}
            >
              <div className={styles.media}>
                {m?.video ? (
                  <video
                    key={m.video}
                    src={encodePath(assetUrl(m.video))}
                    poster={m.image ? encodePath(assetUrl(m.image)) : undefined}
                    muted
                    loop
                    playsInline
                    preload="none"
                    disablePictureInPicture
                    tabIndex={-1}
                  />
                ) : (
                  m?.image && <Img src={m.image} alt="" priority />
                )}
              </div>
            </div>
            );
          })}
        </div>

        <p className={styles.tagline} aria-label={settings.tagline}>
          {settings.tagline.split(' ').map((w, i) => (
            <span key={w} className={styles.word} aria-hidden>
              <span style={{ '--i': i } as CSSProperties}>{w}</span>
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
