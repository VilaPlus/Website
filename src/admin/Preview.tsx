import { Monitor, RotateCw, Smartphone } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { publicContent, validateDoc } from '../../shared/schema.js';
import type { Data } from './api';

const SIZES = { desktop: 1280, mobile: 390 };

/** O site verdadeiro, com o rascunho, a atualizar enquanto se escreve. */
export function Preview({ path, docKey, data }: { path: string; docKey: string; data: Data }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<keyof typeof SIZES>('desktop');
  const [dims, setDims] = useState({ w: 600, h: 700 });
  const [nonce, setNonce] = useState(0);

  const url = useMemo(() => {
    const [p, hash] = path.split('#');
    return `${p}?preview=1${docKey === 'popup' ? '&popup=1' : ''}${nonce ? `&r=${nonce}` : ''}${hash ? `#${hash}` : ''}`;
  }, [path, nonce, docKey]);

  // O mesmo tratamento que o servidor faz: nunca manda ao site um valor que ele não saiba mostrar.
  const patch = useMemo(() => {
    const { value } = validateDoc(docKey, data);
    const pub = publicContent({ [docKey]: value } as Record<string, unknown>);
    return { [docKey]: pub[docKey] };
  }, [docKey, data]);
  const latest = useRef(patch);

  useEffect(() => {
    latest.current = patch;
    const t = window.setTimeout(() => frame.current?.contentWindow?.postMessage({ type: 'vp:content', patch }, window.location.origin), 180);
    return () => window.clearTimeout(t);
  }, [patch]);

  useEffect(() => {
    const onMessage = (e: MessageEvent<{ type?: string }>) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || e.data?.type !== 'vp:ready') return;
      frame.current?.contentWindow?.postMessage({ type: 'vp:content', patch: latest.current }, window.location.origin);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setDims({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = SIZES[size];
  const scale = Math.min(1, dims.w / width);

  return (
    <aside className="preview" aria-label="Pré-visualização">
      <header>
        <div className="seg" role="group" aria-label="Tamanho">
          <button type="button" aria-pressed={size === 'desktop'} onClick={() => setSize('desktop')} aria-label="Computador">
            <Monitor aria-hidden />
          </button>
          <button type="button" aria-pressed={size === 'mobile'} onClick={() => setSize('mobile')} aria-label="Telemóvel">
            <Smartphone aria-hidden />
          </button>
        </div>
        <span>{path.split('#')[0]}</span>
        <button type="button" className="icon-btn" onClick={() => setNonce((n) => n + 1)} aria-label="Recarregar">
          <RotateCw aria-hidden />
        </button>
      </header>
      <div className="preview-box" ref={box}>
        <iframe
          key={url}
          ref={frame}
          title="Pré-visualização do site"
          src={url}
          style={{ width, height: dims.h / scale, transform: `scale(${scale})`, marginLeft: Math.max(0, (dims.w - width * scale) / 2) }}
        />
      </div>
    </aside>
  );
}
