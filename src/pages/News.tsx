import { ArrowRight, Newspaper, RotateCw } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Img } from '../components/ui/Img';
import { PageHero } from '../components/ui/PageHero';
import { Reveal } from '../components/ui/Reveal';
import { useContent } from '../content/store';
import { useNews } from '../features/news/useNews';
import { formatDate, slugify } from '../lib/format';
import styles from './news/News.module.css';

export default function News() {
  const { pages } = useContent();
  const news = useNews();
  const { hash } = useLocation();
  const navigate = useNavigate();

  // Compatibilidade com os links antigos: /noticias#natal → /noticias/natal
  useEffect(() => {
    if (!hash || hash.length < 2) return;
    let raw = hash.slice(1);
    try {
      raw = decodeURIComponent(raw);
    } catch {
      /* manter */
    }
    navigate(`/noticias/${slugify(raw)}`, { replace: true });
  }, [hash, navigate]);

  const [first, ...rest] = news.data ?? [];

  return (
    <>
      <PageHero {...pages.noticias} />

      <section className="section">
        <div className="container">
          {news.status === 'loading' && (
            <div className={styles.grid}>
              {[0, 1, 2].map((i) => (
                <div key={i} className={`skeleton ${styles.skeleton}`} />
              ))}
            </div>
          )}

          {news.status === 'error' && (
            <div className="empty-state">
              <Newspaper aria-hidden />
              <p>Não foi possível carregar as notícias.</p>
              <button type="button" className="btn btn--sm" onClick={news.retry}>
                <RotateCw aria-hidden /> Tentar novamente
              </button>
            </div>
          )}

          {news.status === 'ready' && !first && (
            <div className="empty-state">
              <Newspaper aria-hidden />
              <p>Ainda não há notícias publicadas.</p>
            </div>
          )}

          {first && (
            <Reveal>
              <Link to={`/noticias/${first.slug}`} className={styles.lead}>
                <span className={`zoom ${styles.leadMedia}`}>
                  {first.image ? (
                    <Img src={first.image} alt="" variant="full" />
                  ) : (
                    <span className={styles.placeholder}>
                      <Newspaper aria-hidden />
                    </span>
                  )}
                </span>
                <span className={styles.leadBody}>
                  <span className={styles.meta}>
                    {first.category}
                    {first.date && ` · ${formatDate(first.date)}`}
                  </span>
                  <strong className={styles.leadTitle}>{first.title}</strong>
                  <span className={styles.excerpt}>{first.excerpt}</span>
                  <span className="link-arrow">
                    Ler notícia <ArrowRight aria-hidden />
                  </span>
                </span>
              </Link>
            </Reveal>
          )}

          {rest.length > 0 && (
            <div className={styles.grid}>
              {rest.map((n, i) => (
                <Reveal key={n.slug} delay={(i % 3) * 150}>
                  <Link to={`/noticias/${n.slug}`} className={styles.card}>
                    <span className={`zoom ${styles.cardMedia}`}>
                      {n.image ? (
                        <Img src={n.image} alt="" />
                      ) : (
                        <span className={styles.placeholder}>
                          <Newspaper aria-hidden />
                        </span>
                      )}
                    </span>
                    <span className={styles.meta}>
                      {n.category}
                      {n.date && ` · ${formatDate(n.date)}`}
                    </span>
                    <strong className={styles.cardTitle}>{n.title}</strong>
                    <span className={styles.excerpt}>{n.excerpt}</span>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
