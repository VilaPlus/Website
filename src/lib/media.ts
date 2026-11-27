import { getMediaInfo } from '../content/store';
import manifest from '../data/media-manifest.json';

interface ManifestEntry {
  w?: number;
  h?: number;
  thumb?: string;
  poster?: string;
}

const MANIFEST = manifest as Record<string, ManifestEntry>;
const FALLBACK_IMAGE = '/assets/brand/logo.png';

/**
 * Normaliza caminhos vindos da Google Sheet ("../assets/x.jpg", "assets/x.jpg", "/assets/x.jpg")
 * para URLs absolutas. Links externos (https://…) passam tal como estão.
 */
export function assetUrl(src: string | undefined | null): string {
  const s = String(src ?? '').trim();
  if (!s) return FALLBACK_IMAGE;
  if (/^(https?:)?\/\//i.test(s) || s.startsWith('data:')) return s;
  const clean = s.replace(/^(\.\.\/|\.\/)+/, '').replace(/^\/+/, '');
  return '/' + clean;
}

function entry(src: string): ManifestEntry | undefined {
  const url = assetUrl(src);
  return MANIFEST[url] ?? MANIFEST[safeDecode(url)] ?? getMediaInfo(url);
}

function safeDecode(url: string): string {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}

/** Versão leve (miniatura WebP) para grelhas e cartões. */
export function thumbUrl(src: string): string {
  return entry(src)?.thumb ?? assetUrl(src);
}

export function imageSize(src: string): { width?: number; height?: number } {
  const e = entry(src);
  return { width: e?.w, height: e?.h };
}

/** Capa de um vídeo (gerada automaticamente pelo `npm run images`). */
export function posterUrl(videoSrc: string): string | undefined {
  return entry(videoSrc)?.poster;
}

/** Codifica espaços e parênteses (nomes de ficheiros do WhatsApp) para URLs válidas. */
export function encodePath(url: string): string {
  if (/^(https?:)?\/\//i.test(url)) return url;
  return encodeURI(safeDecode(url));
}
