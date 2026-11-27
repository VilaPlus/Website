import type { FieldError, Role } from '../../shared/schema.js';

export interface Me {
  id: string;
  name: string;
  email: string;
  role: Role;
  mustChange: boolean;
}

export type Data = Record<string, unknown>;

export interface DocState {
  key: string;
  data: Data;
  rev: number;
  pending: boolean;
  editedAt: string | null;
  editedBy: string | null;
  publishedAt: string | null;
  publishedBy: string | null;
}

export interface MediaRow {
  id: string;
  url: string;
  thumb: string | null;
  poster: string | null;
  name: string;
  type: string;
  size: number;
  width: number | null;
  height: number | null;
  created_at: string;
  created_by: string | null;
}

export interface Message {
  id: string;
  kind: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  data: Record<string, string>;
  file_id: string | null;
  status: string;
  notes: string;
  created_at: string;
  updated_by: string | null;
}

export interface Order {
  id: string;
  code: string;
  items: { productId: string; name: string; size: string; color: string; qty: number; price: number }[];
  total: number;
  status: string;
  customer: string;
  phone: string;
  notes: string;
  created_at: string;
  updated_by: string | null;
}

export interface UserRow {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
  must_change: boolean;
  created_at: string;
  last_login: string | null;
}

export interface Overview {
  newMessages: number;
  newOrders: number;
  newOrdersTotal: number;
  since: string;
  today: string;
  hits: { day: string; n: number }[];
  pages: { path: string; n: number }[];
  activity: { user: string | null; action: string; detail: string | null; at: string }[];
  media: { count: number; size: number };
  system: { database: string; storage: string; deployHook: boolean };
}

export interface Revision {
  id: number;
  key: string;
  action: string;
  user: string | null;
  at: string;
  size: number;
}

export class ApiError extends Error {
  status: number;
  errors: FieldError[];
  data: Record<string, unknown>;
  constructor(status: number, data: Record<string, unknown>) {
    super(typeof data.error === 'string' ? data.error : 'Não foi possível falar com o servidor.');
    this.status = status;
    this.data = data;
    this.errors = Array.isArray(data.errors) ? (data.errors as FieldError[]) : [];
  }
}

let onExpired: () => void = () => {};
/** Chamado quando a sessão acaba, para voltar ao ecrã de entrada. */
export const setExpiredHandler = (fn: () => void) => {
  onExpired = fn;
};

export async function api<T = Record<string, unknown>>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${url}`, {
      method,
      headers: { 'x-vp-admin': '1', Accept: 'application/json', ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) },
      credentials: 'same-origin',
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { error: 'Sem ligação. Verifica a internet e tenta outra vez.' });
  }
  if (!res.headers.get('content-type')?.includes('json')) throw new ApiError(res.status, { error: 'O servidor do backoffice não está a responder.', noServer: true });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const err = new ApiError(res.status, data);
    if (res.status === 401 && !url.startsWith('/auth/')) onExpired();
    throw err;
  }
  return data as T;
}
