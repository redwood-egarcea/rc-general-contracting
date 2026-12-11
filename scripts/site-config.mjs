import { readFileSync } from 'node:fs';
import { parse } from 'jsonc-parser';

export const { vars } = parse(
  readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'),
);
export const site =
  process.env.PUBLIC_SITE_URL ||
  vars.PUBLIC_SITE_URL ||
  'http://localhost:4325';
// An HTTPS preview must not advertise itself as a second public site.
export const indexable =
  site.startsWith('https://') &&
  new URL(site).origin === new URL(vars.PUBLIC_SITE_URL).origin;
