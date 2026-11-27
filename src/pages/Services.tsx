import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router';
import { WhatsAppIcon } from '../components/ui/BrandIcons';
import { Img } from '../components/ui/Img';
import { PageHero } from '../components/ui/PageHero';
import { Reveal } from '../components/ui/Reveal';
import { SectionHeader } from '../components/ui/SectionHeader';
import { useLinks } from '../content/site';
import { useContent } from '../content/store';
import type { Service } from '../content/types';
import { Timetable } from '../features/schedule/Timetable';
import { useHydrated } from '../hooks/useHydrated';
import { useListTransition, vtName } from '../hooks/useListTransition';
import { slugify } from '../lib/format';
import styles from './services/Services.module.css';
import { Quiz } from './services/Quiz';
import { ServiceModal } from './services/ServiceModal';

export default function Services() {
  const hydrated = useHydrated();
  const [params, setParams] = useSearchParams();
  const [openService, setOpenService] = useState<Service | null>(null);

  const { pages, services, servicesPage: t, quiz } = useContent();
  const links = useLinks();
  const categories = [{ id: 'todos', label: 'Todos' }, ...t.categories];

  // Antes da hidratação mostra sempre "Todos" (igual ao HTML pré-renderizado). Aceita os links antigos (?f=nutrição).
  const wanted = hydrated ? slugify(params.get('f') ?? '') : '';
  const category = t.categories.some((c) => c.id === wanted) ? wanted : 'todos';

  const animate = useListTransition(category);
  const setCategory = (c: string) => {
    if (c === category) return;
    animate(() => setParams(c === 'todos' ? {} : { f: c }, { replace: true, preventScrollReset: true }));
  };

  const pickFromQuiz = (c: string) => {
    setCategory(c);
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
  };

  const all = services.items;
  const groupCount = all.filter((s) => s.category === 'aulas').length;
  const visible = useMemo(
    () => (category === 'todos' ? all.filter((s) => s.category !== 'aulas') : all.filter((s) => s.category === category)),
    [all, category],
  );

  return (
    <>
      <PageHero {...pages.servicos}>
        <div className="btn-row">
          <a className="btn btn--gold" href={links.trial} target="_blank" rel="noopener noreferrer">
            Marcar aula experimental <ArrowUpRight aria-hidden />
          </a>
          <a className="btn" href="#catalogo">
            Explorar serviços
          </a>
        </div>
      </PageHero>

      {/* ===== QUIZ ===== */}
      {quiz.enabled && (
      <section className="section section--soft" id="quiz">
        <div className={`container ${styles.quizLayout}`}>
          <Reveal className={styles.quizIntro}>
            <h2>{quiz.title}</h2>
            {quiz.lead && <p className="muted">{quiz.lead}</p>}
          </Reveal>
          <Reveal delay={200}>
            <Quiz onPick={pickFromQuiz} />
          </Reveal>
        </div>
      </section>
      )}

      {/* ===== CATÁLOGO ===== */}
      <section className="section" id="catalogo">
        <div className="container">
          <SectionHeader title={t.catalogTitle} lead={t.catalogLead} />
          <div className="tabs tabs--scroll" role="group" aria-label="Filtrar serviços por categoria">
            {categories.map((c) => (
              <button key={c.id} type="button" className="tab" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
                {c.label}
              </button>
            ))}
          </div>

          <div className={styles.catalog} aria-live="polite">
            {category === 'todos' && groupCount > 0 && (
              <article className={`${styles.card} ${styles.cardWide}`} data-vt-item style={{ '--vt-name': 'svc-grupo' } as CSSProperties}>
                <button type="button" className={`zoom ${styles.cardMedia}`} onClick={() => setCategory('aulas')} aria-label="Ver todas as aulas de grupo">
                  {t.groupImage && <Img src={t.groupImage} alt="" />}
                  <span className={styles.cardCount}>
                    <span className="num">{groupCount}</span> modalidades
                  </span>
                </button>
                <div className={styles.cardBody}>
                  <span className="label">Aulas de grupo</span>
                  <h3>{t.groupTitle}</h3>
                  <p>{t.groupText}</p>
                  <button type="button" className="link-arrow" onClick={() => setCategory('aulas')}>
                    Ver todas as aulas <ArrowRight aria-hidden />
                  </button>
                </div>
              </article>
            )}

            {visible.map((s) => (
              <article key={s.id} className={styles.card} data-vt-item style={{ '--vt-name': vtName('svc', s.id) } as CSSProperties}>
                <button type="button" className={`zoom ${styles.cardMedia}`} onClick={() => setOpenService(s)} aria-label={`Ver detalhes: ${s.title}`}>
                  <Img src={s.image} alt="" />
                </button>
                <div className={styles.cardBody}>
                  <span className="label">{t.categories.find((c) => c.id === s.category)?.label}</span>
                  <h3>{s.title}</h3>
                  <p className={styles.clamp}>{s.summary}</p>
                  <div className={styles.cardActions}>
                    <button type="button" className="link-arrow" onClick={() => setOpenService(s)}>
                      Detalhes <ArrowRight aria-hidden />
                    </button>
                    <a
                      className={styles.ask}
                      href={links.whatsapp(`Olá! Gostava de saber mais sobre: ${s.title}.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Perguntar no WhatsApp sobre ${s.title}`}
                    >
                      <WhatsAppIcon />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ===== PLANOS ===== */}
      <section className="section section--soft" id="planos">
        <div className="container">
          <div className={styles.plansHead}>
            <Reveal>
              <h2 className={styles.plansTitle}>
                {t.plansTitle1}
                <br />
                <span className="quiet">{t.plansTitle2}</span>
              </h2>
            </Reveal>
            <Reveal delay={200} className={styles.plansIntro}>
              {t.plansText1 && <p>{t.plansText1}</p>}
              {t.plansText2 && <p>{t.plansText2}</p>}
            </Reveal>
          </div>

          <div className={styles.plans}>
            <Reveal className={styles.options}>
              {t.plans.map((o, i) => (
                <div key={o.title} className={styles.option}>
                  <span className={styles.optionNum}>{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <h3>{o.title}</h3>
                    <p>{o.text}</p>
                    {o.price && <p className={styles.optionPrice}>{o.price}</p>}
                  </div>
                </div>
              ))}
            </Reveal>
            <Reveal className={styles.discounts} delay={200}>
              <p className={styles.discountsTitle}>{t.discountsTitle}</p>
              {t.discounts.map((d) => (
                <div key={d.label} className={styles.discount}>
                  <span className={`num ${styles.discountValue}`}>{d.value}</span>
                  <span>{d.label}</span>
                </div>
              ))}
            </Reveal>
          </div>

          <Reveal className={styles.plansCta}>
            <p>{t.plansCta}</p>
            <div className="btn-row">
              <a className="btn btn--dark" href={links.trial} target="_blank" rel="noopener noreferrer">
                Treino experimental <ArrowUpRight aria-hidden />
              </a>
              <a className="btn" href={links.whatsapp('Olá! Gostava de saber mais sobre os planos do Vila Plus.')} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon /> Falar connosco
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ===== PORQUÊ NÓS ===== */}
      <section className="section">
        <div className="container">
          <SectionHeader title={t.whyTitle} />
          <div className={styles.why}>
            {t.why.map((w, i) => (
              <Reveal key={w.title} className={styles.whyItem} delay={i * 200}>
                <span className={styles.whyNum}>{String(i + 1).padStart(2, '0')}</span>
                <h3>{w.title}</h3>
                <p>{w.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===== HORÁRIO DAS AULAS ===== */}
      <section className="section section--soft" id="horarios-aulas">
        <div className="container">
          <SectionHeader title={t.timetableTitle} lead={t.timetableLead} />
          <Timetable />
          <div className={styles.timetableFooter}>
            <p className="muted">
              {t.timetableNote}
            </p>
            <a className="btn btn--dark" href={links.trial} target="_blank" rel="noopener noreferrer">
              Reservar aula <ArrowUpRight aria-hidden />
            </a>
          </div>
        </div>
      </section>

      <ServiceModal service={openService} onClose={() => setOpenService(null)} />
    </>
  );
}
