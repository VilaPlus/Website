import { ArrowLeft, Check, Link2, Newspaper } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { FacebookIcon, WhatsAppIcon } from '../components/ui/BrandIcons';
import { Img } from '../components/ui/Img';
import { SITE_URL } from '../content/site';
import { useNews } from '../features/news/useNews';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { formatDate } from '../lib/format';
import { assetUrl } from '../lib/media';
import styles from './news/News.module.css';

export default function NewsArticle() {
  const { slug = '' } = useParams();
  const news = useNews();
  const [copied, setCopied] = useState(false);
  const item = news.data?.find((n) => n.slug === slug);
  const others = (news.data ?? []).filter((n) => n.slug !== slug).slice(0, 3);
  const url = `${SITE_URL}/noticias/${slug}`;

  const meta = useMemo(
    () =>
      item
        ? { title: item.title, description: item.excerpt || item.title, image: item.image ? assetUrl(item.image) : undefined }
        : news.status === 'ready'
          ? { title: 'Notícia não encontrada', description: 'Esta notícia já não está disponível.', noindex: true }
          : null,
    [item, news.status],
  );
  useDocumentMeta(meta, `/noticias/${slug}`);

  const share = async () => {
    if (navigator.share && item) {
      try {
        await navigator.share({ title: item.title, url });
        return;
      } catch {
        /* cancelado */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignorar */
    }
  };

  return (
    <section className={`section ${styles.article}`}>
      <div className="container container--narrow">
        <Link to="/noticias" className={`link-arrow ${styles.back}`}>
          <ArrowLeft aria-hidden /> Todas as notícias
        </Link>

        {news.status === 'loading' && (
          <div className={styles.articleSkeleton}>
            <span className="skeleton" style={{ height: 120, width: '80%' }} />
            <span className="skeleton" style={{ height: 420 }} />
            <span className="skeleton" style={{ height: 140 }} />
          </div>
        )}

        {news.status !== 'loading' && !item && (
          <div className="empty-state">
            <Newspaper aria-hidden />
            <h1 className={styles.notFound}>Notícia não encontrada</h1>
            <p>Esta notícia pode ter sido removida ou mudado de endereço.</p>
            <Link className="btn btn--dark" to="/noticias">
              Ver todas as notícias
            </Link>
          </div>
        )}

        {item && (
          <article>
            <header className={styles.articleHeader}>
              <span className={styles.meta}>
                {item.category}
                {item.date && ` · ${formatDate(item.date)}`}
              </span>
              <h1>{item.title}</h1>
            </header>
            {item.image && <Img src={item.image} alt={item.title} variant="full" priority className={styles.articleImage} />}
            <div className="prose">
              {item.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {item.hashtags.length > 0 && (
              <ul className={`tag-list ${styles.hashtags}`} aria-label="Hashtags">
                {item.hashtags.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            )}
            <div className={styles.share}>
              <span className="label">Partilhar</span>
              <div className="btn-row">
                <a
                  className="btn btn--sm btn--whatsapp"
                  href={`https://wa.me/?text=${encodeURIComponent(`${item.title} — ${url}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon /> WhatsApp
                </a>
                <a className="btn btn--sm" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
                  <FacebookIcon /> Facebook
                </a>
                <button type="button" className="btn btn--sm" onClick={share}>
                  {copied ? <Check aria-hidden /> : <Link2 aria-hidden />}
                  {copied ? 'Link copiado' : 'Copiar link'}
                </button>
              </div>
            </div>
          </article>
        )}

        {item && others.length > 0 && (
          <aside className={styles.more}>
            <h2>Mais notícias</h2>
            <div className={styles.moreList}>
              {others.map((n) => (
                <Link key={n.slug} to={`/noticias/${n.slug}`} className={styles.moreItem}>
                  {n.image ? <Img src={n.image} alt="" /> : <span className={styles.placeholder} />}
                  <span>
                    <small>{n.category}</small>
                    <strong>{n.title}</strong>
                  </span>
                </Link>
              ))}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
