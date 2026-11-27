import { ArrowRight, MapPin } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ContactForm } from '../components/forms/ContactForm';
import { FacebookIcon, InstagramIcon } from '../components/ui/BrandIcons';
import { Reveal } from '../components/ui/Reveal';
import { SectionHeader } from '../components/ui/SectionHeader';
import { groupWeek, useLinks } from '../content/site';
import { useContent } from '../content/store';
import type { HomeSectionId } from '../content/types';
import { CampaignPopup } from '../features/campaign/CampaignPopup';
import { DayLine } from '../features/schedule/DayLine';
import { LiveStatus } from '../features/schedule/LiveStatus';
import styles from './home/Home.module.css';
import { HeroBarbell } from './home/HeroBarbell';
import { ServicesDrum } from './home/ServicesDrum';
import { Statement } from './home/Statement';
import { TrainersBarbell } from './home/TrainersBarbell';

export default function Home() {
  const { home, settings, contact, hours, popup } = useContent();
  const links = useLinks();
  const contactRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [subject, setSubject] = useState('');

  const goToContactForm = () => {
    setSubject(popup.subject);
    contactRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 800);
  };

  const withYear = (t: string) => t.replaceAll('{ano}', String(settings.foundedYear));

  // A ordem e o que aparece escolhem-se no backoffice.
  const sections: Record<HomeSectionId, ReactNode> = {
    services: (
      <section className={`section ${styles.services}`} id="servicos" key="services">
        <div className="container">
          <SectionHeader title={home.servicesTitle} lead={home.servicesLead} />
        </div>
        <Reveal>
          <ServicesDrum />
        </Reveal>
        {home.servicesLink && (
          <div className={`container ${styles.more}`}>
            <Link className="link-arrow" to="/servicos">
              {home.servicesLink} <ArrowRight aria-hidden />
            </Link>
          </div>
        )}
      </section>
    ),
    about: (
      <section className={`section ${styles.about}`} id="sobre" key="about">
        <div className="container">
          <Statement />
          <div className={styles.aboutGrid}>
            <Reveal className={styles.aboutText}>
              <h3>
                {home.storyTitle} <span className={styles.since}>desde {settings.foundedYear}</span>
              </h3>
              <p>{withYear(home.story1)}</p>
            </Reveal>
            <Reveal className={styles.aboutText} delay={150}>
              {home.story2 && <p>{withYear(home.story2)}</p>}
              {home.storyLink && (
                <Link className="link-arrow" to="/projetos">
                  {home.storyLink} <ArrowRight aria-hidden />
                </Link>
              )}
            </Reveal>
          </div>
        </div>
      </section>
    ),
    hours: (
      <section className="section section--soft" id="horarios" key="hours">
        <div className="container">
          <SectionHeader title={home.hoursTitle} lead={<LiveStatus />} />
          <DayLine />
          <div className={styles.hoursFoot}>
            <dl className={styles.hours}>
              {groupWeek(hours.week)
                .filter((g) => g.ranges.length)
                .map((g) => (
                  <div key={g.long}>
                    <dt>{g.long}</dt>
                    <dd>
                      {g.ranges.map((r) => (
                        <span key={r.start} className={styles.range}>
                          {r.start}–{r.end}
                        </span>
                      ))}
                    </dd>
                  </div>
                ))}
            </dl>
            {hours.note && <p className={styles.note}>{hours.note}</p>}
            <div className="btn-row">
              <a className="btn" href={contact.mapsUrl} target="_blank" rel="noopener noreferrer">
                <MapPin aria-hidden /> Como chegar
              </a>
              <Link className="link-arrow" to="/servicos#horarios-aulas">
                Semana completa <ArrowRight aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>
    ),
    team: (
      <section className={`section ${styles.team}`} key="team">
        <div className="container">
          <SectionHeader title={home.teamTitle} lead={home.teamLead} />
        </div>
        <Reveal>
          <TrainersBarbell />
        </Reveal>
        {home.teamLink && (
          <div className={`container ${styles.more}`}>
            <Link className="link-arrow" to="/treinadores">
              {home.teamLink} <ArrowRight aria-hidden />
            </Link>
          </div>
        )}
      </section>
    ),
    contact: (
      <section className="section" id="contacto" ref={contactRef} key="contact">
        <div className="container">
          <SectionHeader title={home.contactTitle} lead={home.contactLead} />
          <div className={styles.contact}>
            <Reveal className={styles.contactInfo}>
              <div className={styles.infoItem}>
                <span className="label">Localização</span>
                <a href={contact.mapsUrl} target="_blank" rel="noopener noreferrer">
                  {contact.street}, {contact.postalCode} {contact.locality}
                </a>
              </div>
              <div className={styles.infoItem}>
                <span className="label">Telefone</span>
                <a href={links.phone} className={styles.big}>
                  {contact.phone}
                </a>
              </div>
              <div className={styles.infoItem}>
                <span className="label">Email</span>
                <a href={links.mail} className={styles.big}>
                  {contact.email}
                </a>
              </div>
              {(contact.instagram || contact.facebook) && (
                <div className={styles.infoItem}>
                  <span className="label">Redes sociais</span>
                  <div className={styles.socialRow}>
                    {contact.instagram && (
                      <a href={contact.instagram} target="_blank" rel="noopener noreferrer">
                        <InstagramIcon /> {contact.instagramLabel || 'Instagram'}
                      </a>
                    )}
                    {contact.facebook && (
                      <a href={contact.facebook} target="_blank" rel="noopener noreferrer">
                        <FacebookIcon /> {contact.facebookLabel || 'Facebook'}
                      </a>
                    )}
                  </div>
                </div>
              )}
            </Reveal>
            <Reveal className="panel" delay={200}>
              <ContactForm defaultSubject={subject} nameInputRef={nameRef} />
            </Reveal>
          </div>
        </div>
      </section>
    ),
  };

  return (
    <>
      <HeroBarbell />
      {home.sections.filter((s) => s.visible).map((s) => sections[s.id])}
      <CampaignPopup onCta={goToContactForm} />
    </>
  );
}
