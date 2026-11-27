import { Play, Search, SearchX } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router';
import { Img } from '../components/ui/Img';
import { Lightbox } from '../components/ui/Lightbox';
import { PageHero } from '../components/ui/PageHero';
import { useContent } from '../content/store';
import type { Album } from '../content/types';
import { useHydrated } from '../hooks/useHydrated';
import { useListTransition, vtName } from '../hooks/useListTransition';
import { formatMonthYear, normalizeText } from '../lib/format';
import { posterUrl } from '../lib/media';
import styles from './gallery/Gallery.module.css';

type Sort = 'recent' | 'az' | 'za';

function coverOf(a: Album): string {
  if (a.cover) return a.cover;
  const first = a.media[0];
  if (!first) return '/assets/brand/logo.png';
  return first.type === 'video' ? (first.poster ?? posterUrl(first.src) ?? '/assets/brand/logo.png') : first.src;
}

function counts(a: Album) {
  const photos = a.media.filter((m) => m.type === 'image').length;
  const videos = a.media.length - photos;
  return [photos && `${photos} ${photos === 1 ? 'foto' : 'fotos'}`, videos && `${videos} ${videos === 1 ? 'vídeo' : 'vídeos'}`]
    .filter(Boolean)
    .join(' · ');
}

export default function Gallery() {
  const { pages, albums: gallery } = useContent();
  const all = gallery.items;
  const categories = ['Todos', ...gallery.categories.filter((c) => all.some((a) => a.category === c))];
  const hydrated = useHydrated();
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState('Todos');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('recent');
  const animate = useListTransition(`${category}|${sort}`);

  const openId = hydrated ? params.get('album') : null;
  const openAlbum = all.find((a) => a.id === openId) ?? null;

  const setOpen = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set('album', id);
    else next.delete('album');
    setParams(next, { preventScrollReset: true, replace: !id });
  };

  const albums = useMemo(() => {
    const q = normalizeText(query.trim());
    const list = all.filter((a) => {
      if (category !== 'Todos' && a.category !== category) return false;
      if (!q) return true;
      return normalizeText([a.title, a.description, a.location, ...a.tags].join(' ')).includes(q);
    });
    return list.sort((a, b) =>
      sort === 'recent' ? b.date.localeCompare(a.date) : sort === 'az' ? a.title.localeCompare(b.title, 'pt') : b.title.localeCompare(a.title, 'pt'),
    );
  }, [all, category, query, sort]);

  // Álbum em destaque (grande): o mais recente com fotos próprias.
  const featureId = category === 'Todos' && !query ? albums.find((a) => !a.cover)?.id : undefined;

  return (
    <>
      <PageHero {...pages.galeria} />

      <section className="section">
        <div className="container">
          <div className={styles.toolbar}>
            <div className="tabs" role="group" aria-label="Filtrar por categoria" style={{ margin: 0 }}>
              {categories.map((c) => (
                <button key={c} type="button" className="tab" aria-pressed={category === c} onClick={() => animate(() => setCategory(c))}>
                  {c}
                </button>
              ))}
            </div>
            <div className={styles.controls}>
              <label className={styles.search}>
                <Search aria-hidden />
                <span className="sr-only">Pesquisar álbuns</span>
                <input type="search" className="input" placeholder="Pesquisar…" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <label>
                <span className="sr-only">Ordenar</span>
                <select className="input" value={sort} onChange={(e) => {
                    const next = e.target.value as Sort;
                    animate(() => setSort(next));
                  }}
                >
                  <option value="recent">Mais recentes</option>
                  <option value="az">A–Z</option>
                  <option value="za">Z–A</option>
                </select>
              </label>
            </div>
          </div>

          {albums.length ? (
            <div className={styles.grid} aria-live="polite">
              {albums.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`${styles.album} ${a.id === featureId ? styles.feature : ''}`}
                  onClick={() => setOpen(a.id)}
                  data-vt-item
                  style={{ '--vt-name': vtName('album', a.id) } as CSSProperties}
                >
                  <Img src={coverOf(a)} alt="" className={styles.cover} />
                  <span className={styles.shade} />
                  {a.media.some((m) => m.type === 'video') && (
                    <span className={styles.play} aria-hidden>
                      <Play />
                    </span>
                  )}
                  <span className={styles.info}>
                    <span className={styles.meta}>
                      {a.category} · {a.dateLabel || formatMonthYear(a.date)}
                    </span>
                    <strong className={styles.title}>{a.title}</strong>
                    <span className={styles.count}>{counts(a)}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <SearchX aria-hidden />
              <p>Sem resultados para esta pesquisa.</p>
              <button
                type="button"
                className="btn btn--sm"
                onClick={() => {
                  setQuery('');
                  setCategory('Todos');
                }}
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>
      </section>

      <Lightbox
        open={!!openAlbum}
        onClose={() => setOpen(null)}
        title={openAlbum?.title ?? ''}
        subtitle={openAlbum ? `${openAlbum.dateLabel || formatMonthYear(openAlbum.date)} · ${openAlbum.location}` : undefined}
        items={openAlbum?.media ?? []}
      />
    </>
  );
}
