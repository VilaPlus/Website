import { patchContent, refreshContent } from './store';
import type { Content } from './types';

/**
 * Pré-visualização do backoffice: com `?preview=1` mostra os rascunhos (só a quem tem sessão iniciada).
 * Dentro do backoffice (num iframe) recebe também as alterações à medida que se escreve.
 */
const KEY = 'vp:preview';

export const isEmbedded = () => window.parent !== window;

export function isPreview(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has('preview')) sessionStorage.setItem(KEY, '1');
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function exitPreview() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignorar */
  }
  window.location.href = window.location.pathname;
}

export async function startPreview(): Promise<boolean> {
  const ok = await refreshContent({ draft: true });
  if (ok && isEmbedded()) {
    window.addEventListener('message', (e: MessageEvent<{ type?: string; patch?: Partial<Content> }>) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data?.type === 'vp:content' && e.data.patch) patchContent(e.data.patch);
    });
    window.parent.postMessage({ type: 'vp:ready' }, window.location.origin);
  }
  return ok;
}
