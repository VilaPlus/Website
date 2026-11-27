import { Film, Image, Search, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import manifest from '../../data/media-manifest.json';
import { normalizeText } from '../../lib/format';
import { api, ApiError, type MediaRow } from '../api';
import { useAdmin } from '../ctx';
import { DOC } from '../../../shared/schema.js';
import { Dialog, Empty, Page } from '../ui';
import { bytes, when } from '../util';
import { uploadFile } from './upload';

export interface MediaChoice {
  url: string;
  type: 'image' | 'video';
  poster?: string;
}

interface Entry extends MediaChoice {
  id?: string;
  thumb: string;
  name: string;
  info: string;
}

type Manifest = Record<string, { w?: number; h?: number; thumb?: string; poster?: string }>;

/** Fotos que já vinham com o site. */
const BUILT_IN: Entry[] = Object.entries(manifest as Manifest)
  .filter(([url]) => !url.includes('/brand/'))
  .map(([url, m]) => {
    const video = /\.(mp4|webm)$/i.test(url);
    return { url, type: video ? ('video' as const) : ('image' as const), poster: m.poster, thumb: m.thumb ?? m.poster ?? url, name: url.replace('/assets/', ''), info: m.w ? `${m.w} × ${m.h}` : video ? 'vídeo' : '' };
  });

const toEntry = (m: MediaRow): Entry => ({
  id: m.id,
  url: m.url,
  type: m.type.startsWith('video/') ? 'video' : 'image',
  poster: m.poster ?? undefined,
  thumb: m.thumb ?? m.poster ?? m.url,
  name: m.name,
  info: `${m.width ? `${m.width} × ${m.height} · ` : ''}${bytes(m.size)} · ${when(m.created_at)}`,
});

/* Lista partilhada entre ecrãs (evita pedir tudo outra vez sempre que se abre a janela). */
let cache: { rows: MediaRow[]; blob: boolean } | null = null;

function useLibrary() {
  const { fail } = useAdmin();
  const [state, setState] = useState(cache);
  const reload = useCallback(async () => {
    try {
      const r = await api<{ media: MediaRow[]; blob: boolean }>('GET', '/admin/media');
      cache = { rows: r.media, blob: r.blob };
      setState(cache);
    } catch (err) {
      fail(err);
    }
  }, [fail]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura inicial
    void reload();
  }, [reload]);
  const add = useCallback((rows: MediaRow[]) => {
    cache = { rows: [...rows, ...(cache?.rows ?? [])], blob: cache?.blob ?? false };
    setState(cache);
  }, []);
  return { rows: state?.rows ?? null, blob: state?.blob ?? false, reload, add };
}

/** Envio de vários ficheiros, um a um, com progresso. */
function useUploader(blob: boolean, onDone: (rows: MediaRow[]) => void) {
  const { toast } = useAdmin();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const send = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      setProgress({ done: 0, total: files.length });
      const rows: MediaRow[] = [];
      for (const [i, f] of files.entries()) {
        try {
          rows.push(await uploadFile(f, blob));
        } catch (err) {
          toast(err instanceof Error ? err.message : `Não consegui enviar “${f.name}”.`, 'error');
        }
        setProgress({ done: i + 1, total: files.length });
      }
      setProgress(null);
      if (rows.length) {
        onDone(rows);
        toast(rows.length === 1 ? 'Ficheiro enviado.' : `${rows.length} ficheiros enviados.`);
      }
    },
    [blob, onDone, toast],
  );
  return { progress, send };
}

function Grid({ accept, multiple, selected, onToggle, onDelete, pickNew = true }: { accept: 'image' | 'video' | 'any'; multiple: boolean; selected: string[]; onToggle: (m: MediaChoice) => void; onDelete?: (e: Entry) => void; pickNew?: boolean }) {
  const lib = useLibrary();
  const [tab, setTab] = useState<'own' | 'site'>('own');
  const [q, setQ] = useState('');
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { add } = lib;
  const done = useCallback(
    (rows: MediaRow[]) => {
      add(rows);
      setTab('own');
      if (!pickNew) return;
      // o que se acaba de enviar fica logo escolhido
      rows
        .map(toEntry)
        .filter((e) => accept === 'any' || e.type === accept)
        .slice(0, multiple ? undefined : 1)
        .forEach(onToggle);
    },
    [accept, add, multiple, onToggle, pickNew],
  );
  const { progress, send } = useUploader(lib.blob, done);

  const list = useMemo(() => {
    const all = tab === 'own' ? (lib.rows ?? []).map(toEntry) : BUILT_IN;
    const term = normalizeText(q.trim());
    return all.filter((e) => (accept === 'any' || e.type === accept) && (!term || normalizeText(e.name).includes(term)));
  }, [accept, lib.rows, q, tab]);

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    void send([...e.dataTransfer.files]);
  };

  return (
    <div
      className="lib"
      data-over={over || undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <div className="lib-bar">
        <div className="seg" role="group" aria-label="Origem">
          <button type="button" aria-pressed={tab === 'own'} onClick={() => setTab('own')}>
            Enviadas
          </button>
          <button type="button" aria-pressed={tab === 'site'} onClick={() => setTab('site')}>
            Do site
          </button>
        </div>
        <label className="search">
          <Search aria-hidden />
          <input className="in" type="search" placeholder="Procurar" aria-label="Procurar ficheiros" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button type="button" className="b b--primary" onClick={() => input.current?.click()} disabled={!!progress}>
          <Upload aria-hidden /> {progress ? `${progress.done}/${progress.total}…` : 'Enviar'}
        </button>
        <input
          ref={input}
          type="file"
          hidden
          multiple
          accept={accept === 'image' ? 'image/*' : accept === 'video' ? 'video/mp4,video/webm' : 'image/*,video/mp4,video/webm'}
          onChange={(e) => {
            void send([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
      </div>
      {list.length ? (
        <ul className="lib-grid">
          {list.map((e) => (
            <li key={e.url} data-selected={selected.includes(e.url) || undefined}>
              <button type="button" className="lib-item" onClick={() => onToggle(e)} aria-pressed={selected.includes(e.url)} title={`${e.name}\n${e.info}`}>
                {e.type === 'video' && !e.poster ? <video src={`${encodeURI(e.url)}#t=0.5`} preload="metadata" muted /> : <img src={encodeURI(e.thumb)} alt="" loading="lazy" />}
                {e.type === 'video' && <Film aria-hidden className="lib-film" />}
              </button>
              <span className="lib-name">{e.name.split('/').pop()}</span>
              {onDelete && e.id && (
                <button type="button" className="icon-btn lib-del" onClick={() => onDelete(e)} aria-label={`Apagar ${e.name}`}>
                  <Trash2 aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={<Image aria-hidden />} title={lib.rows === null && tab === 'own' ? 'A carregar…' : q ? 'Nada encontrado' : 'Ainda não enviaste nada'}>
          {!q && tab === 'own' && <p>Arrasta fotos ou vídeos para aqui. São reduzidos automaticamente.</p>}
        </Empty>
      )}
    </div>
  );
}

/** Janela para escolher (ou enviar) fotos e vídeos. */
export function MediaPicker({ accept, multiple = false, onPick, onClose }: { accept: 'image' | 'video' | 'any'; multiple?: boolean; onPick: (m: MediaChoice[]) => void; onClose: () => void }) {
  const [chosen, setChosen] = useState<MediaChoice[]>([]);
  const toggle = useCallback(
    (m: MediaChoice) => setChosen((c) => (c.some((x) => x.url === m.url) ? c.filter((x) => x.url !== m.url) : multiple ? [...c, m] : [m])),
    [multiple],
  );
  return (
    <Dialog
      wide
      title={accept === 'video' ? 'Escolher vídeo' : accept === 'image' ? 'Escolher foto' : 'Escolher fotos e vídeos'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="b" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="b b--primary" disabled={!chosen.length} onClick={() => onPick(chosen)}>
            {multiple && chosen.length > 1 ? `Usar ${chosen.length}` : 'Usar'}
          </button>
        </>
      }
    >
      <Grid accept={accept} multiple={multiple} selected={chosen.map((c) => c.url)} onToggle={toggle} />
    </Dialog>
  );
}

/** Ecrã "Fotos e vídeos". */
export function MediaScreen() {
  const { can, confirm, fail, toast } = useAdmin();
  const [open, setOpen] = useState<MediaChoice | null>(null);
  const [version, setVersion] = useState(0);
  const view = useCallback((m: MediaChoice) => setOpen(m), []);

  const remove = async (e: Entry) => {
    if (!(await confirm({ title: 'Apagar este ficheiro?', text: 'Não dá para voltar atrás.', ok: 'Apagar', danger: true }))) return;
    try {
      await api('DELETE', `/admin/media/${e.id}`, {});
      toast('Ficheiro apagado.');
      setVersion((v) => v + 1);
    } catch (err) {
      const used = err instanceof ApiError && Array.isArray(err.data.used) ? (err.data.used as string[]).map((k) => DOC[k]?.label ?? k).join(', ') : '';
      if (used) toast(`Está a ser usado em: ${used}. Tira-o de lá primeiro.`, 'error');
      else fail(err);
    }
  };

  return (
    <Page wide title="Fotos e vídeos" help="Tudo o que enviares aqui pode ser usado em qualquer parte do site.">
      <Grid key={version} accept="any" multiple pickNew={false} selected={[]} onToggle={view} onDelete={can('mediaDelete') ? (e) => void remove(e) : undefined} />
      {open && (
        <Dialog wide title={open.url.split('/').pop() ?? 'Ficheiro'} onClose={() => setOpen(null)}>
          {open.type === 'video' ? <video className="lib-view" src={encodeURI(open.url)} poster={open.poster} controls /> : <img className="lib-view" src={encodeURI(open.url)} alt="" />}
        </Dialog>
      )}
    </Page>
  );
}
