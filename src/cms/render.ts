import { session } from './auth';
import { store } from './store';
import {
  escape as esc,
  guidePath,
  type Summary,
  type Compiled,
} from './content';
import { builtIn } from './catalog';
import { site, siteUrl } from '../lib/site';

const dateLabel = (date: string) =>
  new Date(date).toLocaleDateString('en-CA', {
    dateStyle: 'long',
    timeZone: 'UTC',
  });
const arrow =
  '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';

function cards(rewrite: HTMLRewriter, guides: Summary[]) {
  let additions = '';
  for (const g of guides.sort(
    (a, b) =>
      b.date.localeCompare(a.date) || b.updated.localeCompare(a.updated),
  )) {
    const id = g.path.split('/')[2];
    const image = g.cover
      ? `<img src="${g.cover}" alt="${esc(g.alt)}" loading="lazy">`
      : '';
    const details = `<div><p><time datetime="${g.date}">${dateLabel(g.date)}</time></p>
      <h2 id="${id}">${esc(g.heading)}</h2><p>${esc(g.description)}</p>
      <a href="${g.path}" class="text-link" aria-label="Read the guide. ${esc(g.heading)}">Read the guide ${arrow}</a></div>`;
    if (builtIn.includes(g.path)) {
      const selector = `article[data-guide="${g.path}"]`;
      rewrite.on(selector + ' > div', {
        element: (el) => void el.replace(details, { html: true }),
      });
      if (image)
        rewrite.on(selector + ' picture', {
          element: (el) => void el.replace(image, { html: true }),
        });
    } else {
      additions += `<article class="split">${image || `<h3>${esc(g.topic)}</h3>`}${details}</article>`;
    }
  }
  if (additions)
    rewrite.on('.guide-list', {
      element: (el) => void el.prepend(additions, { html: true }),
    });
}
function replaceContent(
  rewrite: HTMLRewriter,
  value: Compiled,
  headers: Headers,
) {
  const { data: g, headings, html } = value;
  const text = (selector: string, str: string) =>
    rewrite.on(selector, {
      element(el) {
        el.setInnerContent(esc(str), { html: true });
      },
    });
  const attribute = (selector: string, attr: string, str: string) =>
    rewrite.on(selector, {
      element(el) {
        el.setAttribute(attr, esc(str));
      },
    });
  const meta = (name: string, str: string) =>
    attribute(`meta[property="${name}"],meta[name="${name}"]`, 'content', str);
  text('main h1', g.heading);
  text('title', g.title);
  for (const name of ['og:title', 'twitter:title']) meta(name, g.title);
  for (const name of ['description', 'og:description', 'twitter:description'])
    meta(name, g.description);
  if (!guidePath.test(g.path)) {
    rewrite.on('[data-copy]', {
      element(el) {
        const key = el.getAttribute('data-copy')!;
        if (Object.hasOwn(html, key)) el.replace(html[key], { html: true });
      },
    });
    return;
  }
  const canonical = new URL(g.path, siteUrl).href;
  attribute('link[rel="canonical"]', 'href', canonical);
  attribute('.byline a[rel="bookmark"]', 'href', canonical);
  meta('og:url', canonical);
  meta('article:published_time', g.date);
  text('.breadcrumb li[aria-current]', g.topic);
  text('[data-guide-intro]', g.intro);
  text('.byline time', dateLabel(g.date));
  attribute('.byline time', 'datetime', g.date);
  if (g.cover) {
    for (const name of ['og:image', 'twitter:image']) {
      meta(name, new URL(g.cover, siteUrl).href);
      meta(name + ':alt', g.alt);
    }
  }
  const nonce = crypto.randomUUID();
  const policy = headers.get('Content-Security-Policy');
  if (policy)
    headers.set(
      'Content-Security-Policy',
      policy.replace("script-src 'self'", `script-src 'self' 'nonce-${nonce}'`),
    );
  rewrite.on('script[data-article]', {
    element(el) {
      el.setAttribute('nonce', nonce);
      el.setInnerContent(
        JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: g.heading,
          description: g.description,
          datePublished: g.date,
          mainEntityOfPage: canonical,
          author: {
            '@id': new URL('/#organization', siteUrl).href,
            '@type': 'Organization',
            name: site.name,
            url: siteUrl,
          },
          image: g.cover ? new URL(g.cover, siteUrl).href : undefined,
        }).replaceAll('<', '\\u003c'),
        { html: true },
      );
    },
  });
  rewrite.on('.page-index', {
    element(el) {
      if (!headings.length) {
        el.remove();
        return;
      }
      el.setInnerContent(
        '<p>In this guide</p>' +
          headings
            .map(
              (h) =>
                `<a class="row-link" href="#${h.id}">${esc(h.text)}${arrow}</a>`,
            )
            .join(''),
        { html: true },
      );
    },
  });
  rewrite.on('.prose', {
    element(el) {
      if (!headings.length) el.setAttribute('class', 'prose solo-article');
      el.setInnerContent(html.Article, { html: true });
    },
  });
}

export async function publicPage(request: Request, env: Env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const preview = url.searchParams.has('preview');
  const db = store(env);
  const index = path === '/guides/';
  const sitemap = path === '/sitemap-0.xml';
  const guide = guidePath.test(path);
  const admin = !!(await session(request, env));
  if (preview && !admin)
    return new Response('Sign in to preview.', {
      status: 401,
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
    });
  const [record, entries] = await Promise.all([
    sitemap ? null : db.read(path, preview),
    index || sitemap ? db.listings() : [],
  ]).catch((error: unknown) => {
    // Preserve the built-in site if content storage is temporarily unavailable.
    // Never substitute public content for a private preview.
    if (preview || admin || (guide && !builtIn.includes(path))) throw error;
    console.error('Content storage unavailable. Using the built-in page.');
    return [null, []] as [null, Summary[]];
  });
  const content = record ? (JSON.parse(record) as Compiled) : null;
  const custom = guide && !builtIn.includes(path);
  if (custom && !content) {
    const response = await env.ASSETS.fetch(new URL('/404', url));
    return new Response(request.method === 'HEAD' ? null : response.body, {
      status: 404,
      headers: response.headers,
    });
  }
  const base = await env.ASSETS.fetch(new URL(custom ? builtIn[0] : path, url));
  const headers = new Headers(base.headers);
  headers.delete('etag');
  headers.delete('last-modified');
  headers.delete('content-length');
  headers.set(
    'Cache-Control',
    admin || preview
      ? 'private, no-store'
      : 'public, max-age=0, must-revalidate',
  );
  headers.append('Vary', 'Cookie');
  if (preview) headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (request.method === 'HEAD')
    return new Response(null, { status: base.status, headers });
  if (sitemap) {
    const extra = entries
      .filter((g) => !builtIn.includes(g.path))
      .map((g) => `<url><loc>${new URL(g.path, siteUrl).href}</loc></url>`)
      .join('');
    return new Response(
      (await base.text()).replace('</urlset>', extra + '</urlset>'),
      { headers },
    );
  }
  if (!content && !entries.length && !admin)
    return new Response(base.body, { status: base.status, headers });
  const rewrite = new HTMLRewriter();
  if (index) cards(rewrite, entries);
  if (content) replaceContent(rewrite, content, headers);
  if (admin)
    rewrite.on('body', {
      element(el) {
        el.prepend(
          `<div class="admin-bar"><a href="/admin/">Dashboard</a>${preview ? '<strong>Private preview</strong>' : ''}<a href="/admin/?edit=${encodeURIComponent(path)}">Edit page</a></div>`,
          { html: true },
        );
      },
    });
  return rewrite.transform(
    new Response(base.body, { status: base.status, headers }),
  );
}
