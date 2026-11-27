import '@fontsource-variable/archivo/standard.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/transitions.css';

import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { App } from './App';
import { SITE_URL } from './content/site';
import { getContent } from './content/store';
import { fullTitle } from './hooks/useDocumentMeta';
import { jsonLd } from './lib/format';
import { metaForPath, NOT_FOUND_META, ROUTES } from './routes-meta';

/** Rotas pré-renderizadas em HTML estático no build. */
export const PRERENDER_ROUTES = [...ROUTES];
export { SITE_URL };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function headTags(path: string, isNotFound: boolean): string {
  const content = getContent();
  const { settings } = content;
  const meta = isNotFound ? NOT_FOUND_META : (metaForPath(content, path) ?? { title: settings.name, description: settings.description });
  const title = fullTitle(meta.title);
  const url = SITE_URL + (path === '/' ? '/' : path);
  const image = new URL(meta.image ?? '/og-image.jpg', SITE_URL).href;
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
  ];
  if (meta.noindex) {
    tags.push('<meta name="robots" content="noindex" />');
  } else {
    tags.push(`<link rel="canonical" href="${esc(url)}" />`, `<meta property="og:url" content="${esc(url)}" />`);
  }
  if (path === '/') tags.push(`<script type="application/ld+json">${jsonLd(localBusinessJsonLd())}</script>`);
  return tags.join('\n    ');
}

const SCHEMA_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function localBusinessJsonLd() {
  const { settings, contact, hours } = getContent();
  return {
    '@context': 'https://schema.org',
    '@type': 'HealthClub',
    name: settings.legalName || settings.name,
    url: SITE_URL,
    logo: `${SITE_URL}/assets/brand/logo.png`,
    image: new URL(settings.ogImage || '/og-image.jpg', SITE_URL).href,
    description: settings.description,
    telephone: contact.phone.replace(/\s/g, ''),
    email: contact.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: contact.street,
      postalCode: contact.postalCode,
      addressLocality: contact.locality,
      addressCountry: 'PT',
    },
    sameAs: [contact.facebook, contact.instagram].filter(Boolean),
    openingHoursSpecification: Object.entries(hours.week).flatMap(([d, ranges]) =>
      ranges.map((r) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: SCHEMA_DAYS[Number(d)], opens: r.start, closes: r.end })),
    ),
  };
}

export function render(url: string, opts: { notFound?: boolean } = {}) {
  const html = renderToString(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
  );
  const path = url.split(/[?#]/)[0];
  return { html, head: headTags(path, !!opts.notFound) };
}

/** <head> para a página "casca" (rotas renderizadas só no cliente). */
export function shellHead(): string {
  return [`<title>${esc(getContent().settings.name)}</title>`, `<meta name="description" content="${esc(getContent().settings.description)}" />`].join('\n    ');
}
