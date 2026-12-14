// @ts-check
import {
  defineConfig,
  passthroughImageService,
  sharpImageService,
} from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import sitemap from '@astrojs/sitemap';
import { indexable, site, vars } from './scripts/site-config.mjs';

const local = ['localhost', '127.0.0.1'].includes(new URL(site).hostname);
const publicVariables = {
  PUBLIC_SITE_URL: site,
  PUBLIC_INDEXABLE: indexable,
  PUBLIC_TURNSTILE_SITE_KEY:
    process.env.PUBLIC_TURNSTILE_SITE_KEY ||
    vars.PUBLIC_TURNSTILE_SITE_KEY ||
    (local ? '1x00000000000000000000AA' : ''),
  PUBLIC_TURNSTILE_REVEAL_SITE_KEY:
    process.env.PUBLIC_TURNSTILE_REVEAL_SITE_KEY ||
    vars.PUBLIC_TURNSTILE_REVEAL_SITE_KEY ||
    (local ? '1x00000000000000000000AA' : ''),
  PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN:
    process.env.PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN ||
    vars.PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN,
};
if (
  !local &&
  [
    publicVariables.PUBLIC_TURNSTILE_SITE_KEY,
    publicVariables.PUBLIC_TURNSTILE_REVEAL_SITE_KEY,
  ].some((key) => !key || /^[123]x0{20}/.test(key))
) {
  throw new Error('Production builds require real Turnstile site keys.');
}
export default defineConfig({
  site,
  // Start a fresh cache path for clients with immutable, unencoded images.
  build: { assets: '_assets' },
  image: {
    service: {
      build: sharpImageService(),
      runtime: passthroughImageService(),
    },
  },
  output: 'static',
  trailingSlash: 'ignore',
  adapter: cloudflare({
    imageService: 'custom',
    prerenderEnvironment: 'node',
  }),
  session: false,
  integrations: [
    sitemap({
      filter: (url) => !/\/(404|admin)(\/|$)/.test(new URL(url).pathname),
    }),
  ],
  vite: {
    build: { assetsInlineLimit: 0 },
    define: Object.fromEntries(
      Object.entries(publicVariables).map(([name, value]) => [
        `import.meta.env.${name}`,
        JSON.stringify(value),
      ]),
    ),
  },
});
