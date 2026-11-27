import { useSyncExternalStore } from 'react';
import baked from 'virtual:site-content';
import type { Content, MediaInfo, SitePayload } from './types';

/**
 * Conteúdo do site. Começa com o que foi gravado no build (por isso o site funciona mesmo sem servidor)
 * e, depois de abrir, atualiza-se com o que estiver publicado no backoffice.
 */
let current: SitePayload = baked;
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function applyPayload(next: SitePayload) {
  if (next.version === current.version) return;
  current = next;
  listeners.forEach((l) => l());
}

/** Troca só alguns documentos (pré-visualização ao vivo do backoffice). */
export function patchContent(patch: Partial<Content>) {
  current = { ...current, version: `${current.version}+`, content: { ...current.content, ...patch } };
  listeners.forEach((l) => l());
}

export const getContent = (): Content => current.content;
export const getMediaInfo = (url: string): MediaInfo | undefined => current.media[url];

/** Conteúdo atual, dentro de componentes React. */
export function useContent(): Content {
  return useSyncExternalStore(
    subscribe,
    () => current.content,
    () => baked.content,
  );
}

function isPayload(v: unknown): v is SitePayload {
  const p = v as SitePayload | null;
  return !!p && typeof p.version === 'string' && !!p.content?.settings && !!p.media;
}

/** Vai buscar o conteúdo publicado. Se a API não existir ou falhar, fica o do build. */
export async function refreshContent(opts: { draft?: boolean } = {}): Promise<boolean> {
  try {
    const res = await fetch(opts.draft ? '/api/content?draft=1' : '/api/content', { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) {
      await res.body?.cancel(); // liberta a ligação
      return false;
    }
    const data: unknown = await res.json();
    if (!isPayload(data)) return false;
    applyPayload(data);
    return true;
  } catch {
    return false;
  }
}
