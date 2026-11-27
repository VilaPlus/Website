import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { WhatsAppIcon } from '../../components/ui/BrandIcons';
import { useLinks } from '../../content/site';
import { useContent } from '../../content/store';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { formatEUR } from '../../lib/format';
import { encodePath, thumbUrl } from '../../lib/media';
import { orderMessage, registerOrder, variantLabel } from './cart';
import { useCart } from './CartContext';
import styles from './CartDrawer.module.css';

export function CartDrawer() {
  const { items, total, count, dispatch, isOpen, close } = useCart();
  const ref = useRef<HTMLDialogElement>(null);
  const [sent, setSent] = useState(false);
  const { products, settings } = useContent();
  const links = useLinks();
  useBodyScrollLock(isOpen);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (isOpen && !d.open) d.showModal();
    if (!isOpen && d.open) d.close();
  }, [isOpen]);

  const closeDrawer = () => {
    setSent(false);
    close();
  };

  return (
    <dialog
      ref={ref}
      className={styles.drawer}
      aria-label="Carrinho"
      onCancel={(e) => {
        e.preventDefault();
        closeDrawer();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDrawer();
      }}
    >
      <div className={styles.panel}>
        <header className={styles.header}>
          <h2>
            O teu carrinho {count > 0 && <span className={styles.count}>{count}</span>}
          </h2>
          <button type="button" className={styles.close} onClick={closeDrawer} aria-label="Fechar carrinho">
            <X aria-hidden />
          </button>
        </header>

        {items.length === 0 ? (
          <div className="empty-state" style={{ flex: 1 }}>
            <ShoppingBag aria-hidden />
            <p>O teu carrinho está vazio.</p>
            <button type="button" className="btn btn--sm" onClick={closeDrawer}>
              Ver produtos
            </button>
          </div>
        ) : (
          <ul className={styles.items}>
            {items.map((i) => (
              <li key={i.key} className={styles.item}>
                <img src={encodePath(thumbUrl(i.image))} alt="" className={styles.thumb} loading="lazy" />
                <div className={styles.info}>
                  <strong>{i.name}</strong>
                  {variantLabel(i) && <span className={styles.variant}>{variantLabel(i)}</span>}
                  <span className={styles.price}>{formatEUR(i.price)}</span>
                  <div className={styles.controls}>
                    <div className={styles.qty} role="group" aria-label={`Quantidade de ${i.name}`}>
                      <button type="button" onClick={() => dispatch({ type: 'qty', key: i.key, delta: -1 })} aria-label="Diminuir">
                        <Minus aria-hidden />
                      </button>
                      <span aria-live="polite">{i.qty}</span>
                      <button type="button" onClick={() => dispatch({ type: 'qty', key: i.key, delta: 1 })} aria-label="Aumentar">
                        <Plus aria-hidden />
                      </button>
                    </div>
                    <button
                      type="button"
                      className={styles.remove}
                      onClick={() => dispatch({ type: 'remove', key: i.key })}
                      aria-label={`Remover ${i.name}`}
                    >
                      <Trash2 aria-hidden />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {items.length > 0 && (
          <footer className={styles.footer}>
            <div className={styles.total}>
              <span>Total</span>
              <strong>{formatEUR(total)}</strong>
            </div>
            {products.cartNote && <p className={styles.note}>{products.cartNote}</p>}
            <a
              className="btn btn--whatsapp btn--block"
              href={links.whatsapp(orderMessage(items, settings.name))}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                registerOrder(items);
                setSent(true);
              }}
            >
              <WhatsAppIcon /> Finalizar por WhatsApp
            </a>
            {sent ? (
              <button
                type="button"
                className="btn btn--block btn--sm"
                onClick={() => {
                  dispatch({ type: 'clear' });
                  closeDrawer();
                }}
              >
                Já enviei — limpar carrinho
              </button>
            ) : (
              <button type="button" className="btn btn--block btn--sm" onClick={closeDrawer}>
                Continuar a comprar
              </button>
            )}
          </footer>
        )}
      </div>
    </dialog>
  );
}
