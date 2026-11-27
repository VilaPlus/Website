import { ArrowUpRight, MapPin, Plus } from 'lucide-react';
import { useState } from 'react';
import { ContactForm } from '../components/forms/ContactForm';
import { Img } from '../components/ui/Img';
import { PageHero } from '../components/ui/PageHero';
import { Reveal } from '../components/ui/Reveal';
import { SectionHeader } from '../components/ui/SectionHeader';
import { formatRanges, groupWeek, useLinks } from '../content/site';
import { useContent } from '../content/store';
import { LiveStatus } from '../features/schedule/LiveStatus';
import { jsonLd } from '../lib/format';
import styles from './contacts/Contacts.module.css';

export default function Contacts() {
  const [mapLoaded, setMapLoaded] = useState(false);
  const { pages, contact, contactPage: t, hours, faq, settings } = useContent();
  const links = useLinks();
  const channels = [
    { label: 'Telefone', value: contact.phone, href: links.phone, note: t.phoneNote },
    { label: 'WhatsApp', value: 'Enviar mensagem', href: links.whatsapp(), note: t.whatsappNote, external: true },
    { label: 'Email', value: contact.email, href: links.mail, note: t.emailNote },
  ];

  return (
    <>
      <PageHero {...pages.contactos}>
        <LiveStatus variant="gym" />
      </PageHero>

      <section className="section">
        <div className="container">
          <div className={styles.channels}>
            {channels.map((c, i) => (
              <Reveal key={c.label} delay={i * 200}>
                <a className={styles.channel} href={c.href} {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  <span className="label">{c.label}</span>
                  <strong className={styles.channelValue}>{c.value}</strong>
                  <span className={styles.channelNote}>{c.note}</span>
                  <ArrowUpRight aria-hidden className={styles.channelArrow} />
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--soft" id="localizacao">
        <div className="container">
          <SectionHeader title={t.locationTitle} lead={t.locationLead} />
          <div className={styles.location}>
            <Reveal className={styles.map}>
              {mapLoaded ? (
                <iframe title={`Mapa: localização de ${settings.name}`} src={contact.mapsEmbedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
              ) : (
                <button type="button" className={styles.mapPlaceholder} onClick={() => setMapLoaded(true)}>
                  {t.locationImage && <Img src={t.locationImage} alt="" />}
                  <span className={styles.mapCta}>
                    <MapPin aria-hidden /> Ver mapa interativo
                  </span>
                </button>
              )}
            </Reveal>
            <Reveal className={styles.info} delay={200}>
              <div className={styles.infoRow}>
                <span className="label">Morada</span>
                <p>
                  {contact.street}
                  <br />
                  {contact.postalCode} {contact.locality}
                </p>
              </div>
              <div className={styles.infoRow}>
                <span className="label">Horário</span>
                <dl className={styles.hours}>
                  {groupWeek(hours.week).map((g) => (
                    <div key={g.short}>
                      <dt>{g.short}</dt>
                      <dd className="num">{formatRanges(g.ranges)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              {t.classesNote && (
                <div className={styles.infoRow}>
                  <span className="label">Aulas de grupo</span>
                  <p>{t.classesNote}</p>
                </div>
              )}
              <div className="btn-row">
                <a className="btn" href={contact.mapsUrl} target="_blank" rel="noopener noreferrer">
                  Obter direções <ArrowUpRight aria-hidden />
                </a>
                <a className="btn btn--dark" href={links.trial} target="_blank" rel="noopener noreferrer">
                  Marcar aula
                </a>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section" id="formulario">
        <div className="container container--narrow">
          <SectionHeader title={t.formTitle} lead={t.formLead} />
          <Reveal className="panel">
            <ContactForm />
          </Reveal>
        </div>
      </section>

      <section className="section section--soft" id="faq">
        <div className={`container ${styles.faqLayout}`}>
          <Reveal className={styles.faqIntro}>
            <h2>{faq.title}</h2>
            {faq.lead && <p>{faq.lead}</p>}
            <a className="link-arrow" href={links.whatsapp('Olá! Tenho uma dúvida:')} target="_blank" rel="noopener noreferrer">
              Outra dúvida? Pergunta-nos <ArrowUpRight aria-hidden />
            </a>
          </Reveal>
          <div className={styles.faq}>
            {faq.items.map((f) => (
              <details key={f.q} className={styles.faqItem} name="faq">
                <summary>
                  <span>{f.q}</span>
                  <Plus aria-hidden />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faq.items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          }),
        }}
      />
    </>
  );
}
