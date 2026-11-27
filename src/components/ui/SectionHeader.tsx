import type { ReactNode } from 'react';
import { Reveal } from './Reveal';

interface SectionHeaderProps {
  title: string;
  lead?: ReactNode;
  id?: string;
}

/** Título de secção (as palavras sobem ao entrar no ecrã) com o texto de apoio à direita. */
export function SectionHeader({ title, lead, id }: SectionHeaderProps) {
  return (
    <Reveal className="section-head">
      <h2 id={id} className="rise">
        {title.split(' ').map((w, i) => (
          <span key={i} className="rise-mask">
            <span style={{ transitionDelay: `${i * 70}ms` }}>{w}</span>{' '}
          </span>
        ))}
      </h2>
      {lead && <div className="section-lead">{typeof lead === 'string' ? <p>{lead}</p> : lead}</div>}
    </Reveal>
  );
}
