export type Role = 'admin' | 'editor' | 'rececao';

export interface Option {
  value: string;
  label: string;
}

export interface Field {
  type: string;
  name: string;
  label: string;
  help?: string;
  placeholder?: string;
  required?: boolean;
  advanced?: boolean;
  max?: number;
  min?: number;
  step?: number;
  rows?: number;
  maxItems?: number;
  pattern?: string;
  default?: unknown;
  source?: string;
  fixed?: boolean | number;
  noun?: string;
  itemTitle?: string;
  itemSubtitle?: string;
  itemImage?: string;
  itemNames?: string[];
  options?: Option[];
  optionsFrom?: { doc: string; path: string; value?: string; label?: string };
  fields?: Field[];
}

export interface Collection {
  noun: [string, string];
  title: string;
  subtitle?: string[];
  image?: string;
  imageFromMedia?: string;
  newFirst?: boolean;
  sortBy?: string;
  max?: number;
  fields: Field[];
}

export interface DocDef {
  key: string;
  group: string;
  label: string;
  icon: string;
  help?: string;
  roles?: Role[];
  preview?: string;
  editor?: string;
  fields?: Field[];
  collection?: Collection;
  tabs?: { key: string; label: string; fields: Field[] }[];
}

export interface FieldError {
  path: string;
  message: string;
}

export const DAYS: { id: number; label: string }[];
export const HOME_SECTIONS: { id: string; label: string }[];
export const ROLES: Record<Role, { label: string; help: string }>;
export const DOCS: DocDef[];
export const DOC: Record<string, DocDef>;
export const CAN: Record<'inbox' | 'orders' | 'media' | 'mediaDelete' | 'history' | 'users' | 'backup' | 'sheet', Role[]>;
export function docRoles(d: DocDef): Role[];
export function canEdit(role: Role, key: string): boolean;
export function slugify(value: unknown): string;
export function validateDoc(key: string, data: unknown): { value: Record<string, unknown>; errors: FieldError[] };
export function lisbonToday(): string;
export function emptyItem(fields: Field[], today?: string): Record<string, unknown>;
export function publicContent<T>(content: T, today?: string): T;
export function withDefaults<T>(defaults: T, stored: unknown): T;
