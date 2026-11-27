import { Check, Plus } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { Img } from '../../components/ui/Img';
import { useCart } from '../../features/cart/CartContext';
import { vtName } from '../../hooks/useListTransition';
import { formatEUR } from '../../lib/format';
import { useContent } from '../../content/store';
import { categoryLabel, type Product } from '../../lib/products';
import styles from './Shop.module.css';

/** Cartão de produto com escolha de tamanho/cor. `featured` = destaque da semana. */
export function ProductCard({ product: p, featured = false }: { product: Product; featured?: boolean }) {
  const cart = useCart();
  const { products } = useContent();
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [warn, setWarn] = useState(false);
  const [added, setAdded] = useState(false);

  const needsSize = p.sizes.length > 0 && !size;
  const needsColor = p.colors.length > 0 && !color;

  const add = () => {
    if (needsSize || needsColor) {
      setWarn(true);
      return;
    }
    cart.dispatch({ type: 'add', item: { productId: p.id, name: p.name, price: p.price, image: p.image, size, color } });
    setWarn(false);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  const missing = [needsSize && 'um tamanho', needsColor && 'uma cor'].filter(Boolean).join(' e ');

  return (
    <article
      className={`${styles.product} ${featured ? styles.featured : ''}`}
      data-vt-item
      style={{ '--vt-name': vtName('prod', p.id) } as CSSProperties}
    >
      <div className={`zoom ${styles.media}`}>
        <Img src={p.image} alt={p.name} variant={featured ? 'full' : 'thumb'} />
        {featured && <span className={styles.featuredTag}>Produto da semana</span>}
      </div>
      <div className={styles.body}>
        <span className="label">{categoryLabel(products.categories, p.category)}</span>
        <h3>{p.name}</h3>
        {p.description && <p className={styles.desc}>{p.description}</p>}

        {p.sizes.length > 0 && (
          <fieldset className={styles.variants}>
            <legend>Tamanho</legend>
            <div className={styles.options}>
              {p.sizes.map((s) => (
                <button key={s} type="button" className={styles.option} aria-pressed={size === s} onClick={() => setSize(s)}>
                  {s}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {p.colors.length > 0 && (
          <fieldset className={styles.variants}>
            <legend>Cor</legend>
            <div className={styles.options}>
              {p.colors.map((c) => (
                <button key={c} type="button" className={styles.option} aria-pressed={color === c} onClick={() => setColor(c)}>
                  {c}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className={styles.footer}>
          <span className={`num ${styles.price}`}>
            {p.oldPrice > p.price && (
              <del className={styles.oldPrice}>
                <span className="sr-only">Antes </span>
                {formatEUR(p.oldPrice)}
              </del>
            )}
            {formatEUR(p.price)}
            {featured && <small>IVA incluído</small>}
          </span>
          {p.soldOut ? (
            <span className={styles.soldOut}>Esgotado</span>
          ) : (
          <button
            type="button"
            className={featured ? 'btn btn--dark' : styles.add}
            onClick={add}
            disabled={added}
            aria-label={featured ? undefined : `Adicionar ${p.name} ao carrinho`}
          >
            {added ? <Check aria-hidden /> : <Plus aria-hidden />}
            {featured && (added ? 'Adicionado' : 'Adicionar ao carrinho')}
          </button>
          )}
        </div>
        {warn && missing && (
          <p className={styles.warn} role="alert">
            Escolhe {missing} antes de adicionar.
          </p>
        )}
      </div>
    </article>
  );
}
