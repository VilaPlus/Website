import { ChevronDown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLinks } from '../../content/site';
import { WhatsAppIcon } from '../ui/BrandIcons';
import styles from './FloatingActions.module.css';

/** Botão de WhatsApp (com o "pulse" dourado original) + seta de scroll a saltar. */
export function FloatingActions() {
  const [atBottom, setAtBottom] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const links = useLinks();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 80);
      setAtBottom(window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 120);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <>
      <span className={`${styles.hint} ${scrolled || atBottom ? styles.hintHidden : ''}`} aria-hidden>
        <ChevronDown />
      </span>
      <a
        className={`vt-fab ${styles.whatsapp}`}
        href={links.whatsapp()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar connosco no WhatsApp"
      >
        <WhatsAppIcon size={28} />
      </a>
    </>
  );
}
