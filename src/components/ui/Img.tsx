import type { ImgHTMLAttributes } from 'react';
import { assetUrl, encodePath, imageSize, thumbUrl } from '../../lib/media';

interface ImgProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  alt: string;
  /** "thumb" usa a miniatura leve (cartões/grelhas); "full" a imagem completa. */
  variant?: 'thumb' | 'full';
  priority?: boolean;
}

/**
 * Imagem otimizada: usa a miniatura WebP quando existe, define largura/altura
 * (evita "saltos" no layout) e carrega de forma preguiçosa por omissão.
 */
export function Img({ src, alt, variant = 'thumb', priority = false, ...rest }: ImgProps) {
  const full = assetUrl(src);
  const chosen = variant === 'thumb' ? thumbUrl(src) : full;
  const { width, height } = imageSize(src);
  return (
    <img
      src={encodePath(chosen)}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : undefined}
      onError={(e) => {
        // Imagem partida (ex.: link errado na Google Sheet) → mostra o logótipo.
        const img = e.currentTarget;
        if (img.dataset.broken) return;
        img.dataset.broken = '1';
        img.srcset = '';
        img.src = '/assets/brand/logo.png';
      }}
      {...rest}
    />
  );
}
