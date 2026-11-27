import { ArrowUpRight, Mail, Plus, Send } from 'lucide-react';
import { useId, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router';
import { FormStatus, Honeypot } from '../components/forms/FormStatus';
import { useFormSubmit } from '../components/forms/useFormSubmit';
import { WhatsAppIcon } from '../components/ui/BrandIcons';
import { Img } from '../components/ui/Img';
import { Modal } from '../components/ui/Modal';
import { PageHero } from '../components/ui/PageHero';
import { Reveal } from '../components/ui/Reveal';
import { SectionHeader } from '../components/ui/SectionHeader';
import { useLinks } from '../content/site';
import { useContent } from '../content/store';
import type { Trainer } from '../content/types';
import { useHydrated } from '../hooks/useHydrated';
import { useListTransition, vtName } from '../hooks/useListTransition';
import styles from './trainers/Trainers.module.css';

const MAX_CV_BYTES = 0.5 * 1024 * 1024;

export default function Trainers() {
  const { pages, trainers, trainersPage: t } = useContent();
  const links = useLinks();
  const [filter, setFilter] = useState('todos');
  const animate = useListTransition(filter);
  const hydrated = useHydrated();
  const [params, setParams] = useSearchParams();
  // Perfil aberto fica no endereço (?perfil=ricardo): dá para partilhar e abrir a partir da página inicial.
  const open = (hydrated && trainers.items.find((x) => x.id === params.get('perfil'))) || null;
  const setOpen = (t: Trainer | null) => setParams(t ? { perfil: t.id } : {}, { preventScrollReset: true, replace: !t });
  const list = filter === 'todos' ? trainers.items : trainers.items.filter((x) => x.areas.includes(filter));

  return (
    <>
      <PageHero {...pages.treinadores}>
        <div className="btn-row">
          <a className="btn btn--gold" href="#equipa">
            Conhecer a equipa
          </a>
          {t.careersEnabled && (
            <a className="btn" href="#candidatura">
              {t.careersTitle}
            </a>
          )}
        </div>
      </PageHero>

      <section className="section" id="equipa">
        <div className="container">
          <div className="tabs tabs--scroll" role="group" aria-label="Filtrar por área">
            {[{ id: 'todos', label: 'Todos' }, ...t.filters].map((f) => (
              <button key={f.id} type="button" className="tab" aria-pressed={filter === f.id} onClick={() => animate(() => setFilter(f.id))}>
                {f.label}
              </button>
            ))}
          </div>
          <div className={styles.grid} aria-live="polite">
            {list.map((p) => (
              <button
                key={p.id}
                type="button"
                className={styles.card}
                onClick={() => setOpen(p)}
                aria-label={`Ver perfil de ${p.name}`}
                data-vt-item
                style={{ '--vt-name': vtName('perfil', p.id) } as CSSProperties}
              >
                <Img src={p.photo} alt="" className={styles.photo} style={{ objectPosition: `50% ${p.focusY}%` }} />
                <span className={styles.shade} />
                <span className={styles.info}>
                  <strong className={styles.name}>{p.name}</strong>
                  <span className={styles.role}>{p.role}</span>
                  <span className={styles.more}>
                    <Plus aria-hidden /> Ver perfil
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {t.careersEnabled && (
      <section className="section section--soft" id="candidatura">
        <div className="container">
          <SectionHeader title={t.careersTitle} lead={t.careersLead} />
          <div className={styles.careers}>
            <Reveal className="panel">
              <CareerForm />
            </Reveal>
            <Reveal className={styles.profile} delay={200}>
              <h3>{t.requirementsTitle}</h3>
              <ul className="dash-list">
                {t.requirements.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <div className={styles.quick}>
                <p>Dúvidas rápidas?</p>
                <div className="btn-row">
                  <a className="btn btn--sm" href={links.mail}>
                    <Mail aria-hidden /> Email
                  </a>
                  <a
                    className="btn btn--sm"
                    href={links.whatsapp('Olá! Tenho uma questão sobre candidaturas ao Vila Plus.')}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <WhatsAppIcon /> WhatsApp
                  </a>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? open.fullName || open.name : ''} eyebrow={open?.role} size="lg">
        {open && (
          <div className={styles.modal}>
            <Img src={open.photo} alt={open.name} className={styles.modalPhoto} style={{ objectPosition: `50% ${open.focusY}%` }} />
            <div className={styles.modalInfo}>
              <p className={styles.bio}>{open.bio}</p>
              {open.specialties.length > 0 && (
                <div>
                  <h3 className={styles.modalH}>Especialidades</h3>
                  <ul className="dash-list">
                    {open.specialties.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {open.education.length > 0 && (
                <div>
                  <h3 className={styles.modalH}>Formação e certificações</h3>
                  <ul className="dash-list">
                    {open.education.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              <a
                className="btn btn--whatsapp"
                href={links.whatsapp(`Olá! Gostava de marcar uma sessão/aula com ${open.fullName || open.name}.`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon /> Marcar sessão com {open.name.split(' ')[0]} <ArrowUpRight aria-hidden />
              </a>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function CareerForm() {
  const id = useId();
  const { forms } = useContent();
  const { state, onSubmit, sending } = useFormSubmit({
    endpoint: forms.careers,
    kind: 'candidatura',
    successMessage: 'Candidatura enviada! Obrigado pelo interesse — entraremos em contacto em breve.',
    validate: (data) => {
      const file = data.get('cv_file');
      if (file instanceof File && file.size > MAX_CV_BYTES) return 'O ficheiro do CV tem mais de 0,5 MB. Escolhe um ficheiro mais pequeno ou envia um link.';
      if (file instanceof File && file.size === 0) data.delete('cv_file');
      return null;
    },
  });

  return (
    <form className="form" onSubmit={onSubmit} noValidate encType="multipart/form-data">
      <input type="hidden" name="_subject" value="Nova candidatura — Vila Plus" />
      <Honeypot />
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${id}-nome`}>
            Nome<span className="req">*</span>
          </label>
          <input id={`${id}-nome`} name="nome" className="input" required autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-email`}>
            Email<span className="req">*</span>
          </label>
          <input id={`${id}-email`} name="email" type="email" className="input" required autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-tel`}>Telefone</label>
          <input id={`${id}-tel`} name="telefone" type="tel" className="input" autoComplete="tel" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-area`}>
            Área<span className="req">*</span>
          </label>
          <select id={`${id}-area`} name="area" className="input" required defaultValue="">
            <option value="" disabled>
              Escolhe…
            </option>
            <option value="personal-trainer">Personal Trainer</option>
            <option value="aulas-grupo">Aulas de Grupo</option>
            <option value="fisioterapia">Fisioterapia</option>
            <option value="nutricao">Nutrição</option>
            <option value="outra">Outra</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-cv`}>Link para CV / portefólio</label>
          <input id={`${id}-cv`} name="cv_link" type="url" className="input" placeholder="https://…" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-file`}>Ou carrega o CV</label>
          <input id={`${id}-file`} name="cv_file" type="file" className="input" accept=".pdf,.doc,.docx" />
          <span className="hint">PDF, DOC ou DOCX · máx. 0,5 MB</span>
        </div>
        <div className="field span-2">
          <label htmlFor={`${id}-msg`}>
            Mensagem<span className="req">*</span>
          </label>
          <textarea id={`${id}-msg`} name="mensagem" className="input" required placeholder="Experiência, certificações, disponibilidade…" />
        </div>
      </div>
      <div className="btn-row">
        <button type="submit" className="btn btn--dark" disabled={sending}>
          <Send aria-hidden /> {sending ? 'A enviar…' : 'Enviar candidatura'}
        </button>
      </div>
      <FormStatus state={state} />
    </form>
  );
}
