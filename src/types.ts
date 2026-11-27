export interface MediaItem {
  type: 'image' | 'video';
  src: string;
  alt?: string;
  /** Imagem de capa (vídeos). Se faltar, é usada a capa gerada automaticamente. */
  poster?: string;
}

export interface PageMeta {
  title: string;
  description: string;
  image?: string;
  /** Não indexar (ex.: 404). */
  noindex?: boolean;
}
