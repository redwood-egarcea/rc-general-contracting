import { readFile, writeFile } from 'node:fs/promises';
import { indexable, site } from './site-config.mjs';

const map = JSON.parse(
  await readFile(new URL('../docs/url-map.json', import.meta.url), 'utf8'),
);
const redirects = map
  .filter((entry) => entry.status === 301)
  .map((entry) => `${entry.old} ${entry.new} 301`)
  .join('\n');
await writeFile(
  new URL('../public/_redirects', import.meta.url),
  `# Generated from docs/url-map.json\n${redirects}\n`,
);
let rules = 'Disallow: /';
if (indexable) {
  rules = `Allow: /\nDisallow: /api/\nSitemap: ${new URL('/sitemap-index.xml', site).href}`;
} else if (site.startsWith('https://')) {
  // Crawlers need access to see noindex on hosted previews.
  rules = 'Disallow: /api/';
}
await writeFile(
  new URL('../public/robots.txt', import.meta.url),
  `User-agent: *\n${rules}\n`,
);
