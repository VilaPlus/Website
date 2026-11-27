import { useMemo } from 'react';
import { useContent } from '../../content/store';
import { useSheet, type SheetState } from '../../hooks/useSheet';
import { newsFromContent, parseNewsRows, type NewsItem } from '../../lib/news';

/** Notícias: do backoffice ou, enquanto não houver, da Google Sheet antiga. */
export function useNews(): SheetState<NewsItem[]> & { retry: () => void } {
  const { settings, news } = useContent();
  const own = settings.dataSource === 'backoffice';
  const sheet = useSheet('Noticias', parseNewsRows, undefined, !own);
  const items = useMemo(() => newsFromContent(news.items), [news.items]);
  return own ? { status: 'ready', data: items, retry: sheet.retry } : sheet;
}
