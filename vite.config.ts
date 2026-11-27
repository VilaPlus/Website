/// <reference types="vitest/config" />
import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Conteúdo que vai gravado no build: o publicado no backoffice ou, sem base de dados, o de origem. */
async function bakedContent() {
  const { default: defaults } = await import('./shared/default-content.json', { with: { type: 'json' } });
  const { publicContent } = await import('./shared/schema.js');
  const fallback = { version: 'origem', content: publicContent(defaults), media: {} };
  if (process.env.VITEST) return fallback;
  const dataDir = path.resolve(process.env.DATA_DIR || '.data');
  const configured = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || fs.existsSync(path.join(dataDir, 'vilaplus.db'));
  if (!configured) return fallback;
  try {
    const { db } = await import('./server/db.js');
    const { sitePayload } = await import('./server/content.js');
    return await sitePayload(await db());
  } catch (err) {
    console.warn('[conteúdo] Não consegui ler a base de dados; o build usa o conteúdo de origem.', err);
    return fallback;
  }
}

function vilaplus(): Plugin {
  const id = 'virtual:site-content';
  return {
    name: 'vilaplus',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    async load(source) {
      if (source !== `\0${id}`) return;
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(await bakedContent()))});`;
    },
    // No `npm run dev` a API e o backoffice correm no mesmo servidor.
    async configureServer(server) {
      if (process.env.VITEST) return;
      const { nodeHandler, announceSetup } = await import('./server/node.js');
      server.middlewares.use((req, res, next) => {
        if (req.url === '/admin') {
          res.writeHead(302, { Location: '/admin/' }).end();
          return;
        }
        nodeHandler(req, res).then((done: boolean) => done || next(), next);
      });
      server.httpServer?.once('listening', () => {
        const a = server.httpServer?.address();
        void announceSetup(`http://localhost:${typeof a === 'object' && a ? a.port : 5173}`);
      });
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), vilaplus()],
  css: {
    modules: { localsConvention: 'camelCaseOnly' },
  },
  build: {
    target: 'es2022',
    // JS/CSS com hash ficam em /_app (cache longa); /assets fica para as fotos e vídeos do ginásio.
    assetsDir: '_app',
    // Os vídeos/fotos estão em /public e não passam pelo bundler.
    assetsInlineLimit: 4096,
    // Duas páginas: o site e o backoffice (que não pesa nada a quem visita o site).
    rollupOptions: isSsrBuild ? {} : { input: { main: 'index.html', admin: 'admin/index.html' } },
  },
  server: {
    watch: { ignored: ['**/.data/**'] },
    // a base de dados local nunca pode ser pedida pelo browser
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**'] },
  },
  ssr: {
    // Pacotes que importam CSS têm de ser processados pelo Vite no build SSR.
    noExternal: ['@fontsource-variable/archivo'],
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'server/**/*.test.js'],
  },
}));
