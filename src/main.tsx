import '@fontsource-variable/archivo/standard.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/transitions.css';

import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { isPreview } from './content/preview';
import { refreshContent } from './content/store';

const container = document.getElementById('root')!;
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Páginas pré-renderizadas são "hidratadas"; as restantes (ex.: artigos) são renderizadas no cliente.
if (container.firstElementChild) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}

// Depois de o site estar no ecrã, vai buscar o que foi publicado entretanto no backoffice.
if (!isPreview()) {
  const refresh = () => void refreshContent();
  if ('requestIdleCallback' in window) window.requestIdleCallback(refresh, { timeout: 1500 });
  else setTimeout(refresh, 300);
}
