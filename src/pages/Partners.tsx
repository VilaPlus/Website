import { ArrowUpRight, Send } from 'lucide-react';
import { useId } from 'react';
import { FormStatus, Honeypot } from '../components/forms/FormStatus';
import { useFormSubmit } from '../components/forms/useFormSubmit';
import { PageHero } from '../components/ui/PageHero';
import { Reveal } from '../components/ui/Reveal';
import { SectionHeader } from '../components/ui/SectionHeader';
import { useContent } from '../content/store';
import { assetUrl, encodePath } from '../lib/media';
import styles from './partners/Partners.module.css';

export default function Partners() {
  const { pages, partners: t } = useContent();
  return (
    <>
      <PageHero {...pages.parcerias} />

      <section className="section">
        <div className="container">
          <SectionHeader title={t.listTitle} lead={t.listLead} />
          <div className={styles.partners}>
            {t.items.map((p, i) => (
              <Reveal key={p.name} className={styles.partner} delay={(i % 3) * 150}>
                <div className={styles.logoWrap}>
                  <img src={encodePath(assetUrl(p.logo))} alt={p.name} loading="lazy" decoding="async" />
                </div>
                <div className={styles.partnerBody}>
                  <p className="label">{p.area}</p>
                  <h3>{p.name}</h3>
                  <div className={styles.links}>
                    {p.links.map((l) => {
                      const external = /^https?:/.test(l.href);
                      return (
                        <a key={l.href} className="link-arrow" href={l.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                          {l.label} <ArrowUpRight aria-hidden />
                        </a>
                      );
                    })}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {t.promoEnabled && (
      <section className="section section--soft" id="prozis">
        <div className={`container ${styles.prozis}`}>
          <Reveal className={styles.prozisText}>
            {t.promoLogo && (
              <span className={styles.prozisLogo}>
                <img src={encodePath(assetUrl(t.promoLogo))} alt="" width={64} height={64} />
              </span>
            )}
            <h2>{t.promoTitle}</h2>
            <p>{t.promoText}</p>
            {t.promoLink && (
              <a className="link-arrow" href={t.promoLink} target="_blank" rel="noopener noreferrer">
                {t.promoLinkLabel || 'Ver site'} <ArrowUpRight aria-hidden />
              </a>
            )}
          </Reveal>
          <Reveal className="panel" delay={200}>
            <ProzisForm />
          </Reveal>
        </div>
      </section>
      )}

      <section className="section">
        <div className="container">
          <SectionHeader title={t.stepsTitle} lead={t.stepsLead} />
          <ol className={styles.steps}>
            {t.steps.map((s, i) => (
              <Reveal as="li" key={s.title} className={styles.step} delay={i * 200}>
                <span className={styles.stepNum}>{String(i + 1).padStart(2, '0')}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--soft" id="proposta">
        <div className="container container--narrow">
          <SectionHeader title={t.formTitle} lead={t.formLead} />
          <Reveal className="panel">
            <PartnerForm />
          </Reveal>
        </div>
      </section>
    </>
  );
}

function ProzisForm() {
  const id = useId();
  const { forms } = useContent();
  const { state, onSubmit, sending } = useFormSubmit({
    endpoint: forms.general,
    kind: 'prozis',
    successMessage: 'Pedido enviado! Vamos responder-te com todas as informações do desconto.',
  });
  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <input type="hidden" name="_subject" value="Pedido de desconto Prozis — Vila Plus" />
      <Honeypot />
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${id}-n`}>
            Nome<span className="req">*</span>
          </label>
          <input id={`${id}-n`} name="nome" className="input" required autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-e`}>
            Email<span className="req">*</span>
          </label>
          <input id={`${id}-e`} name="email" type="email" className="input" required autoComplete="email" />
        </div>
        <div className="field span-2">
          <label htmlFor={`${id}-p`}>
            Produto (link ou nome)<span className="req">*</span>
          </label>
          <input id={`${id}-p`} name="produto" className="input" required placeholder="ex.: Whey Isolate 2 kg" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-q`}>Quantidade</label>
          <input id={`${id}-q`} name="quantidade" type="number" min={1} className="input" inputMode="numeric" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-s`}>Sabor / tamanho</label>
          <input id={`${id}-s`} name="sabor_tamanho" className="input" />
        </div>
        <div className="field span-2">
          <label htmlFor={`${id}-o`}>Observações</label>
          <textarea id={`${id}-o`} name="observacoes" className="input" rows={3} placeholder="Prazos, orçamento, alternativas…" />
        </div>
        <label className="checkbox span-2">
          <input type="checkbox" name="consentimento" value="sim" required />
          <span>Aceito ser contactado sobre este pedido.</span>
        </label>
      </div>
      <button type="submit" className="btn btn--dark" disabled={sending}>
        <Send aria-hidden /> {sending ? 'A enviar…' : 'Pedir desconto'}
      </button>
      <FormStatus state={state} />
    </form>
  );
}

function PartnerForm() {
  const id = useId();
  const { forms } = useContent();
  const { state, onSubmit, sending } = useFormSubmit({
    endpoint: forms.general,
    kind: 'parceria',
    successMessage: 'Obrigado! Recebemos a tua proposta e respondemos em 24h.',
  });
  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <input type="hidden" name="_subject" value="Nova proposta de parceria — Vila Plus" />
      <Honeypot />
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`${id}-n`}>
            Nome<span className="req">*</span>
          </label>
          <input id={`${id}-n`} name="nome" className="input" required autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-e`}>
            Email<span className="req">*</span>
          </label>
          <input id={`${id}-e`} name="email" type="email" className="input" required autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-c`}>Empresa</label>
          <input id={`${id}-c`} name="empresa" className="input" autoComplete="organization" />
        </div>
        <div className="field">
          <label htmlFor={`${id}-t`}>Telefone</label>
          <input id={`${id}-t`} name="telefone" type="tel" className="input" autoComplete="tel" />
        </div>
        <div className="field span-2">
          <label htmlFor={`${id}-m`}>
            Mensagem<span className="req">*</span>
          </label>
          <textarea id={`${id}-m`} name="mensagem" className="input" required placeholder="Fala-nos da tua marca e dos teus objetivos" />
        </div>
        <label className="checkbox span-2">
          <input type="checkbox" name="consentimento" value="sim" required />
          <span>Aceito ser contactado para efeitos desta parceria.</span>
        </label>
      </div>
      <button type="submit" className="btn btn--dark" disabled={sending}>
        <Send aria-hidden /> {sending ? 'A enviar…' : 'Enviar proposta'}
      </button>
      <FormStatus state={state} />
    </form>
  );
}
