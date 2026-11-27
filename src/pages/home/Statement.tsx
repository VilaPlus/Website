import { useMemo, useRef, type CSSProperties } from 'react';
import { Img } from '../../components/ui/Img';
import { useContent } from '../../content/store';
import { useScrollScrub } from '../../hooks/useScrollScrub';
import styles from './Statement.module.css';

type Token = { word: string } | { photo: string };

/** "Espaço onde o corpo [1] ganha força" → palavras e fotos. */
function tokenize(text: string, photos: string[]): Token[] {
  return text
    .split(/(\[\d+\])|\s+/)
    .filter((t): t is string => !!t)
    .flatMap((t): Token[] => {
      const n = /^\[(\d+)\]$/.exec(t);
      if (!n) return [{ word: t }];
      const photo = photos[Number(n[1]) - 1];
      return photo ? [{ photo }] : [];
    });
}

/** A frase do site: as palavras acendem com o scroll e as fotografias abrem no meio do texto. */
export function Statement() {
  const ref = useRef<HTMLParagraphElement>(null);
  const { home } = useContent();
  const tokens = useMemo(() => tokenize(home.statement, home.statementPhotos), [home.statement, home.statementPhotos]);
  useScrollScrub(ref, { mode: 'view', start: 0.82, end: 0.12 });

  return (
    <p className={styles.statement} ref={ref}>
      {tokens.map((t, i) => {
        const style = { '--w': ((i + 0.5) / tokens.length).toFixed(3) } as CSSProperties;
        return 'word' in t ? (
          <span key={i} className={styles.word} style={style}>
            {t.word}{' '}
          </span>
        ) : (
          <span key={i} className={styles.photo} style={style}>
            <Img src={t.photo} alt="" />
          </span>
        );
      })}
    </p>
  );
}
