import { ArrowUpRight } from 'lucide-react';
import { WhatsAppIcon } from '../../components/ui/BrandIcons';
import { MediaViewer } from '../../components/ui/MediaViewer';
import { Modal } from '../../components/ui/Modal';
import { useLinks } from '../../content/site';
import { useContent } from '../../content/store';
import type { Service } from '../../content/types';
import type { MediaItem } from '../../types';
import styles from './Services.module.css';

export function ServiceModal({ service, onClose }: { service: Service | null; onClose: () => void }) {
  const s = service;
  const { servicesPage } = useContent();
  const links = useLinks();
  const media: MediaItem[] = s ? (s.media.length ? s.media : [{ type: 'image', src: s.image, alt: s.title }]) : [];
  const categoryLabel = s ? servicesPage.categories.find((c) => c.id === s.category)?.label : '';

  return (
    <Modal open={!!s} onClose={onClose} title={s?.title ?? ''} eyebrow={categoryLabel} size="xl">
      {s && (
        <div className={styles.modalGrid}>
          <MediaViewer items={media} title={s.title} />
          <div className={styles.modalInfo}>
            <p className={styles.modalLead}>{s.details || s.summary}</p>
            {s.benefits.length > 0 && (
              <div>
                <h3 className={styles.modalH}>{s.benefitsLabel || 'Benefícios'}</h3>
                <ul className="dash-list">
                  {s.benefits.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </div>
            )}
            <dl className={styles.facts}>
              {s.includes && (
                <div>
                  <dt>Inclui</dt>
                  <dd>{s.includes}</dd>
                </div>
              )}
              {s.duration && (
                <div>
                  <dt>Duração</dt>
                  <dd>{s.duration}</dd>
                </div>
              )}
            </dl>
            <div className="btn-row">
              {s.category === 'aulas' && (
                <button
                  type="button"
                  className="btn btn--dark"
                  onClick={() => {
                    onClose();
                    window.setTimeout(() => document.getElementById('horarios-aulas')?.scrollIntoView({ behavior: 'smooth' }), 80);
                  }}
                >
                  Ver horários
                </button>
              )}
              <a className="btn btn--dark" href={links.trial} target="_blank" rel="noopener noreferrer">
                Aula experimental <ArrowUpRight aria-hidden />
              </a>
              <a className="btn btn--whatsapp" href={links.whatsapp(`Olá! Gostava de saber mais sobre: ${s.title}.`)} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon /> Perguntar
              </a>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
