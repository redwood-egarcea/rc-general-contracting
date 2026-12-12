// Check the bytes behind every generated candidate, not just the browser's pick.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import sharp from 'sharp';

const live = process.argv.includes('--live');
const origin = 'https://rcgcinc.ca';
const root = 'dist/client';
const candidates = new Map();
const formats = {
  '.jpg': 'jpeg',
  '.jpeg': 'jpeg',
  '.png': 'png',
  '.avif': 'avif',
  '.webp': 'webp',
};

function add(url, width, mime) {
  assert.ok(url.startsWith('/_assets/'), url);
  const format = formats[extname(url)];
  assert.ok(format, url);
  if (mime) assert.equal(mime, 'image/' + format, url);
  const previous = candidates.get(url);
  if (previous?.width && width) assert.equal(previous.width, width, url);
  candidates.set(url, { width: width ?? previous?.width, format });
}

for (const path of await readdir(root, { recursive: true })) {
  if (path.startsWith('_assets/') && extname(path) in formats) add('/' + path);
  if (!path.endsWith('.html')) continue;
  const html = await readFile(join(root, path), 'utf8');
  for (const [tag] of html.matchAll(/<(?:img|source|link|meta)\b[^>]*>/g)) {
    const attrs = Object.fromEntries(
      Array.from(tag.matchAll(/\s([\w-]+)="([^"]*)"/g), ([, key, value]) => [
        key,
        value,
      ]),
    );
    if (attrs.srcset) {
      for (const item of attrs.srcset.split(',')) {
        const [url, size] = item.trim().split(/\s+/);
        assert.match(size, /^\d+w$/, url);
        add(url, Number.parseInt(size, 10), attrs.type);
      }
    }
    if (tag.startsWith('<img ')) add(attrs.src, Number(attrs.width));
    if (attrs.rel === 'icon' || attrs.rel === 'apple-touch-icon')
      add(attrs.href, Number.parseInt(attrs.sizes, 10), attrs.type);
    if (attrs.property === 'og:image')
      add(new URL(attrs.content).pathname, 1200);
  }
}
assert.ok(candidates.size > 0, 'No image assets found');
for (const [path, { width, format }] of candidates) {
  const bytes = await readFile(join(root, path));
  if (live) {
    const response = await globalThis.fetch(origin + path, {
      redirect: 'error',
      signal: globalThis.AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 200, path);
    assert.equal(
      response.headers.get('content-type')?.split(';')[0],
      'image/' + format,
      path,
    );
    assert.ok(
      bytes.equals(new Uint8Array(await response.arrayBuffer())),
      'Live image differs from build: ' + path,
    );
  }
  const image = sharp(bytes);
  const meta = await image.metadata();
  const type =
    meta.format === 'heif' && meta.compression === 'av1' ? 'avif' : meta.format;
  assert.equal(type, format, path);
  if (width !== undefined) assert.equal(meta.width, width, path);
  await image.raw().toBuffer();
}
process.stdout.write(
  `Verified ${candidates.size} ${live ? 'live' : 'built'} images and their declared formats and widths.\n`,
);
