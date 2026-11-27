#!/usr/bin/env node
/**
 * Pré-renderização: gera um HTML estático por página (melhor SEO, partilhas com pré-visualização
 * no WhatsApp/Facebook e primeira pintura muito mais rápida). Corre automaticamente no `npm run build`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SSR_DIR = path.join(ROOT, 'dist-ssr');

const template = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const server = await import(pathToFileURL(path.join(SSR_DIR, 'entry-server.js')).href);
const { render, shellHead, PRERENDER_ROUTES, SITE_URL } = server;

function page(head, html) {
  return template.replace('<!--app-head-->', head).replace('<!--app-html-->', html);
}

function write(rel, content) {
  const file = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log(`  ✓ ${rel}  (${Math.round(content.length / 1024)} KB)`);
}

console.log('A pré-renderizar páginas…');
for (const route of PRERENDER_ROUTES) {
  const { html, head } = render(route);
  write(route === '/' ? 'index.html' : `${route.slice(1)}/index.html`, page(head, html));
}

// Página 404 (servida pela Vercel/Apache para endereços inexistentes)
{
  const { html, head } = render('/404', { notFound: true });
  write('404.html', page(head, html));
}

// "Casca" vazia para rotas só de cliente (artigos de notícias)
write('spa.html', page(shellHead(), ''));

// sitemap.xml
const today = new Date().toISOString().slice(0, 10);
const urls = PRERENDER_ROUTES.map(
  (r) => `  <url><loc>${SITE_URL}${r === '/' ? '/' : r}</loc><lastmod>${today}</lastmod><priority>${r === '/' ? '1.0' : '0.8'}</priority></url>`,
);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

fs.rmSync(SSR_DIR, { recursive: true, force: true });
console.log('Pré-renderização concluída.');
