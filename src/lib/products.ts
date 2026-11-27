import type { Category, ProductItem } from '../content/types';
import { parseList, parsePrice, slugify } from './format';
import { assetUrl } from './media';
import type { SheetRow } from './sheets';

/** Nome da categoria para mostrar (as que não existirem ficam como "Outros"). */
export const categoryLabel = (categories: Category[], id: string) => categories.find((c) => c.id === id)?.label ?? 'Outros';

export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number;
  image: string;
  sizes: string[];
  colors: string[];
  featured: boolean;
  oldPrice: number;
  soldOut: boolean;
}

/** Produtos escritos no backoffice. */
export const productsFromContent = (items: ProductItem[]): Product[] => items.map((p) => ({ ...p, image: assetUrl(p.image) }));

const KNOWN = new Set(['suplementos', 'vestuario', 'acessorios', 'nutricao']);

/** Converte as linhas da folha "Produtos" (id, categoria, nome, preco, imagem, descricao, tamanhos, cores, destaque, ativo). */
export function parseProductRows(rows: SheetRow[]): Product[] {
  const hasActiveColumn = rows.some((r) => 'ativo' in r);
  const seen = new Set<string>();
  const out: Product[] = [];
  rows.forEach((r, i) => {
    if (hasActiveColumn && String(r.ativo ?? '').trim().toUpperCase() !== 'SIM') return;
    const name = String(r.nome ?? '').trim();
    if (!name) return;
    const cat = slugify(String(r.categoria ?? ''));
    let id = String(r.id ?? '').trim() || `${i + 1}-${slugify(name)}`;
    while (seen.has(id)) id += '-b';
    seen.add(id);
    out.push({
      id,
      name,
      description: String(r.descricao ?? '').trim(),
      category: KNOWN.has(cat) ? cat : 'outros',
      price: parsePrice(r.preco),
      image: assetUrl(r.imagem),
      sizes: parseList(r.tamanhos),
      colors: parseList(r.cores),
      featured: String(r.destaque ?? '').trim().toUpperCase() === 'SIM',
      oldPrice: 0,
      soldOut: false,
    });
  });
  return out;
}

/** Produto em destaque: o marcado com "destaque = SIM"; senão, roda um por semana. */
export function pickFeatured(products: Product[], now: Date): Product | undefined {
  if (!products.length) return undefined;
  const marked = products.find((p) => p.featured);
  if (marked) return marked;
  const week = Math.floor(now.getTime() / (7 * 24 * 60 * 60 * 1000));
  return products[week % products.length];
}
