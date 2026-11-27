import { ChevronDown, ChevronUp, Copy, Film, GripVertical, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useId, useState, type DragEvent, type ReactNode } from 'react';
import { DAYS, emptyItem, HOME_SECTIONS, slugify, type Field, type FieldError } from '../../../shared/schema.js';
import type { Data } from '../api';
import { useAdmin } from '../ctx';
import { MediaPicker, type MediaChoice } from '../media/MediaLibrary';
import { Toggle } from '../ui';
import { getPath, move } from '../util';

export interface FieldProps {
  field: Field;
  value: unknown;
  onChange: (v: unknown) => void;
  path: string;
  errors: FieldError[];
  /** Objeto onde o campo está (para campos que dependem de outros). */
  parent: Data;
}

const errorAt = (errors: FieldError[], path: string) => errors.find((e) => e.path === path)?.message;
const errorInside = (errors: FieldError[], path: string) => errors.some((e) => e.path === path || e.path.startsWith(`${path}.`));
const src = (url: unknown) => (typeof url === 'string' && url ? encodeURI(decodeURISafe(url.startsWith('http') || url.startsWith('/') ? url : `/${url}`)) : '');
function decodeURISafe(v: string) {
  try {
    return decodeURI(v);
  } catch {
    return v;
  }
}

/** Opções de um campo que vêm de outro documento (ex.: categorias). Usa as alterações ainda não guardadas. */
function useOptions(field: Field): { value: string; label: string }[] {
  const { docs, edits } = useAdmin();
  if (field.options) return field.options;
  const o = field.optionsFrom;
  if (!o) return [];
  const list = getPath(edits[o.doc] ?? docs[o.doc]?.data, o.path);
  if (!Array.isArray(list)) return [];
  return list.map((x) => (typeof x === 'string' ? { value: x, label: x } : { value: String((x as Data)[o.value ?? 'id']), label: String((x as Data)[o.label ?? 'label']) }));
}

/** Formulário completo a partir do esquema. */
export function Form({ fields, value, onChange, path = '', errors }: { fields: Field[]; value: Data; onChange: (v: Data) => void; path?: string; errors: FieldError[] }) {
  const main = fields.filter((f) => !f.advanced && f.type !== 'hidden');
  const extra = fields.filter((f) => f.advanced);
  const render = (f: Field, i: number) =>
    f.type === 'section' ? (
      <div className="form-section" key={`s${i}`}>
        <h3>{f.label}</h3>
        {f.help && <p>{f.help}</p>}
      </div>
    ) : (
      <FieldRow
        key={f.name}
        field={f}
        value={value[f.name]}
        onChange={(v) => onChange({ ...value, [f.name]: v })}
        path={path ? `${path}.${f.name}` : f.name}
        errors={errors}
        parent={value}
      />
    );
  return (
    <div className="form">
      {main.map(render)}
      {extra.length > 0 && (
        <details className="advanced" open={extra.some((f) => errorInside(errors, path ? `${path}.${f.name}` : f.name)) || undefined}>
          <summary>Opções avançadas</summary>
          <div className="form">{extra.map(render)}</div>
        </details>
      )}
    </div>
  );
}

function FieldRow(p: FieldProps) {
  const id = useId();
  const { field: f, path, errors } = p;
  const error = errorAt(errors, path);
  const inline = f.type === 'bool';
  return (
    <div className="fld" data-type={f.type} data-error={error ? true : undefined} data-inline={inline || undefined}>
      <label htmlFor={id} className="fld-label">
        {f.label}
        {f.required && <i aria-hidden>*</i>}
      </label>
      <Input {...p} id={id} />
      {f.help && <small className="fld-help">{f.help}</small>}
      {error && (
        <small className="fld-error" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}

function Input(p: FieldProps & { id: string }): ReactNode {
  const { field: f, value, onChange, id } = p;
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  switch (f.type) {
    case 'text':
    case 'email':
      return <Counted id={id} value={text} max={f.max} placeholder={f.placeholder} type={f.type} onChange={onChange} />;
    case 'textarea':
      return <Counted id={id} value={text} max={f.max} rows={f.rows} placeholder={f.placeholder} onChange={onChange} />;
    case 'slug':
      return <input id={id} className="in in--mono" value={text} placeholder={slugify(p.parent[f.source ?? ''])} onChange={(e) => onChange(e.target.value)} onBlur={() => onChange(slugify(text))} />;
    case 'number':
      return <input id={id} className="in in--short" type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step ?? 1} value={f.name === 'oldPrice' && Number(text) === 0 ? '' : text} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'bool':
      return <Toggle checked={value === true} onChange={onChange} label={f.label} />;
    case 'date':
      return <input id={id} className="in in--short" type="date" value={text} onChange={(e) => onChange(e.target.value)} />;
    case 'time':
      return <input id={id} className="in in--short" type="time" value={text} onChange={(e) => onChange(e.target.value)} />;
    case 'day':
      return (
        <select id={id} className="in in--short" value={text} onChange={(e) => onChange(Number(e.target.value))}>
          {DAYS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      );
    case 'color':
      return (
        <div className="color">
          <input id={id} type="color" value={/^#[0-9a-f]{6}$/i.test(text) ? text : '#000000'} onChange={(e) => onChange(e.target.value)} />
          <input className="in in--mono in--short" value={text} aria-label={`${f.label}, código`} maxLength={7} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case 'link':
      return <LinkInput id={id} value={text} onChange={onChange} />;
    case 'select':
      return <SelectInput {...p} text={text} />;
    case 'checks':
      return <Checks {...p} />;
    case 'lines':
      return <Lines id={id} field={f} value={arr<string>(value)} onChange={onChange} errors={p.errors} path={p.path} />;
    case 'image':
    case 'video':
      return <FileInput id={id} kind={f.type} value={text} onChange={onChange} />;
    case 'images':
      return <ImagesInput value={arr<string>(value)} max={f.maxItems ?? 20} onChange={onChange} />;
    case 'media':
      return <MediaInput value={arr<MediaItem>(value)} max={f.maxItems ?? 200} onChange={onChange} />;
    case 'focus':
      return <FocusInput value={text} image={src(p.parent[f.source ?? 'image'])} onChange={onChange} />;
    case 'group':
      return (
        <div className="group">
          <Form fields={f.fields ?? []} value={obj(value)} onChange={onChange} path={p.path} errors={p.errors} />
        </div>
      );
    case 'list':
      return <ListInput {...p} />;
    case 'ranges':
      return <Ranges value={arr<Range>(value)} onChange={onChange} />;
    case 'week':
      return <Week value={obj(value)} onChange={onChange} path={p.path} errors={p.errors} />;
    case 'sections':
      return <Sections value={arr<{ id: string; visible: boolean }>(value)} onChange={onChange} />;
    case 'rules':
      return <Rules value={obj(value) as Record<string, string[]>} onChange={onChange} parent={p.parent} />;
    default:
      return null;
  }
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const obj = (v: unknown): Data => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Data) : {});

/* ===== Texto com contador ===== */
function Counted({ id, value, max, rows, placeholder, type, onChange }: { id: string; value: string; max?: number; rows?: number; placeholder?: string; type?: string; onChange: (v: string) => void }) {
  const near = max !== undefined && value.length > max * 0.8;
  return (
    <>
      {rows ? (
        <textarea id={id} className="in" rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} className="in" type={type ?? 'text'} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      {near && (
        <small className="count" data-over={value.length > max || undefined}>
          {value.length}/{max}
        </small>
      )}
    </>
  );
}

const PAGES: [string, string][] = [['/', 'Início'], ['/servicos', 'Serviços'], ['/projetos', 'Projetos'], ['/galeria', 'Galeria'], ['/treinadores', 'Equipa'], ['/parcerias', 'Parcerias'], ['/loja', 'Loja'], ['/noticias', 'Notícias'], ['/contactos', 'Contactos']];

function LinkInput({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <>
      <input id={id} className="in" value={value} list={`${id}-l`} placeholder="https://… ou uma página do site" onChange={(e) => onChange(e.target.value)} spellCheck={false} />
      <datalist id={`${id}-l`}>
        {PAGES.map(([to, label]) => (
          <option key={to} value={to}>
            {label}
          </option>
        ))}
      </datalist>
    </>
  );
}

function SelectInput({ field, id, text, onChange }: FieldProps & { id: string; text: string }) {
  const options = useOptions(field);
  const missing = text && !options.some((o) => o.value === text);
  return (
    <select id={id} className="in" value={text} onChange={(e) => onChange(e.target.value)}>
      {!text && <option value="">Escolhe…</option>}
      {missing && <option value={text}>{text} (já não existe)</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Checks({ field, value, onChange }: FieldProps) {
  const options = useOptions(field);
  const list = arr<string>(value);
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o.value} type="button" className="chip" aria-pressed={list.includes(o.value)} onClick={() => onChange(list.includes(o.value) ? list.filter((x) => x !== o.value) : [...list, o.value])}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ===== Listas de texto ===== */
function Lines({ id, field, value, onChange, errors, path }: { id: string; field: Field; value: string[]; onChange: (v: string[]) => void; errors: FieldError[]; path: string }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const items = draft.split(/\n/).map((s) => s.trim()).filter(Boolean);
    if (items.length) onChange([...value, ...items]);
    setDraft('');
  };
  return (
    <div className="lines">
      <Sortable items={value} onChange={onChange} itemKey={(_, i) => i}>
        {(v, i, handle) => (
          <div className="line" data-error={errorAt(errors, `${path}.${i}`) ? true : undefined}>
            {handle}
            <input className="in" value={v} aria-label={`${field.label} ${i + 1}`} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" className="icon-btn" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Tirar “${v}”`}>
              <X aria-hidden />
            </button>
          </div>
        )}
      </Sortable>
      <div className="line line--new">
        <input
          id={id}
          className="in"
          value={draft}
          placeholder={field.placeholder ?? 'Escreve e carrega em Enter'}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
        />
        <button type="button" className="icon-btn" onMouseDown={(e) => e.preventDefault()} onClick={add} aria-label="Juntar">
          <Plus aria-hidden />
        </button>
      </div>
    </div>
  );
}

/* ===== Arrastar para ordenar (com botões, para teclado e telemóvel) ===== */
export function Sortable<T>({ items, onChange, itemKey, children, className }: { items: T[]; onChange: (v: T[]) => void; itemKey: (v: T, i: number) => string | number; children: (v: T, i: number, handle: ReactNode) => ReactNode; className?: string }) {
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const end = () => {
    setDrag(null);
    setOver(null);
  };
  return (
    <ul className={className ?? 'sortable'}>
      {items.map((v, i) => (
        <li
          key={itemKey(v, i)}
          data-drag={drag === i || undefined}
          data-over={over === i && drag !== null && drag !== i ? (drag < i ? 'after' : 'before') : undefined}
          onDragOver={(e: DragEvent) => {
            if (drag === null) return;
            e.preventDefault();
            e.stopPropagation();
            setOver(i);
          }}
          onDrop={(e: DragEvent) => {
            if (drag === null) return;
            e.preventDefault();
            e.stopPropagation();
            onChange(move(items, drag, i));
            end();
          }}
        >
          {children(
            v,
            i,
            <span className="handle">
              <span
                className="grip"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(i));
                  const li = e.currentTarget.closest('li');
                  if (li) e.dataTransfer.setDragImage(li, 16, 16);
                  setDrag(i);
                }}
                onDragEnd={end}
                title="Arrasta para mudar a ordem"
              >
                <GripVertical aria-hidden />
              </span>
              <span className="updown">
                <button type="button" onClick={() => onChange(move(items, i, i - 1))} disabled={i === 0} aria-label="Subir">
                  <ChevronUp aria-hidden />
                </button>
                <button type="button" onClick={() => onChange(move(items, i, i + 1))} disabled={i === items.length - 1} aria-label="Descer">
                  <ChevronDown aria-hidden />
                </button>
              </span>
            </span>,
          )}
        </li>
      ))}
    </ul>
  );
}

/* ===== Fotos e vídeos ===== */
interface MediaItem {
  type: 'image' | 'video';
  src: string;
  alt?: string;
  poster?: string;
}

function FileInput({ id, kind, value, onChange }: { id: string; kind: 'image' | 'video'; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="file">
      <button type="button" id={id} className="file-view" onClick={() => setOpen(true)} aria-label={value ? 'Trocar ficheiro' : 'Escolher ficheiro'}>
        {value ? (
          kind === 'video' ? (
            <video src={`${src(value)}#t=0.5`} muted preload="metadata" />
          ) : (
            <img src={src(value)} alt="" loading="lazy" />
          )
        ) : (
          <span>
            {kind === 'video' ? <Film aria-hidden /> : <ImagePlus aria-hidden />}
            {kind === 'video' ? 'Escolher vídeo' : 'Escolher foto'}
          </span>
        )}
      </button>
      {value && (
        <div className="file-side">
          <button type="button" className="b b--sm" onClick={() => setOpen(true)}>
            Trocar
          </button>
          <button type="button" className="b b--sm b--ghost" onClick={() => onChange('')}>
            Tirar
          </button>
        </div>
      )}
      {open && (
        <MediaPicker
          accept={kind}
          onClose={() => setOpen(false)}
          onPick={([m]) => {
            onChange(m.url);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function ImagesInput({ value, max, onChange }: { value: string[]; max: number; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="media">
      <Sortable className="media-grid" items={value} onChange={onChange} itemKey={(v, i) => `${v}${i}`}>
        {(v, i, handle) => (
          <div className="media-item">
            <img src={src(v)} alt="" loading="lazy" />
            <span className="media-num">[{i + 1}]</span>
            {handle}
            <button type="button" className="icon-btn media-x" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Tirar foto">
              <X aria-hidden />
            </button>
          </div>
        )}
      </Sortable>
      {value.length < max && (
        <button type="button" className="b b--sm" onClick={() => setOpen(true)}>
          <ImagePlus aria-hidden /> Juntar fotos
        </button>
      )}
      {open && (
        <MediaPicker
          accept="image"
          multiple
          onClose={() => setOpen(false)}
          onPick={(list) => {
            onChange([...value, ...list.map((m) => m.url)].slice(0, max));
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function MediaInput({ value, max, onChange }: { value: MediaItem[]; max: number; onChange: (v: MediaItem[]) => void }) {
  const [open, setOpen] = useState(false);
  const toItem = (m: MediaChoice): MediaItem => ({ type: m.type, src: m.url, ...(m.poster ? { poster: m.poster } : {}) });
  return (
    <div className="media">
      <Sortable className="media-grid" items={value} onChange={onChange} itemKey={(v, i) => `${v.src}${i}`}>
        {(v, i, handle) => (
          <div className="media-item">
            {v.type === 'video' && !v.poster ? <video src={`${src(v.src)}#t=0.5`} muted preload="metadata" /> : <img src={src(v.poster ?? v.src)} alt="" loading="lazy" />}
            {v.type === 'video' && <Film aria-hidden className="lib-film" />}
            {handle}
            <button type="button" className="icon-btn media-x" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Tirar">
              <X aria-hidden />
            </button>
            <input className="in media-alt" value={v.alt ?? ''} placeholder="Descrição" aria-label={`Descrição ${i + 1}`} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
          </div>
        )}
      </Sortable>
      {value.length < max && (
        <button type="button" className="b b--sm" onClick={() => setOpen(true)}>
          <ImagePlus aria-hidden /> Juntar fotos e vídeos
        </button>
      )}
      {open && (
        <MediaPicker
          accept="any"
          multiple
          onClose={() => setOpen(false)}
          onPick={(list) => {
            onChange([...value, ...list.map(toItem)].slice(0, max));
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

/** Clica-se na parte da foto que não pode ficar cortada. */
function FocusInput({ value, image, onChange }: { value: string; image: string; onChange: (v: string) => void }) {
  const [x, y] = (/^(\d+)% (\d+)%$/.exec(value) ?? ['', '50', '50']).slice(1).map(Number);
  if (!image) return <small className="fld-help">Escolhe primeiro a fotografia.</small>;
  return (
    <div className="focus">
      <button
        type="button"
        className="focus-view"
        aria-label={`Zona visível: ${x}% na horizontal, ${y}% na vertical. Usa as setas para ajustar.`}
        onClick={(e) => {
          if (e.detail === 0) return;
          const r = e.currentTarget.getBoundingClientRect();
          onChange(`${Math.round(((e.clientX - r.left) / r.width) * 100)}% ${Math.round(((e.clientY - r.top) / r.height) * 100)}%`);
        }}
        onKeyDown={(e) => {
          const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
          if (!d) return;
          e.preventDefault();
          const c = (n: number) => Math.min(100, Math.max(0, n));
          onChange(`${c(x + d[0])}% ${c(y + d[1])}%`);
        }}
      >
        <img src={image} alt="" />
        <i style={{ left: `${x}%`, top: `${y}%` }} />
      </button>
      <div className="focus-demo" aria-hidden>
        <img src={image} alt="" style={{ objectPosition: value }} />
      </div>
    </div>
  );
}

/* ===== Listas de objetos ===== */
function ListInput({ field: f, value, onChange, path, errors }: FieldProps) {
  const items = arr<Data>(value);
  const fields = f.fields ?? [];
  const [open, setOpen] = useState<number | null>(null);
  const title = (it: Data, i: number) => f.itemNames?.[i] ?? (f.itemTitle && String(it[f.itemTitle] || '') ? String(it[f.itemTitle]) : `${f.noun ?? 'Item'} ${i + 1}`);
  const fixed = !!f.fixed;
  return (
    <div className="list">
      <Sortable
        className="list-items"
        items={items}
        onChange={(v) => {
          setOpen(null);
          onChange(v);
        }}
        itemKey={(_, i) => i}
      >
        {(it, i, handle) => {
          const bad = errorInside(errors, `${path}.${i}`);
          const isOpen = open === i || bad;
          return (
            <div className="list-item" data-open={isOpen || undefined} data-error={bad || undefined}>
              <div className="list-head">
                {!fixed && handle}
                {f.itemImage && (it[f.itemImage] ? <img src={src(it[f.itemImage])} alt="" loading="lazy" className="thumb" /> : <span className="thumb" />)}
                <button type="button" className="list-title" onClick={() => setOpen(isOpen ? null : i)} aria-expanded={isOpen}>
                  <strong>{title(it, i)}</strong>
                  {f.itemSubtitle && <small>{String(it[f.itemSubtitle] ?? '')}</small>}
                  {it.visible === false && <small className="tag">Escondido</small>}
                </button>
                {!fixed && (
                  <>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        const copy = { ...structuredClone(it) };
                        for (const s of fields.filter((x) => x.type === 'slug')) copy[s.name] = '';
                        onChange([...items.slice(0, i + 1), copy, ...items.slice(i + 1)]);
                      }}
                      aria-label={`Duplicar ${title(it, i)}`}
                      title="Duplicar"
                    >
                      <Copy aria-hidden />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Apagar ${title(it, i)}`} title="Apagar">
                      <Trash2 aria-hidden />
                    </button>
                  </>
                )}
              </div>
              {isOpen && (
                <div className="list-body">
                  <Form fields={fields} value={it} onChange={(v) => onChange(items.map((x, j) => (j === i ? v : x)))} path={`${path}.${i}`} errors={errors} />
                </div>
              )}
            </div>
          );
        }}
      </Sortable>
      {!fixed && items.length < (f.maxItems ?? 60) && (
        <button
          type="button"
          className="b b--sm"
          onClick={() => {
            onChange([...items, emptyItem(fields)]);
            setOpen(items.length);
          }}
        >
          <Plus aria-hidden /> Juntar {f.noun ?? ''}
        </button>
      )}
    </div>
  );
}

/* ===== Horário ===== */
interface Range {
  start: string;
  end: string;
}

function Ranges({ value, onChange }: { value: Range[]; onChange: (v: Range[]) => void }) {
  return (
    <div className="ranges">
      {value.map((r, i) => (
        <span className="range" key={i}>
          <input className="in" type="time" value={r.start} aria-label="Abre" onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} />
          <span aria-hidden>–</span>
          <input className="in" type="time" value={r.end} aria-label="Fecha" onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} />
          <button type="button" className="icon-btn" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Tirar">
            <X aria-hidden />
          </button>
        </span>
      ))}
      {!value.length && <span className="closed">Fechado</span>}
      {value.length < 4 && (
        <button type="button" className="icon-btn" onClick={() => onChange([...value, value.length ? { start: '16:00', end: '22:00' } : { start: '09:00', end: '13:00' }])} aria-label="Juntar período" title="Juntar período">
          <Plus aria-hidden />
        </button>
      )}
    </div>
  );
}

function Week({ value, onChange, path, errors }: { value: Data; onChange: (v: Data) => void; path: string; errors: FieldError[] }) {
  return (
    <div className="week">
      {DAYS.map((d, i) => {
        const ranges = arr<Range>(value[d.id]);
        const error = errorAt(errors, `${path}.${d.id}`);
        return (
          <div className="week-row" key={d.id} data-error={error ? true : undefined}>
            <strong>{d.label}</strong>
            <Ranges value={ranges} onChange={(v) => onChange({ ...value, [d.id]: v })} />
            {i > 0 && (
              <button type="button" className="b b--ghost b--sm" onClick={() => onChange({ ...value, [d.id]: structuredClone(arr<Range>(value[DAYS[i - 1].id])) })}>
                Igual ao anterior
              </button>
            )}
            {error && <small className="fld-error">{error}</small>}
          </div>
        );
      })}
    </div>
  );
}

function Sections({ value, onChange }: { value: { id: string; visible: boolean }[]; onChange: (v: unknown) => void }) {
  const label = (id: string) => HOME_SECTIONS.find((s) => s.id === id)?.label ?? id;
  return (
    <Sortable className="list-items" items={value} onChange={onChange} itemKey={(s) => s.id}>
      {(s, i, handle) => (
        <div className="list-item">
          <div className="list-head">
            {handle}
            <span className="list-title" data-off={!s.visible || undefined}>
              <strong>{label(s.id)}</strong>
            </span>
            <Toggle checked={s.visible} label={`Mostrar ${label(s.id)}`} onChange={(v) => onChange(value.map((x, j) => (j === i ? { ...x, visible: v } : x)))} />
          </div>
        </div>
      )}
    </Sortable>
  );
}

/* ===== Regras do quiz ===== */
interface Step {
  key: string;
  options: { value: string; label: string }[];
}

function Rules({ value, onChange, parent }: { value: Record<string, string[]>; onChange: (v: unknown) => void; parent: Data }) {
  const steps = arr<Step>(parent.steps);
  const results = arr<{ id: string; label: string }>(parent.results).map((r) => ({ id: r.id || slugify(r.label), label: r.label }));
  const opts = (key: string) => steps.find((s) => s.key === key)?.options ?? [];
  const [goal, setGoal] = useState('perder-peso');
  const [format, setFormat] = useState('sozinho');
  const focus = [
    ['inferiores', opts('focus').find((o) => o.value === 'inferiores')?.label ?? 'Pernas e glúteos'],
    ['superiores', opts('focus').find((o) => o.value === 'superiores')?.label ?? 'Parte superior'],
    ['geral', 'Corpo inteiro e abdominais'],
  ];
  return (
    <div className="rules">
      <div className="rules-pick">
        <select className="in" value={goal} onChange={(e) => setGoal(e.target.value)} aria-label="Objetivo">
          {opts('goal').map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select className="in" value={format} onChange={(e) => setFormat(e.target.value)} aria-label="Como treina">
          {opts('format').map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      {focus.map(([f, label]) => {
        const key = `${goal}|${format}|${f}`;
        const list = value[key] ?? [];
        return (
          <div key={f} className="rules-row">
            <strong>{label}</strong>
            <div className="chips">
              {list.map((id, i) => (
                <button key={id} type="button" className="chip" aria-pressed onClick={() => onChange({ ...value, [key]: list.filter((x) => x !== id) })} title="Tirar">
                  {i + 1}. {results.find((r) => r.id === id)?.label ?? id}
                </button>
              ))}
              {results
                .filter((r) => !list.includes(r.id))
                .map((r) => (
                  <button key={r.id} type="button" className="chip" aria-pressed={false} onClick={() => onChange({ ...value, [key]: [...list, r.id] })}>
                    {r.label}
                  </button>
                ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
