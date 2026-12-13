// Splits a page from templates/*.html into the parts a Next.js page renders.
// The templates stay plain HTML so the existing markup, CSS, JS and scripts/cellcom-i18n.py keep working.
import fs from 'node:fs';
import path from 'node:path';

const between = (s, open, close) => {
  const a = s.indexOf(open), b = s.lastIndexOf(close);
  if (a < 0 || b < 0) throw new Error(`template is missing ${open} or ${close}`);
  return s.slice(s.indexOf('>', a) + 1, b);
};

const attrs = (tag) => Object.fromEntries(
  [...tag.matchAll(/([\w:-]+)(?:\s*=\s*"([^"]*)")?/g)].slice(1).map(([, k, v]) => [k, v ?? ''])
);

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;

export function parseTemplate(html) {
  const head = between(html, '<head', '</head>');
  const body = between(html, '<body', '</body>');
  const meta = (name) => head.match(new RegExp(`<meta name="${name}" content="([^"]*)"`))?.[1];
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map((m) => attrs(m[0]));

  return {
    title: head.match(/<title>([^<]*)<\/title>/)?.[1] ?? '',
    description: meta('description'),
    themeColor: meta('theme-color'),
    viewportFit: /viewport-fit=cover/.test(meta('viewport') ?? '') ? 'cover' : undefined,
    stylesheets: links.filter((l) => l.rel === 'stylesheet').map((l) => l.href),
    preconnects: links.filter((l) => l.rel === 'preconnect').map((l) => l.href),
    alternates: Object.fromEntries(links.filter((l) => l.rel === 'alternate' && l.hreflang).map((l) => [l.hreflang, l.href])),
    css: [...head.matchAll(/<style>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n'),
    noscript: [...head.matchAll(/<noscript>([\s\S]*?)<\/noscript>/gi)].map((m) => m[1]).join(''),
    // head scripts (Meta Pixel) first, then body scripts, in document order
    scripts: [...head.matchAll(SCRIPT), ...body.matchAll(SCRIPT)].map((m) => ({ attrs: attrs(`<script ${m[1]}>`), code: m[2] })),
    markup: body.replace(SCRIPT, ''),
  };
}

export function loadTemplate(name) {
  return parseTemplate(fs.readFileSync(path.join(process.cwd(), 'templates', `${name}.html`), 'utf8'));
}

export function templateMetadata(name) {
  const t = loadTemplate(name);
  return {
    metadata: {
      // share previews need absolute image URLs; the images are served from every domain of this project
      metadataBase: new URL('https://zolzolzol-landing.vercel.app'),
      title: t.title,
      description: t.description,
      openGraph: { title: t.title, description: t.description, type: 'website', images: [{ url: `/og/${name}.png?v=2`, width: 1200, height: 630 }] },
      twitter: { card: 'summary_large_image' },
      alternates: Object.keys(t.alternates).length ? { languages: t.alternates } : undefined,
    },
    viewport: { width: 'device-width', initialScale: 1, viewportFit: t.viewportFit, themeColor: t.themeColor },
  };
}
