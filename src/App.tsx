import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Layout } from './components/layout/Layout';
import { CartProvider } from './features/cart/CartContext';
import Contacts from './pages/Contacts';
import Gallery from './pages/Gallery';
import Home from './pages/Home';
import News from './pages/News';
import NotFound from './pages/NotFound';
import Partners from './pages/Partners';
import Projects from './pages/Projects';
import Services from './pages/Services';
import Shop from './pages/Shop';
import Trainers from './pages/Trainers';

// Artigos de notícias são só do cliente (dados da Google Sheet) — carregados à parte.
const NewsArticle = lazy(() => import('./pages/NewsArticle'));

export function App() {
  return (
    <CartProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="servicos" element={<Services />} />
          <Route path="projetos" element={<Projects />} />
          <Route path="galeria" element={<Gallery />} />
          <Route path="treinadores" element={<Trainers />} />
          <Route path="parcerias" element={<Partners />} />
          <Route path="loja" element={<Shop />} />
          <Route path="noticias" element={<News />} />
          <Route
            path="noticias/:slug"
            element={
              <Suspense fallback={<div style={{ minHeight: '70vh' }} />}>
                <NewsArticle />
              </Suspense>
            }
          />
          <Route path="contactos" element={<Contacts />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </CartProvider>
  );
}
