import { ArrowRight, Images, Send } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { FormStatus, Honeypot } from '../components/forms/FormStatus';
import { useFormSubmit } from '../components/forms/useFormSubmit';
import { Img } from '../components/ui/Img';
import { MediaViewer } from '../components/ui/MediaViewer';
import { Modal } from '../components/ui/Modal';
import { PageHero } from '../components/ui/PageHero';
import { Reveal } from '../components/ui/Reveal';
import { SectionHeader } from '../components/ui/SectionHeader';
import { useContent } from '../content/store';
import type { Project } from '../content/types';
import { useScrollScrub } from '../hooks/useScrollScrub';
import styles from './projects/Projects.module.css';

export default function Projects() {
  const { pages, projects } = useContent();
  const [open, setOpen] = useState<Project | null>(null);
  const [subject, setSubject] = useState('');

  const goToProposal = (p: Project) => {
    setOpen(null);
    setSubject(p.title);
    window.setTimeout(() => document.getElementById('proposta')?.scrollIntoView({ behavior: 'smooth' }), 80);
  };

  return (
    <>
      <PageHero {...pages.projetos} />

      <section className={styles.list} aria-label="Projetos">
        {projects.items.map((p, i) => (
          <ProjectPanel key={p.id} project={p} reverse={i % 2 === 1} onOpen={() => setOpen(p)} onInterest={() => goToProposal(p)} />
        ))}
      </section>

      <section className="section section--soft" id="proposta">
        <div className="container container--narrow">
          <SectionHeader title={projects.formTitle} lead={projects.formLead} />
          <Reveal className="panel">
            <ProposalForm subject={subject} />
          </Reveal>
        </div>
      </section>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ''} eyebrow={open?.chip} size="xl">
        {open && (
          <div className={styles.modalGrid}>
            <MediaViewer items={open.media} title={open.title} />
            <div className={styles.modalInfo}>
              <p className={styles.modalLead}>{open.about}</p>
              <dl className={styles.facts}>
                {open.facts.map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>{f.text}</dd>
                  </div>
                ))}
              </dl>
              {/^https?:/.test(open.cta.to) ? (
                <a className="btn btn--dark" href={open.cta.to} target="_blank" rel="noopener noreferrer">
                  {open.cta.label || 'Quero saber mais'}
                </a>
              ) : open.cta.to.startsWith('/') ? (
                <Link className="btn btn--dark" to={open.cta.to}>
                  {open.cta.label || 'Quero saber mais'}
                </Link>
              ) : (
                <button type="button" className="btn btn--dark" onClick={() => goToProposal(open)}>
                  {open.cta.label || 'Quero saber mais'}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

interface PanelProps {
  project: Project;
  reverse: boolean;
  onOpen: () => void;
  onInterest: () => void;
}

/** Um projeto por ecrã: os painéis empilham-se com o scroll e a foto abre em quatro discos. */
function ProjectPanel({ project: p, reverse, onOpen, onInterest }: PanelProps) {
  const ref = useRef<HTMLElement>(null);
  useScrollScrub(ref, { mode: 'view', start: 0.9, end: 0.12 });

  return (
    <article id={p.id} className={`${styles.project} ${reverse ? styles.reverse : ''}`} ref={ref}>
      <button type="button" className={styles.media} onClick={onOpen} aria-label={`Ver fotos e vídeos: ${p.title}`}>
        <Img src={p.cover} alt="" variant="full" />
        <span className={styles.mediaCount}>
          <Images aria-hidden /> {p.media.length}
        </span>
      </button>
      <div className={styles.body}>
        <p className={styles.chip}>{p.chip}</p>
        <h2>{p.title}</h2>
        <p className={styles.summary}>{p.summary}</p>
        <ul className={`dash-list ${styles.features}`}>
          {p.features.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <div className={`btn-row ${styles.actions}`}>
          <button type="button" className="btn btn--dark" onClick={onOpen}>
            Ver detalhes <ArrowRight aria-hidden />
          </button>
          <button type="button" className="link-arrow" onClick={onInterest}>
            Tenho interesse
          </button>
        </div>
      </div>
    </article>
  );
}

function ProposalForm({ subject }: { subject: string }) {
  const id = useId();
  const { forms, projects } = useContent();
  const { state, onSubmit, sending } = useFormSubmit({
    endpoint: forms.general,
    kind: 'projeto',
    successMessage: 'Obrigado! Recebemos a tua proposta e entraremos em contacto brevemente.',
  });

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <input type="hidden" name="_subject" value="Novo contacto: Projetos | Vila Plus" />
      <Honeypot />
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${id}-empresa`}>
            Empresa / entidade<span className="req">*</span>
          </label>
          <input id={`${id}-empresa`} name="empresa" className="input" required autoComplete="organization" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-website`}>Website</label>
          <input id={`${id}-website`} name="website" type="url" className="input" placeholder="https://" autoComplete="url" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-nome`}>
            Nome do contacto<span className="req">*</span>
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
          <input id={`${id}-tel`} name="telefone" type="tel" className="input" autoComplete="tel" placeholder="+351 …" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-assunto`}>
            Assunto<span className="req">*</span>
          </label>
          <select id={`${id}-assunto`} name="assunto" className="input" required defaultValue={subject} key={subject}>
            <option value="" disabled>
              Escolhe uma opção
            </option>
            {projects.items.map((p) => (
              <option key={p.id}>{p.title}</option>
            ))}
            <option>Outro</option>
          </select>
        </div>
        <div className="field span-2">
          <label htmlFor={`${id}-msg`}>
            Mensagem<span className="req">*</span>
          </label>
          <textarea
            id={`${id}-msg`}
            name="mensagem"
            className="input"
            required
            placeholder="Objetivo do projeto, público-alvo, datas e locais pretendidos…"
          />
        </div>
        <label className="checkbox span-2">
          <input type="checkbox" name="rgpd" value="aceito" required />
          <span>Li e aceito o tratamento dos meus dados para o contacto sobre este projeto.</span>
        </label>
      </div>
      <div className="btn-row">
        <button type="submit" className="btn btn--dark" disabled={sending}>
          <Send aria-hidden /> {sending ? 'A enviar…' : 'Enviar pedido'}
        </button>
      </div>
      <FormStatus state={state} />
    </form>
  );
}
