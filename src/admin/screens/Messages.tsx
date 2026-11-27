import { ArrowLeft, Download, Inbox, Mail, Paperclip, Phone, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { WhatsAppIcon } from '../../components/ui/BrandIcons';
import { normalizeText } from '../../lib/format';
import { api, type Message } from '../api';
import { go, useAdmin } from '../ctx';
import { Empty, Page } from '../ui';
import { downloadCsv, waLink, when } from '../util';

const KINDS: Record<string, string> = { contacto: 'Contacto', candidatura: 'Candidatura', projeto: 'Projeto', parceria: 'Parceria', prozis: 'Prozis', encomenda: 'Encomenda', outro: 'Outro' };
const STATUS: Record<string, string> = { nova: 'Nova', lida: 'Lida', respondida: 'Respondida', arquivada: 'Arquivada' };
const LABELS: Record<string, string> = {
  name: 'Nome', nome: 'Nome', email: 'Email', phone: 'Telefone', telefone: 'Telefone', subject: 'Assunto', message: 'Mensagem', mensagem: 'Mensagem', empresa: 'Empresa', website: 'Website', produto: 'Produto', quantidade: 'Quantidade',
  sabor_tamanho: 'Sabor / tamanho', observacoes: 'Observações', area: 'Área', cv_link: 'Link do CV', tipo: 'Tipo', projeto: 'Projeto', consentimento: 'Aceita ser contactado',
};

export function Messages({ selected }: { selected?: string }) {
  const { fail, toast, confirm, refreshBadges } = useAdmin();
  const [list, setList] = useState<Message[] | null>(null);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('abertas');

  const load = useCallback(() => {
    api<{ messages: Message[] }>('GET', '/admin/messages').then((r) => setList(r.messages)).catch(fail);
  }, [fail]);
  useEffect(load, [load]);

  const patch = useCallback(
    async (id: string, body: Partial<Message>) => {
      setList((l) => l?.map((m) => (m.id === id ? { ...m, ...body } : m)) ?? null);
      try {
        await api('PATCH', `/admin/messages/${id}`, body);
        refreshBadges();
      } catch (err) {
        fail(err);
        load();
      }
    },
    [fail, load, refreshBadges],
  );

  const current = list?.find((m) => m.id === selected);
  // abrir uma mensagem nova marca-a como lida
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ação da pessoa ao abrir
    if (current?.status === 'nova') void patch(current.id, { status: 'lida' });
  }, [current?.id, current?.status, patch]);

  const term = normalizeText(q.trim());
  const shown = useMemo(
    () =>
      (list ?? []).filter(
        (m) =>
          (!kind || m.kind === kind) &&
          (status === 'todas' || (status === 'abertas' ? m.status === 'nova' || m.status === 'lida' : m.status === status)) &&
          (!term || normalizeText(`${m.name} ${m.email} ${m.phone} ${m.subject} ${Object.values(m.data).join(' ')} ${m.notes}`).includes(term)),
      ),
    [kind, list, status, term],
  );

  const remove = async (m: Message) => {
    if (!(await confirm({ title: 'Apagar esta mensagem?', text: 'Apaga também o CV, se tiver. Não dá para voltar atrás.', ok: 'Apagar', danger: true }))) return;
    try {
      await api('DELETE', `/admin/messages/${m.id}`, {});
      setList((l) => l?.filter((x) => x.id !== m.id) ?? null);
      refreshBadges();
      toast('Mensagem apagada.');
      go('mensagens');
    } catch (err) {
      fail(err);
    }
  };

  return (
    <Page
      wide
      title="Mensagens"
      help="Tudo o que chega pelos formulários do site."
      actions={
        <button
          type="button"
          className="b b--ghost"
          disabled={!shown.length}
          onClick={() => downloadCsv('mensagens-vilaplus.csv', ['Data', 'Tipo', 'Estado', 'Nome', 'Email', 'Telefone', 'Assunto', 'Mensagem', 'Notas'], shown.map((m) => [m.created_at.slice(0, 16).replace('T', ' '), KINDS[m.kind] ?? m.kind, STATUS[m.status] ?? m.status, m.name, m.email, m.phone, m.subject, m.data.message ?? m.data.mensagem ?? m.data.observacoes ?? '', m.notes]))}
        >
          <Download aria-hidden /> Excel
        </button>
      }
    >
      <div className="bar">
        <label className="search">
          <Search aria-hidden />
          <input className="in" type="search" placeholder="Procurar" aria-label="Procurar mensagens" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="in in--short" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Tipo">
          <option value="">Todos os tipos</option>
          {Object.entries(KINDS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select className="in in--short" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
          <option value="abertas">Por tratar</option>
          <option value="respondida">Respondidas</option>
          <option value="arquivada">Arquivadas</option>
          <option value="todas">Todas</option>
        </select>
      </div>
      <div className="inbox" data-open={current ? true : undefined}>
        <ul className="inbox-list">
          {shown.map((m) => (
            <li key={m.id}>
              <a href={`#/mensagens/${m.id}`} aria-current={m.id === selected ? 'true' : undefined} data-new={m.status === 'nova' || undefined}>
                <span>
                  <strong>{m.name || m.email}</strong>
                  <small>{when(m.created_at)}</small>
                </span>
                <span className="inbox-sub">{m.subject || KINDS[m.kind]}</span>
                <span className="inbox-tags">
                  <i className="tag">{KINDS[m.kind] ?? m.kind}</i>
                  {m.status === 'nova' && <i className="tag tag--blue">Nova</i>}
                  {m.status === 'respondida' && <i className="tag tag--green">Respondida</i>}
                  {m.file_id && <Paperclip aria-label="Tem anexo" />}
                </span>
              </a>
            </li>
          ))}
          {list && !shown.length && <Empty icon={<Inbox aria-hidden />} title={list.length ? 'Nada com estes filtros' : 'Ainda não há mensagens'} />}
        </ul>
        {current ? (
          <article className="inbox-view">
            <header>
              <a className="icon-btn inbox-back" href="#/mensagens" aria-label="Voltar">
                <ArrowLeft aria-hidden />
              </a>
              <div>
                <h2>{current.name || current.email}</h2>
                <p>
                  {KINDS[current.kind]} · {new Date(current.created_at).toLocaleString('pt-PT')}
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={() => void remove(current)} aria-label="Apagar mensagem">
                <Trash2 aria-hidden />
              </button>
            </header>
            <div className="btns">
              {current.email && (
                <a className="b b--primary" href={`mailto:${current.email}?subject=${encodeURIComponent(`Re: ${current.subject || 'Vila Plus'}`)}`} onClick={() => void patch(current.id, { status: 'respondida' })}>
                  <Mail aria-hidden /> Responder
                </a>
              )}
              {current.phone && waLink(current.phone) && (
                <a className="b" href={waLink(current.phone, `Olá ${current.name.split(' ')[0]}! Daqui o Vila Plus.`)!} target="_blank" rel="noopener noreferrer" onClick={() => void patch(current.id, { status: 'respondida' })}>
                  <WhatsAppIcon /> WhatsApp
                </a>
              )}
              {current.phone && (
                <a className="b" href={`tel:${current.phone.replace(/[^\d+]/g, '')}`}>
                  <Phone aria-hidden /> {current.phone}
                </a>
              )}
              {current.file_id && (
                <a className="b" href={`/api/admin/files/${current.file_id}`}>
                  <Download aria-hidden /> CV
                </a>
              )}
            </div>
            <dl className="facts">
              {Object.entries(current.data).map(([k, v]) => (
                <div key={k}>
                  <dt>{LABELS[k] ?? k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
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
                Notas internas
                <textarea key={current.id} className="in" rows={3} defaultValue={current.notes} placeholder="Só a equipa vê." onBlur={(e) => e.target.value !== current.notes && void patch(current.id, { notes: e.target.value })} />
              </label>
              {current.updated_by && <small>Última alteração: {current.updated_by}</small>}
            </div>
          </article>
        ) : (
          <div className="inbox-view inbox-view--empty">
            <Empty icon={<Inbox aria-hidden />} title="Escolhe uma mensagem" />
          </div>
        )}
      </div>
    </Page>
  );
}
