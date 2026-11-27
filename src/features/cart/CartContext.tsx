import { createContext, use, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { cartCount, cartReducer, cartTotal, loadCart, saveCart, STORAGE_KEY, type CartAction, type CartItem } from './cart';

/* ===== Store do carrinho (guardado no browser, sincronizado entre separadores) ===== */
const EMPTY: CartItem[] = [];
let items: CartItem[] | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function getItems(): CartItem[] {
  if (items === null) items = loadCart();
  return items;
}

function dispatch(action: CartAction) {
  items = cartReducer(getItems(), action);
  saveCart(items);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      items = loadCart();
      emit();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/* ===== Contexto ===== */
interface CartContextValue {
  items: CartItem[];
  count: number;
  total: number;
  dispatch: (a: CartAction) => void;
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  // No servidor/hidratação o carrinho está vazio; depois lê do browser.
  const current = useSyncExternalStore(subscribe, getItems, () => EMPTY);
  const [isOpen, setOpen] = useState(false);

  const value = useMemo<CartContextValue>(
    () => ({
      items: current,
      count: cartCount(current),
      total: cartTotal(current),
      dispatch,
      isOpen,
      open: () => setOpen(true),
      close: () => setOpen(false),
    }),
    [current, isOpen],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart(): CartContextValue {
  const ctx = use(CartContext);
  if (!ctx) throw new Error('useCart tem de ser usado dentro de <CartProvider>');
  return ctx;
}
