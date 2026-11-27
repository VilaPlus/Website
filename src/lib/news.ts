import type { NewsEntry } from '../content/types';
import { compareIsoDesc, parseHashtags, slugify } from './format';
import type { SheetRow } from './sheets';

export interface NewsItem {
  slug: string;
  category: string;
  title: string;
  image: string | null;
  paragraphs: string[];
  excerpt: string;
  hashtags: string[];
  date: string;
}

const excerptOf = (plain: string) => (plain.length > 160 ? plain.slice(0, 157).replace(/\s+\S*$/, '') + '…' : plain);

/** Notícias escritas no backoffice. */
export function newsFromContent(items: NewsEntry[]): NewsItem[] {
  return items
    .map((n) => {
      const paragraphs = n.text
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);
      return { slug: n.slug, category: n.category || 'Notícia', title: n.title, image: n.image || null, paragraphs, excerpt: excerptOf(paragraphs.join(' ').replace(/\s+/g, ' ')), hashtags: n.hashtags, date: n.date };
    })
    .sort((a, b) => compareIsoDesc(a.date, b.date));
}

/** Converte as linhas da folha "Noticias" (slug, categoria, titulo, imagem, texto, hashtags, data). */
export function parseNewsRows(rows: SheetRow[]): NewsItem[] {
  const seen = new Set<string>();
  const out: NewsItem[] = [];
  for (const r of rows) {
    const title = String(r.titulo ?? '').trim();
    if (!title) continue;
    let slug = slugify(String(r.slug ?? '').trim() || title) || 'noticia';
    while (seen.has(slug)) slug += '-2';
    seen.add(slug);
    const paragraphs = String(r.texto ?? '')
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const plain = paragraphs.join(' ');
    out.push({
      slug,
      category: String(r.categoria ?? '').trim() || 'Notícia',
      title,
      image: String(r.imagem ?? '').trim() || null,
      paragraphs,
      excerpt: excerptOf(plain),
      hashtags: parseHashtags(r.hashtags),
      date: String(r.data ?? '').trim(),
    });
  }
  return out.sort((a, b) => compareIsoDesc(a.date, b.date));
}
