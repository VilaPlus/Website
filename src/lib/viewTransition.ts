type Kind = 'page' | 'list';

function supported(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Corre `update` dentro de uma View Transition (se o browser suportar); senão corre-a logo.
 * O tipo fica em `<html data-vt="…">` para o CSS (styles/transitions.css) saber que animação usar.
 */
export function runViewTransition(kind: Kind, update: () => void | Promise<void>) {
  if (!supported()) {
    void update();
    return;
  }
  const root = document.documentElement;
  root.dataset.vt = kind;
  const vt = document.startViewTransition(() => update());
  const token = String(performance.now());
  root.dataset.vtId = token;
  vt.ready.catch(() => {});
  vt.updateCallbackDone.catch(() => {});
  vt.finished
    .catch(() => {})
    .finally(() => {
      // só limpa se entretanto não tiver começado outra
      if (root.dataset.vtId !== token) return;
      delete root.dataset.vt;
      delete root.dataset.vtId;
    });
}
