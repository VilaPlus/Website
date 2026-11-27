import { PackageSearch, RotateCw, Send, ShoppingBag } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { FormStatus, Honeypot } from '../components/forms/FormStatus';
import { useFormSubmit } from '../components/forms/useFormSubmit';
import { PageHero } from '../components/ui/PageHero';
import { Reveal } from '../components/ui/Reveal';
import { SectionHeader } from '../components/ui/SectionHeader';
import { useContent } from '../content/store';
import { useCart } from '../features/cart/CartContext';
import { useListTransition } from '../hooks/useListTransition';
import { useNow } from '../hooks/useNow';
import { useProducts } from '../features/shop/useProducts';
import { pickFeatured } from '../lib/products';
import styles from './shop/Shop.module.css';
import { ProductCard } from './shop/ProductCard';

export default function Shop() {
  const { pages, products: t } = useContent();
  const products = useProducts();
  const now = useNow();
  const cart = useCart();
  const [category, setCategory] = useState('todos');
  const animate = useListTransition(category);

  const featured = products.data && now ? pickFeatured(products.data, now) : undefined;
  const available = useMemo(() => new Set(products.data?.map((p) => p.category)), [products.data]);
  const list = useMemo(
    () => (products.data ?? []).filter((p) => (category === 'todos' || p.category === category) && p.id !== featured?.id),
    [products.data, category, featured],
  );
  const categories = [{ id: 'todos', label: 'Todos' }, ...t.categories.filter((c) => available.has(c.id) || !products.data)];

  return (
    <>
      <PageHero {...pages.loja} />

      {products.status === 'loading' && (
        <section className="section">
          <div className="container">
            <div className={styles.grid}>
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className={`skeleton ${styles.skeletonCard}`} />
              ))}
            </div>
          </div>
        </section>
      )}

      {products.status === 'error' && (
        <section className="section">
          <div className="container empty-state">
            <PackageSearch aria-hidden />
            <p>Não foi possível carregar os produtos neste momento.</p>
            <button type="button" className="btn btn--sm" onClick={products.retry}>
              <RotateCw aria-hidden /> Tentar novamente
            </button>
          </div>
        </section>
      )}

      {products.status === 'ready' && (
        <>
          {featured && (
            <section className="section section--soft" id="destaque">
              <div className="container">
                <ProductCard product={featured} featured />
              </div>
            </section>
          )}

          <section className="section" id="produtos">
            <div className="container">
              <SectionHeader title={t.title} />
              <div className="tabs tabs--scroll" role="group" aria-label="Categorias de produtos">
                {categories.map((c) => (
                  <button key={c.id} type="button" className="tab" aria-pressed={category === c.id} onClick={() => animate(() => setCategory(c.id))}>
                    {c.label}
                  </button>
                ))}
              </div>
              {list.length ? (
                <div className={styles.grid}>
                  {list.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <PackageSearch aria-hidden />
                  <p>Sem produtos nesta categoria de momento.</p>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      <section className="section section--soft" id="encomenda">
        <div className="container container--narrow">
          <SectionHeader title={t.orderTitle} lead={t.orderLead} />
          <Reveal className="panel">
            <OrderForm />
          </Reveal>
        </div>
      </section>

      {cart.count > 0 && (
        <button type="button" className={styles.cartFab} onClick={cart.open}>
          <ShoppingBag aria-hidden /> Ver carrinho <span>{cart.count}</span>
        </button>
      )}
    </>
  );
}

function OrderForm() {
  const id = useId();
  const { forms } = useContent();
  const { state, onSubmit, sending } = useFormSubmit({
    endpoint: forms.general,
    kind: 'encomenda',
    successMessage: 'Pedido enviado! Vamos contactar-te para confirmar a encomenda.',
  });
  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <input type="hidden" name="_subject" value="Encomenda Loja Vila Plus" />
      <Honeypot />
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${id}-n`}>
            Nome<span className="req">*</span>
          </label>
          <input id={`${id}-n`} name="nome" className="input" required autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-e`}>
            Email<span className="req">*</span>
          </label>
          <input id={`${id}-e`} name="email" type="email" className="input" required autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-p`}>
            Produto(s) pretendido(s)<span className="req">*</span>
          </label>
          <input id={`${id}-p`} name="produto" className="input" required />
        </div>
        <div className="field">
          <label htmlFor={`${id}-q`}>Quantidade</label>
          <input id={`${id}-q`} name="quantidade" type="number" min={1} className="input" inputMode="numeric" />
        </div>
        <div className="field span-2">
          <label htmlFor={`${id}-o`}>Observações</label>
          <textarea id={`${id}-o`} name="observacoes" rows={3} className="input" placeholder="Tamanhos, cores, prazos, alternativas…" />
        </div>
        <label className="checkbox span-2">
          <input type="checkbox" name="consentimento" value="sim" required />
          <span>Aceito ser contactado sobre este pedido.</span>
        </label>
      </div>
      <button type="submit" className="btn btn--dark" disabled={sending}>
        <Send aria-hidden /> {sending ? 'A enviar…' : 'Enviar pedido'}
      </button>
      <FormStatus state={state} />
    </form>
  );
}
