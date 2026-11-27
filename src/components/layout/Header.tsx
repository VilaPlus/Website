import { ArrowUpRight, Menu, ShoppingBag, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useLinks } from '../../content/site';
import { useContent } from '../../content/store';
import { useCart } from '../../features/cart/CartContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { FacebookIcon, InstagramIcon } from '../ui/BrandIcons';
import { AlertBar } from './AlertBar';
import styles from './Header.module.css';
import { Logo } from './Logo';

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [away, setAway] = useState(false);
  const [menuTop, setMenuTop] = useState<number | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const cart = useCart();
  const { menu, contact } = useContent();
  const links = useLinks();
  useBodyScrollLock(menuOpen);

  // Fecha o menu ao mudar de página.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
    setAway(false);
  }

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      // esconde ao descer, volta a aparecer ao subir
      if (Math.abs(y - last) > 6) {
        setAway(y > last && y > 420);
        last = y;
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Altura real do cabeçalho (barra de aviso + menu) → --header-total, medida no topo da página.
  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (window.scrollY < 24) document.documentElement.style.setProperty('--header-total', `${el.offsetHeight}px`);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    const mq = window.matchMedia('(min-width: 1121px)');
    const onMq = () => mq.matches && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    mq.addEventListener('change', onMq);
    return () => {
      window.removeEventListener('keydown', onKey);
      mq.removeEventListener('change', onMq);
    };
  }, [menuOpen]);

  const mode = menuOpen ? 'menu' : scrolled ? 'solid' : 'top';
  const showCart = cart.count > 0 || pathname.startsWith('/loja');

  return (
    <header
      ref={headerRef}
      className={`vt-header ${styles.header}`}
      data-mode={mode}
      data-scrolled={scrolled || undefined}
      data-away={(away && !menuOpen) || undefined}
    >
      <AlertBar collapsed={scrolled && !menuOpen} />
      <div className={styles.barWrap}>
        <div className={`container ${styles.bar}`}>
          <Link to="/" className={styles.brand} aria-label="Vila Plus — página inicial">
            <Logo variant={mode === 'menu' ? 'white' : 'color'} className={styles.logo} />
          </Link>

          <nav className={styles.nav} aria-label="Menu principal">
            <ul>
              {menu.items.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} end={l.to === '/'} className={styles.link}>
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className={styles.actions}>
            {showCart && (
              <button type="button" className={styles.iconBtn} onClick={cart.open} aria-label={`Abrir carrinho (${cart.count} artigos)`}>
                <ShoppingBag aria-hidden />
                {cart.count > 0 && <span className={styles.badge}>{cart.count}</span>}
              </button>
            )}
            <a className={`btn btn--gold btn--sm ${styles.cta}`} href={links.trial} target="_blank" rel="noopener noreferrer">
              {menu.cta || 'Aula grátis'}
            </a>
            <button
              type="button"
              className={`${styles.iconBtn} ${styles.menuBtn}`}
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
              onClick={() => {
                setMenuTop(headerRef.current?.getBoundingClientRect().bottom ?? null);
                setMenuOpen((o) => !o);
              }}
            >
              {menuOpen ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </div>
        </div>
      </div>

      <div
        id="menu-mobile"
        className={styles.mobile}
        hidden={!menuOpen}
        style={menuTop !== null ? { top: menuTop } : undefined}
      >
        <nav aria-label="Menu principal (telemóvel)">
          <ol className={styles.mobileList}>
            {menu.items.map((l, i) => (
              <li key={l.to} style={{ '--i': i } as CSSProperties}>
                <NavLink to={l.to} end={l.to === '/'} className={styles.mobileLink}>
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ol>
        </nav>
        <div className={styles.mobileFooter}>
          <a className="btn btn--gold btn--block" href={links.trial} target="_blank" rel="noopener noreferrer">
            Marcar aula experimental grátis <ArrowUpRight aria-hidden />
          </a>
          <div className={styles.mobileMeta}>
            <a href={links.phone}>{contact.phone}</a>
            <a href={links.mail}>{contact.email}</a>
          </div>
          <div className={styles.mobileSocial}>
            {contact.instagram && (
              <a href={contact.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                <InstagramIcon />
              </a>
            )}
            {contact.facebook && (
              <a href={contact.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                <FacebookIcon />
              </a>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
