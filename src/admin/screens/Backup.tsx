import { Download, RefreshCw, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, type DocState, type Overview } from '../api';
import { useAdmin } from '../ctx';
import { Page } from '../ui';
import { bytes } from '../util';

export function Backup() {
  const { can, confirm, toast, fail, applyDocs, unsaved, revert } = useAdmin();
  const [o, setO] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    api<Overview>('GET', '/admin/overview').then(setO).catch(fail);
  }, [fail]);

  const importSheet = async () => {
    if (!(await confirm({ title: 'Importar da Google Sheet?', text: 'As aulas, os produtos e as notícias que estão no backoffice são substituídos pelos da folha e publicados logo. A versão atual fica no histórico.', ok: 'Importar' }))) return;
    setBusy(true);
    try {
      const r = await api<{ imported: { classes: number; products: number; news: number }; docs: DocState[] }>('POST', '/admin/import-sheet', {});
      ['classes', 'products', 'news', 'settings'].forEach(revert);
      applyDocs(r.docs);
      toast(`Importado: ${r.imported.classes} aulas, ${r.imported.products} produtos, ${r.imported.news} notícias.`);
    } catch (err) {
      fail(err);
    }
    setBusy(false);
  };

  const restore = async (file: File) => {
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      return toast('Este ficheiro não é uma cópia de segurança.', 'error');
    }
    if (!(await confirm({ title: 'Carregar esta cópia?', text: 'Entra como rascunho: podes rever tudo antes de publicar.', ok: 'Carregar' }))) return;
    setBusy(true);
    try {
      const r = await api<{ changed: string[]; docs: DocState[] }>('POST', '/admin/backup', data);
      unsaved.forEach(revert);
      applyDocs(r.docs);
      toast('Cópia carregada como rascunho.');
    } catch (err) {
      fail(err);
    }
    setBusy(false);
  };

  return (
    <Page title="Cópias e sistema">
      {can('backup') && (
        <section className="card">
          <h2>Cópia de segurança</h2>
          <p>Um ficheiro com todo o conteúdo do site. Não leva contas, mensagens nem fotos.</p>
          <div className="btns">
            <a className="b b--primary" href="/api/admin/backup" download>
              <Download aria-hidden /> Descarregar
            </a>
            <button type="button" className="b" onClick={() => input.current?.click()} disabled={busy}>
              <Upload aria-hidden /> Carregar cópia
            </button>
            <input
              ref={input}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void restore(f);
              }}
            />
          </div>
        </section>
      )}
      {can('sheet') && (
        <section className="card">
          <h2>Google Sheet antiga</h2>
          <p>Traz as aulas, os produtos e as notícias que ainda estejam na folha.</p>
          <div className="btns">
            <button type="button" className="b" onClick={() => void importSheet()} disabled={busy}>
              <RefreshCw aria-hidden /> Importar agora
            </button>
          </div>
        </section>
      )}
      <section className="card">
        <h2>Sistema</h2>
        <dl className="facts">
          <div>
            <dt>Base de dados</dt>
            <dd>{o?.system.database ?? '–'}</dd>
          </div>
          <div>
            <dt>Fotos e vídeos</dt>
            <dd>{o ? `${o.system.storage}, ${o.media.count} ficheiros, ${bytes(o.media.size)}` : '–'}</dd>
          </div>
          <div>
            <dt>Atualizar o Google ao publicar</dt>
            <dd>{o ? (o.system.deployHook ? 'ligado' : 'desligado (opcional)') : '–'}</dd>
          </div>
        </dl>
      </section>
    </Page>
  );
}
