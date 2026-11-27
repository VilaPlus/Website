import { ArrowLeft, Download, Package, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { WhatsAppIcon } from '../../components/ui/BrandIcons';
import { normalizeText } from '../../lib/format';
import { api, type Order } from '../api';
import { go, useAdmin } from '../ctx';
import { Empty, Page } from '../ui';
import { downloadCsv, euro, waLink, when } from '../util';

const STATUS: Record<string, string> = { nova: 'Nova', confirmada: 'Confirmada', pronta: 'Pronta a levantar', entregue: 'Entregue', cancelada: 'Cancelada' };
const TONE: Record<string, string> = { nova: 'tag--blue', confirmada: 'tag--gold', pronta: 'tag--green', entregue: '', cancelada: '' };
const variant = (i: Order['items'][number]) => [i.size, i.color].filter(Boolean).join(', ');

export function Orders({ selected }: { selected?: string }) {
  const { fail, toast, confirm, refreshBadges } = useAdmin();
  const [list, setList] = useState<Order[] | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('abertas');

  const load = useCallback(() => {
    api<{ orders: Order[] }>('GET', '/admin/orders').then((r) => setList(r.orders)).catch(fail);
  }, [fail]);
  useEffect(load, [load]);

  const patch = async (id: string, body: Partial<Order>) => {
    setList((l) => l?.map((o) => (o.id === id ? { ...o, ...body } : o)) ?? null);
    try {
      await api('PATCH', `/admin/orders/${id}`, body);
      refreshBadges();
    } catch (err) {
      fail(err);
      load();
    }
  };

  const term = normalizeText(q.trim());
  const shown = useMemo(
    () =>
      (list ?? []).filter(
        (o) => (status === 'todas' || (status === 'abertas' ? !['entregue', 'cancelada'].includes(o.status) : o.status === status)) && (!term || normalizeText(`${o.code} ${o.customer} ${o.phone} ${o.notes} ${o.items.map((i) => i.name).join(' ')}`).includes(term)),
      ),
    [list, status, term],
  );
  const current = list?.find((o) => o.id === selected);

  const remove = async (o: Order) => {
    if (!(await confirm({ title: `Apagar a encomenda ${o.code}?`, text: 'Não dá para voltar atrás.', ok: 'Apagar', danger: true }))) return;
    try {
      await api('DELETE', `/admin/orders/${o.id}`, {});
      setList((l) => l?.filter((x) => x.id !== o.id) ?? null);
      refreshBadges();
      toast('Encomenda apagada.');
      go('encomendas');
    } catch (err) {
      fail(err);
    }
  };

  return (
    <Page
      wide
      title="Encomendas"
      help="Ficam aqui quando alguém carrega em “Finalizar por WhatsApp” na loja. A conversa continua no WhatsApp."
      actions={
        <button
          type="button"
          className="b b--ghost"
          disabled={!shown.length}
          onClick={() => downloadCsv('encomendas-vilaplus.csv', ['Data', 'Código', 'Estado', 'Cliente', 'Telefone', 'Produtos', 'Total', 'Notas'], shown.map((o) => [o.created_at.slice(0, 16).replace('T', ' '), o.code, STATUS[o.status] ?? o.status, o.customer, o.phone, o.items.map((i) => `${i.qty}x ${i.name}${variant(i) ? ` (${variant(i)})` : ''}`).join(' + '), o.total.toFixed(2).replace('.', ','), o.notes]))}
        >
          <Download aria-hidden /> Excel
        </button>
      }
    >
      <div className="bar">
        <label className="search">
          <Search aria-hidden />
          <input className="in" type="search" placeholder="Procurar" aria-label="Procurar encomendas" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="in in--short" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
          <option value="abertas">Em aberto</option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
          <option value="todas">Todas</option>
        </select>
        <span className="bar-sum">
          {shown.length} · {euro(shown.filter((o) => o.status !== 'cancelada').reduce((n, o) => n + o.total, 0))}
        </span>
      </div>
      <div className="inbox" data-open={current ? true : undefined}>
        <ul className="inbox-list">
          {shown.map((o) => (
            <li key={o.id}>
              <a href={`#/encomendas/${o.id}`} aria-current={o.id === selected ? 'true' : undefined} data-new={o.status === 'nova' || undefined}>
                <span>
                  <strong>{o.customer || o.code}</strong>
                  <small>{when(o.created_at)}</small>
                </span>
                <span className="inbox-sub">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</span>
                <span className="inbox-tags">
                  <i className={`tag ${TONE[o.status] ?? ''}`}>{STATUS[o.status] ?? o.status}</i>
                  <b>{euro(o.total)}</b>
                </span>
              </a>
            </li>
          ))}
          {list && !shown.length && <Empty icon={<Package aria-hidden />} title={list.length ? 'Nada com estes filtros' : 'Ainda não há encomendas'} />}
        </ul>
        {current ? (
          <article className="inbox-view" key={current.id}>
            <header>
              <a className="icon-btn inbox-back" href="#/encomendas" aria-label="Voltar">
                <ArrowLeft aria-hidden />
              </a>
              <div>
                <h2>{current.code}</h2>
                <p>{new Date(current.created_at).toLocaleString('pt-PT')}</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => void remove(current)} aria-label="Apagar encomenda">
                <Trash2 aria-hidden />
              </button>
            </header>
            <table className="order">
              <tbody>
                {current.items.map((i, n) => (
                  <tr key={n}>
                    <td>{i.qty}×</td>
                    <td>
                      {i.name}
                      {variant(i) && <small>{variant(i)}</small>}
                    </td>
                    <td>{euro(i.price * i.qty)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td />
                  <td>Total</td>
                  <td>{euro(current.total)}</td>
                </tr>
              </tfoot>
            </table>
            <div className="inbox-work">
              <label>
                Estado
                <select className="in" value={current.status} onChange={(e) => void patch(current.id, { status: e.target.value })}>
                  {Object.entries(STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Cliente
                <input className="in" defaultValue={current.customer} placeholder="Nome" onBlur={(e) => e.target.value !== current.customer && void patch(current.id, { customer: e.target.value })} />
              </label>
              <label>
                Telefone
                <input className="in" defaultValue={current.phone} inputMode="tel" onBlur={(e) => e.target.value !== current.phone && void patch(current.id, { phone: e.target.value })} />
              </label>
              <label>
                Notas
                <textarea className="in" rows={3} defaultValue={current.notes} onBlur={(e) => e.target.value !== current.notes && void patch(current.id, { notes: e.target.value })} />
              </label>
              {current.phone && waLink(current.phone) && (
                <a className="b" href={waLink(current.phone, `Olá! Sobre a encomenda ${current.code} do Vila Plus:`)!} target="_blank" rel="noopener noreferrer">
                  <WhatsAppIcon /> WhatsApp
                </a>
              )}
              {current.updated_by && <small>Última alteração: {current.updated_by}</small>}
            </div>
          </article>
        ) : (
          <div className="inbox-view inbox-view--empty">
            <Empty icon={<Package aria-hidden />} title="Escolhe uma encomenda" />
          </div>
        )}
      </div>
    </Page>
  );
}
