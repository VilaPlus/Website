import { useMemo } from 'react';
import { useContent } from '../../content/store';
import { useSheet, type SheetState } from '../../hooks/useSheet';
import { parseProductRows, productsFromContent, type Product } from '../../lib/products';

/** Produtos da loja: do backoffice ou, enquanto não houver, da Google Sheet antiga. */
export function useProducts(): SheetState<Product[]> & { retry: () => void } {
  const { settings, products } = useContent();
  const own = settings.dataSource === 'backoffice';
  const sheet = useSheet('Produtos', parseProductRows, undefined, !own);
  const items = useMemo(() => productsFromContent(products.items), [products.items]);
  return own ? { status: 'ready', data: items, retry: sheet.retry } : sheet;
}
