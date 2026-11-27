import { Link } from 'react-router';
import { formatRanges, groupWeek, useLinks } from '../../content/site';
import { useContent } from '../../content/store';
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from '../ui/BrandIcons';
import styles from './Footer.module.css';
import { Logo } from './Logo';

export function Footer() {
  const year = new Date().getFullYear();
  const { settings, contact, menu, servicesPage, hours } = useContent();
  const links = useLinks();
  const groups = groupWeek(hours.week).filter((g) => g.ranges.length);
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.top}`}>
        <div className={styles.brand}>
          <Logo variant="white" className={styles.logo} />
          <p className={styles.tagline}>{settings.tagline}</p>
          {settings.footerText && <p className={styles.text}>{settings.footerText}</p>}
          <div className={styles.social}>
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
            <a href={links.whatsapp()} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
              <WhatsAppIcon />
            </a>
          </div>
        </div>

        <nav aria-label="Links rápidos">
          <h3 className={styles.title}>Links rápidos</h3>
          <ul className={styles.links}>
            {menu.items.map((l) => (
              <li key={l.to}>
                <Link to={l.to}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Serviços">
          <h3 className={styles.title}>Serviços</h3>
          <ul className={styles.links}>
            {servicesPage.categories.map((c) => (
              <li key={c.id}>
                <Link to={`/servicos?f=${c.id}#catalogo`}>{c.label}</Link>
              </li>
            ))}
            <li>
              <Link to="/servicos#horarios-aulas">Horário das aulas</Link>
            </li>
          </ul>
        </nav>

        <div>
          <h3 className={styles.title}>Contactos</h3>
          <ul className={styles.contact}>
            <li>
              <a href={contact.mapsUrl} target="_blank" rel="noopener noreferrer">
                {contact.street}
                <br />
                {contact.postalCode} {contact.locality}
              </a>
            </li>
            <li>
              <a href={links.phone}>{contact.phone}</a>
            </li>
            <li>
              <a href={links.mail}>{contact.email}</a>
            </li>
            <li className={styles.hours}>
              {groups.map((g) => (
                <span key={g.short} className={styles.hoursRow}>
                  <span>{g.short}</span> {formatRanges(g.ranges)}
                </span>
              ))}
            </li>
          </ul>
        </div>
      </div>

      <div className={`container ${styles.bottom}`}>
        <span suppressHydrationWarning>
          © {year} {settings.legalName || settings.name}. Todos os direitos reservados.
        </span>
        <a href="#conteudo" className={styles.toTop}>
          Voltar ao topo ↑
        </a>
      </div>
    </footer>
  );
}
