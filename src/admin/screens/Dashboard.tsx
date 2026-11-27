import { ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { canEdit, DOC } from '../../../shared/schema.js';
import { addDays } from '../../lib/time';
import { api, type Overview } from '../api';
import { useAdmin } from '../ctx';
import { Page } from '../ui';
import { day, euro, when } from '../util';

const QUICK = ['classes', 'news', 'products', 'popup', 'alert', 'hours', 'albums', 'home'];
const PAGE_NAMES: Record<string, string> = { '/': 'Início', '/servicos': 'Serviços', '/projetos': 'Projetos', '/galeria': 'Galeria', '/treinadores': 'Equipa', '/parcerias': 'Parcerias', '/loja': 'Loja', '/noticias': 'Notícias', '/contactos': 'Contactos' };

export function Dashboard() {
  const { me, docs, pending, can, fail } = useAdmin();
  const [o, setO] = useState<Overview | null>(null);
  useEffect(() => {
    api<Overview>('GET', '/admin/overview').then(setO).catch(fail);
  }, [fail]);

  return (
    <Page wide title={`Olá, ${me.name.split(' ')[0]}`}>
      <div className="tiles">
        {can('inbox') && (
          <a className="tile" href="#/mensagens">
            <strong>{o?.newMessages ?? '–'}</strong>
            <span>{o?.newMessages === 1 ? 'mensagem nova' : 'mensagens novas'}</span>
          </a>
        )}
        {can('orders') && (
          <a className="tile" href="#/encomendas">
            <strong>{o?.newOrders ?? '–'}</strong>
            <span>{o?.newOrders === 1 ? 'encomenda nova' : 'encomendas novas'}</span>
            {!!o?.newOrdersTotal && <small>{euro(o.newOrdersTotal)}</small>}
          </a>
        )}
        <div className="tile">
          <strong>{pending.length}</strong>
          <span>por publicar</span>
          {pending.length > 0 && <small>{pending.map((k) => DOC[k].label).join(', ')}</small>}
        </div>
      </div>

      <section className="card">
        <h2>Visitas nos últimos 30 dias</h2>
        {o && <Visits overview={o} />}
      </section>

      <div className="cols">
        <section className="card">
          <h2>Atalhos</h2>
          <ul className="quick">
            {QUICK.filter((k) => canEdit(me.role, k)).map((k) => (
              <li key={k}>
                <a href={`#/c/${k}`}>
                  <span>
                    <strong>{DOC[k].label}</strong>
                    <small>{docs[k]?.publishedAt ? `publicado ${when(docs[k].publishedAt)}` : ''}</small>
                  </span>
                  <ArrowRight aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </section>
        {!!o?.activity.length && (
          <section className="card">
            <h2>Últimas alterações</h2>
            <ul className="activity">
              {o.activity.map((a, i) => (
                <li key={i}>
                  <span>
                    <strong>{a.user ?? 'Sistema'}</strong> {a.action}
                    {a.detail && !a.detail.startsWith('{') ? `: ${a.detail}` : ''}
                  </span>
                  <small>{when(a.at)}</small>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Page>
  );
}

const nice = (max: number) => {
  if (max <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((k) => k * p).find((v) => v >= max) ?? max;
};

/** Visitas por dia: uma coluna por dia, com o valor ao passar o rato e em tabela. */
function Visits({ overview: o }: { overview: Overview }) {
  const [at, setAt] = useState<number | null>(null);
  const days = useMemo(() => {
    const by = new Map(o.hits.map((h) => [h.day, h.n]));
    return Array.from({ length: 30 }, (_, i) => {
      const d = addDays(o.since, i);
      return { d, n: by.get(d) ?? 0 };
    });
  }, [o.hits, o.since]);
  const total = days.reduce((s, x) => s + x.n, 0);
  const max = nice(Math.max(...days.map((x) => x.n)));
  if (!total) return <p className="muted">Ainda não há visitas registadas. Começam a contar quando o site estiver publicado com o backoffice ligado.</p>;
  const peak = days.reduce((a, b, i) => (b.n > days[a].n ? i : a), 0);
  const shown = at ?? peak;
  const pageMax = Math.max(1, ...o.pages.map((p) => p.n));

  return (
    <div className="visits">
      <div>
        <p className="visits-total">
          <strong>{total}</strong> {total === 1 ? 'visita' : 'visitas'}
        </p>
        <div className="chart" onMouseLeave={() => setAt(null)} role="img" aria-label={`Visitas por dia: ${total} no total, máximo de ${days[peak].n} em ${day(days[peak].d)}.`}>
          <div className="chart-y" aria-hidden>
            {[max, max / 2, 0].map((v) => (
              <span key={v}>{v}</span>
            ))}
          </div>
          <div className="chart-plot" aria-hidden>
            {days.map((x, i) => (
              <div key={x.d} className="chart-slot" data-on={i === shown || undefined} onMouseEnter={() => setAt(i)}>
                <i style={{ height: `${(x.n / max) * 100}%` }} />
              </div>
            ))}
            <span className="chart-tip" style={{ left: `${((shown + 0.5) / 30) * 100}%`, bottom: `${(days[shown].n / max) * 100}%` }} data-edge={shown < 4 ? 'left' : shown > 25 ? 'right' : undefined}>
              <b>{days[shown].n}</b> {day(days[shown].d)}
            </span>
          </div>
          <div className="chart-x" aria-hidden>
            <span>{day(days[0].d)}</span>
            <span>hoje</span>
          </div>
        </div>
        <details className="chart-table">
          <summary>Ver em tabela</summary>
          <table>
            <thead>
              <tr>
                <th>Dia</th>
                <th>Visitas</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((x) => (
                <tr key={x.d}>
                  <td>{day(x.d)}</td>
                  <td>{x.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
      <div>
        <h3>Páginas mais vistas</h3>
        <ul className="pagebars">
          {o.pages.map((p) => (
            <li key={p.path}>
              <span>{PAGE_NAMES[p.path] ?? p.path}</span>
              <b>{p.n}</b>
              <i style={{ width: `${(p.n / pageMax) * 100}%` }} aria-hidden />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
