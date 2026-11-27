import type { Content, PageKey } from './content/types';
import type { PageMeta } from './types';

/** Páginas do site (pré-renderizadas no build). */
export const ROUTES = ['/', '/servicos', '/projetos', '/galeria', '/treinadores', '/parcerias', '/loja', '/noticias', '/contactos'] as const;

export const NOT_FOUND_META: PageMeta = {
  title: 'Página não encontrada',
  description: 'A página que procuras não existe ou mudou de endereço.',
  noindex: true,
};

export const cleanPath = (pathname: string) => pathname.replace(/\/+$/, '') || '/';
export const isPage = (pathname: string) => (ROUTES as readonly string[]).includes(cleanPath(pathname));

/** Título e descrição de cada página (Google e partilhas). */
export function metaForPath(content: Content, pathname: string): PageMeta | null {
  const path = cleanPath(pathname);
  if (isPage(path)) {
    const s = path === '/' ? content.home : content.pages[path.slice(1) as PageKey];
    return { title: s.seoTitle || content.settings.name, description: s.seoDescription || content.settings.description, image: s.seoImage || content.settings.ogImage || undefined };
  }
  // Páginas dinâmicas (ex.: /noticias/:slug) definem a própria meta.
  if (path.startsWith('/noticias/')) return null;
  return NOT_FOUND_META;
}
