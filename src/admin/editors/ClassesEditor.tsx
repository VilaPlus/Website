import { Copy, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { DAYS, emptyItem, type Field, type FieldError } from '../../../shared/schema.js';
import type { Data } from '../api';
import { Form } from '../fields/Fields';
import { Dialog } from '../ui';

interface ClassData extends Data {
  name: string;
  day: number;
  start: string;
  end: string;
  trainer: string;
  active: boolean;
}

const plus = (hhmm: string, min: number) => {
  const [h, m] = hhmm.split(':').map(Number);
  const t = Math.min(23 * 60 + 59, h * 60 + m + min);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

/** O horário da semana em colunas: clica numa aula para mudar, no + para juntar. */
export function ClassesEditor({ items, onChange, errors, fields }: { items: Data[]; onChange: (v: Data[]) => void; errors: FieldError[]; fields: Field[] }) {
  const list = items as ClassData[];
  const [open, setOpen] = useState<number | null>(null);
  const current = open !== null ? list[open] : undefined;

  const add = (day: number) => {
    const last = list.filter((c) => c.day === day).sort((a, b) => b.end.localeCompare(a.end))[0];
    const start = last?.end || '18:15';
    onChange([...items, { ...emptyItem(fields), day, start, end: plus(start, 45), active: true }]);
    setOpen(items.length);
  };

  return (
    <>
      <div className="board">
        {DAYS.map((d) => {
          const rows = list
            .map((c, i) => ({ c, i }))
            .filter(({ c }) => c.day === d.id)
            .sort((a, b) => a.c.start.localeCompare(b.c.start));
          return (
            <section key={d.id} className="board-day">
              <h3>
                {d.label.replace('-feira', '')} <small>{rows.filter((r) => r.c.active).length}</small>
              </h3>
              <ul>
                {rows.map(({ c, i }) => (
                  <li key={i}>
                    <button type="button" className="board-class" onClick={() => setOpen(i)} data-off={!c.active || undefined} data-error={errors.some((e) => e.path.startsWith(`items.${i}.`)) || undefined}>
                      <span>
                        {c.start}–{c.end}
                      </span>
                      <strong>{c.name || '(sem nome)'}</strong>
                      {c.trainer && <small>{c.trainer}</small>}
                      {!c.active && <small>Suspensa</small>}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="board-add" onClick={() => add(d.id)} aria-label={`Juntar aula: ${d.label}`}>
                <Plus aria-hidden />
              </button>
            </section>
          );
        })}
      </div>
      {open !== null && current && (
        <Dialog
          title={current.name || 'Nova aula'}
          onClose={() => setOpen(null)}
          footer={
            <>
              <button
                type="button"
                className="b b--ghost"
                onClick={() => {
                  onChange(items.filter((_, i) => i !== open));
                  setOpen(null);
                }}
              >
                <Trash2 aria-hidden /> Apagar
              </button>
              <button
                type="button"
                className="b b--ghost"
                onClick={() => {
                  onChange([...items, structuredClone(current)]);
                  setOpen(items.length);
                }}
              >
                <Copy aria-hidden /> Duplicar
              </button>
              <button type="button" className="b b--primary" onClick={() => setOpen(null)}>
                Feito
              </button>
            </>
          }
        >
          <Form fields={fields} value={current} onChange={(v) => onChange(items.map((x, i) => (i === open ? v : x)))} path={`items.${open}`} errors={errors} />
        </Dialog>
      )}
    </>
  );
}
