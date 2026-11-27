import { formatEUR } from '../../lib/format';

export interface CartItem {
  /** id do produto + variantes */
  key: string;
  productId: string;
  name: string;
  price: number;
  image: string;
  size: string | null;
  color: string | null;
  qty: number;
}

export type CartAction =
  | { type: 'add'; item: Omit<CartItem, 'key' | 'qty'> }
  | { type: 'qty'; key: string; delta: number }
  | { type: 'remove'; key: string }
  | { type: 'clear' }
  | { type: 'load'; items: CartItem[] };

export const cartKey = (productId: string, size: string | null, color: string | null) =>
  [productId, size ?? '', color ?? ''].join('|');

export function cartReducer(items: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'add': {
      const key = cartKey(action.item.productId, action.item.size, action.item.color);
      const existing = items.find((i) => i.key === key);
      if (existing) return items.map((i) => (i.key === key ? { ...i, qty: Math.min(i.qty + 1, 99) } : i));
      return [...items, { ...action.item, key, qty: 1 }];
    }
    case 'qty':
      return items.map((i) => (i.key === action.key ? { ...i, qty: Math.min(i.qty + action.delta, 99) } : i)).filter((i) => i.qty > 0);
    case 'remove':
      return items.filter((i) => i.key !== action.key);
    case 'clear':
      return [];
    case 'load':
      return action.items;
  }
}

export const cartCount = (items: CartItem[]) => items.reduce((n, i) => n + i.qty, 0);
export const cartTotal = (items: CartItem[]) => items.reduce((n, i) => n + i.qty * i.price, 0);

export function variantLabel(i: Pick<CartItem, 'size' | 'color'>): string {
  return [i.size && `Tamanho ${i.size}`, i.color && `Cor ${i.color}`].filter(Boolean).join(' · ');
}

/** Mensagem de encomenda para o WhatsApp. */
export function orderMessage(items: CartItem[], shop = 'Vila Plus'): string {
  const lines = items.map((i) => {
    const v = variantLabel(i);
    return `• ${i.name}${v ? ` (${v})` : ''} × ${i.qty} — ${formatEUR(i.price * i.qty)}`;
  });
  return [`Olá! Gostava de fazer esta encomenda na loja ${shop}:`, '', ...lines, '', `Total: ${formatEUR(cartTotal(items))}`, '', 'Como procedo? Obrigado.'].join(
    '\n',
  );
}

/** Deixa a encomenda registada no backoffice (a conversa continua no WhatsApp). */
export function registerOrder(items: CartItem[]) {
  const body = JSON.stringify({ items: items.map(({ productId, name, price, size, color, qty }) => ({ productId, name, price, size, color, qty })) });
  fetch('/api/orders', { method: 'POST', body, keepalive: true })
    .then((r) => r.body?.cancel())
    .catch(() => {});
}

export const STORAGE_KEY = 'vp:cart:v2';

export function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i): i is CartItem => typeof i?.key === 'string' && typeof i?.name === 'string' && typeof i?.price === 'number' && i.qty > 0,
    );
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignorar */
  }
}
