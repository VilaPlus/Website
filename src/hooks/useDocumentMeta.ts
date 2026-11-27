import { useEffect } from 'react';
import { SITE_URL } from '../content/site';
import { getContent } from '../content/store';
import type { PageMeta } from '../types';

export function fullTitle(title: string): string {
  const { name } = getContent().settings;
  return title.includes(name) ? title : `${title} · ${name}`;
}

function setMeta(attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = value;
}

/** Atualiza título, descrição e tags de partilha ao navegar no cliente. */
export function useDocumentMeta(meta: PageMeta | null, path: string) {
  useEffect(() => {
    if (!meta) return;
    const title = fullTitle(meta.title);
    const url = SITE_URL + path;
    const image = new URL(meta.image ?? '/og-image.jpg', SITE_URL).href;
    document.title = title;
    setMeta('name', 'description', meta.description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', meta.description);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', image);
    setMeta('name', 'robots', meta.noindex ? 'noindex' : 'index,follow');
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = url;
  }, [meta, path]);
}
