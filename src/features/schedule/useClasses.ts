import { useMemo } from 'react';
import { useContent } from '../../content/store';
import { useSheet, type SheetState } from '../../hooks/useSheet';
import { FALLBACK_CLASSES, parseClassRows, sortSessions, type ClassSession } from '../../lib/classes';

/** Horário das aulas: do backoffice ou, enquanto não houver, da Google Sheet antiga (com cópia de segurança local). */
export function useClasses(): SheetState<ClassSession[]> & { retry: () => void } {
  const { settings, classes } = useContent();
  const own = settings.dataSource === 'backoffice';
  const sheet = useSheet('Aulas', parseClassRows, FALLBACK_CLASSES, !own);
  const items = useMemo(() => sortSessions(classes.items), [classes.items]);
  return own ? { status: 'ready', data: items, retry: sheet.retry } : sheet;
}
