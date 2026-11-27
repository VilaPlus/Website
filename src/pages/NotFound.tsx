import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { useContent } from '../content/store';
import styles from './notfound/NotFound.module.css';

export default function NotFound() {
  const { menu } = useContent();
  return (
    <section className={styles.wrap}>
      <div className="container">
        <p className={styles.code} aria-hidden>
          404
        </p>
        <h1>Página não encontrada</h1>
        <p className={styles.text}>A página que procuras pode ter sido removida, mudado de endereço ou estar temporariamente indisponível.</p>
        <Link className="btn btn--dark" to="/">
          <ArrowLeft aria-hidden /> Voltar ao início
        </Link>
        <nav className={styles.links} aria-label="Páginas sugeridas">
          {menu.items.filter((l) => l.to !== '/').map((l) => (
            <Link key={l.to} to={l.to} className="link-arrow">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
