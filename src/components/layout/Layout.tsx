import { useEffect, useMemo } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useContent } from '../../content/store';
import { CartDrawer } from '../../features/cart/CartDrawer';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import { cleanPath, isPage, metaForPath } from '../../routes-meta';
import { CtaBand } from './CtaBand';
import { FloatingActions } from './FloatingActions';
import { Footer } from './Footer';
import { Header } from './Header';
import styles from './Layout.module.css';
import { PageTransitions } from './PageTransitions';
import { PreviewBar } from './PreviewBar';
import { ScrollManager } from './ScrollManager';
import { ThemeStyle } from './ThemeStyle';

export function Layout() {
  const { pathname, key } = useLocation();
  const content = useContent();
  const clean = cleanPath(pathname);
  // Transição suave só ao navegar (não na primeira pintura — não atrasa o carregamento).
  const animate = key !== 'default';
  const meta = useMemo(() => metaForPath(content, pathname), [content, pathname]);
  useDocumentMeta(meta, pathname);
  const hasHero = isPage(clean);

  // Contador de visitas do backoffice: só a página, sem cookies nem dados da pessoa.
  useEffect(() => {
    if (window.parent !== window || navigator.webdriver) return;
    const t = window.setTimeout(() => {
      fetch('/api/hit', { method: 'POST', body: JSON.stringify({ path: clean }), keepalive: true })
        .then((r) => r.body?.cancel())
        .catch(() => {});
    }, 1500);
    return () => window.clearTimeout(t);
  }, [clean]);

  return (
    <>
      <ThemeStyle />
      <a href="#conteudo" className="skip-link">
        Saltar para o conteúdo
      </a>
      <ScrollManager />
      <PageTransitions />
      <Header />
      <main id="conteudo" tabIndex={-1} className={hasHero ? styles.main : `${styles.main} ${styles.offset}`}>
        <div key={clean} className={animate ? styles.page : undefined}>
          <Outlet />
        </div>
      </main>
      {clean !== '/contactos' && <CtaBand />}
      <Footer />
      <FloatingActions />
      <CartDrawer />
      <PreviewBar />
    </>
  );
}
