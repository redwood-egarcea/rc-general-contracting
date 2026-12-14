import { test, expect, type Page } from '@playwright/test';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import urlMap from '../docs/url-map.json' with { type: 'json' };
import site from '../src/content/site.json' with { type: 'json' };
import { isGoogleRating, reviewLabel } from '../src/lib/google-rating';
import googleRating from '../src/content/google-rating.json' with { type: 'json' };
import testimonials from '../src/content/testimonials.json' with { type: 'json' };

const pages = [
  { path: '/', name: 'home', status: 200 },
  { path: '/services/', name: 'services', status: 200 },
  { path: '/service-areas/', name: 'service-areas', status: 200 },
  ...urlMap
    .filter((entry) => entry.new.startsWith('/guides/') && entry.status === 200)
    .map(({ new: path, status }) => ({
      path,
      name: path.split('/').at(-2)!,
      status,
    })),
  { path: '/contact/', name: 'contact', status: 200 },
  { path: '/missing-page/', name: '404', status: 404 },
];

// Deterministic widget lifecycle coverage supplements the real dummy-key checks.
async function stubRevealWidget(page: Page, firstOutcome = 'pass') {
  await page.route(
    'https://challenges.cloudflare.com/turnstile/v0/api.js*',
    (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: `
        const widgets = new Map();
        let nextId = 0;
        let revealAttempt = 0;
        window.turnstile = {
          render(container, options) {
            const id = String(++nextId);
            widgets.set(id, options);
            container.dataset.appearance = options.appearance || 'always';
            return id;
          },
          execute(id) {
            const options = widgets.get(id);
            const attempt = ++revealAttempt;
            const outcome = attempt === 1 ? ${JSON.stringify(firstOutcome)} : 'pass';
            if (outcome === 'stalled') return;
            setTimeout(() => {
              if (outcome === 'pass') {
                options.callback('test-token-' + attempt);
                options.callback('test-token-' + attempt);
                options['expired-callback']();
              } else {
                options[outcome + '-callback']();
                // A late callback from a failed widget must never reveal details.
                options.callback('stale-token');
              }
            }, 30);
          },
          remove(id) { widgets.delete(id); },
          reset() {}
        };
      `,
      }),
  );
}

const syntheticDetails = {
  ok: true,
  email: 'contact@example.test',
  phone: '+1 202 555 0100',
};

test('the mobile menu supports keyboard dismissal and local navigation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/services/');
  const button = page.getByRole('button', { name: 'Menu' });
  const nav = page.locator('#main-nav');
  await expect(nav).toBeHidden();
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(
    nav.getByRole('link', { name: 'Services', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await nav.getByText('Service areas').click();
  await expect(page).toHaveURL(/\/service-areas\/$/);
  await page.locator('.page-index a[href="#saugeen-shores"]').click();
  await expect(page.locator('#saugeen-shores h2')).toBeInViewport();
});

test('the gallery wraps, keeps focus and identifies the rendering separately', async ({
  page,
}) => {
  await page.goto('/');
  const gallery = page.getByRole('group', { name: 'Project gallery' });
  const next = gallery.getByRole('button', { name: 'Next project image' });
  const previous = gallery.getByRole('button', {
    name: 'Previous project image',
  });
  const image = gallery.getByRole('img');
  await expect(image).toHaveAccessibleName(site.images.kitchen);
  await previous.press('Enter');
  await expect(image).toHaveAccessibleName(site.images.rendering);
  await expect(gallery.locator('figcaption:visible')).toContainText(
    'Concept rendering',
  );
  await expect(gallery.locator('figcaption:visible')).not.toContainText(
    'Kincardine',
  );
  await expect(previous).toBeFocused();
  await next.click();
  await expect(image).toHaveAccessibleName(site.images.kitchen);
  await next.press('Space');
  await expect(image).toHaveAccessibleName(site.images.framing);
  await expect(next).toBeFocused();
});

test('mobile navigation and the featured photograph work without scripts', async ({
  browser,
}) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 360, height: 800 },
  });
  await page.goto('/');
  await expect(page.locator('.menu-toggle, .gallery-controls')).toHaveCount(2);
  await expect(
    page.locator('header button:visible, .gallery-controls:visible'),
  ).toHaveCount(0);
  await expect(page.locator('.project-gallery img:visible')).toHaveAttribute(
    'alt',
    site.images.kitchen,
  );
  await page.locator('header a[href="/#reviews"]').click();
  await expect(page.locator('#reviews-heading')).toBeInViewport();
  await page.close();
});

test('initial verification reveals both details without a click or focus change', async ({
  page,
}) => {
  // This uses Cloudflare's real pass widget and the server's siteverify path.
  let requests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/contact') requests++;
  });
  await page.goto('/contact/');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await skip.focus();
  const section = page.locator('[data-contact-reveal]');
  await expect(section.locator('[data-reveal-retry]')).toBeHidden();
  await expect(
    section.getByRole('link', { name: syntheticDetails.email }),
  ).toHaveAttribute('href', 'mailto:contact@example.test', { timeout: 30_000 });
  await expect(
    section.getByRole('link', { name: syntheticDetails.phone }),
  ).toHaveAttribute('href', 'tel:+12025550100');
  await expect(section.locator('[data-reveal-retry]')).toBeHidden();
  await expect(section.locator('[data-reveal-widget]')).toBeHidden();
  await expect(skip).toBeFocused();
  expect(requests).toBe(1);
});

for (const outcome of [
  'error',
  'expired',
  'timeout',
  'unsupported',
  'stalled',
]) {
  test(`passive ${outcome} offers a keyboard retry and consumes one fresh token`, async ({
    page,
  }) => {
    await stubRevealWidget(page, outcome);
    const tokens: string[] = [];
    await page.route('**/api/contact', (route) => {
      tokens.push(route.request().postDataJSON().token);
      return route.fulfill({ json: syntheticDetails });
    });
    if (outcome === 'stalled') await page.clock.install();
    await page.goto('/contact/');
    const section = page.locator('[data-contact-reveal]');
    const retry = section.getByRole('button', {
      name: 'Verify with Cloudflare Turnstile',
    });
    if (outcome === 'stalled') {
      await expect(section.locator('[data-reveal-widget]')).toHaveAttribute(
        'data-appearance',
        'interaction-only',
      );
      await page.clock.fastForward(31_000);
    }
    await expect(retry).toBeVisible();
    await expect(section.locator('[data-contact-details]')).toBeHidden();
    expect(tokens).toEqual([]);
    await retry.focus();
    await retry.press('Enter');
    const email = section.getByRole('link', { name: syntheticDetails.email });
    await expect(email).toBeVisible();
    await expect(
      section.getByRole('link', { name: syntheticDetails.phone }),
    ).toBeVisible();
    await expect(retry).toBeHidden();
    await expect(email).toBeFocused();
    await expect(section.locator('[data-reveal-widget]')).toHaveAttribute(
      'data-appearance',
      'always',
    );
    expect(tokens).toEqual(['test-token-2']);
  });
}

test('server rejection exposes no contacts and retry uses a new token', async ({
  page,
}) => {
  await stubRevealWidget(page);
  const tokens: string[] = [];
  await page.route('**/api/contact', (route) => {
    tokens.push(route.request().postDataJSON().token);
    return route.fulfill(
      tokens.length === 1
        ? {
            status: 400,
            json: {
              ok: false,
              message:
                'Verification expired or was already used. Please verify again and retry.',
            },
          }
        : { json: syntheticDetails },
    );
  });
  await page.goto('/contact/');
  const section = page.locator('[data-contact-reveal]');
  await expect(section.locator('[data-status]')).toContainText(
    'Verification expired',
  );
  await expect(section.locator('[data-contact-details]')).toBeHidden();
  await section
    .getByRole('button', { name: 'Verify with Cloudflare Turnstile' })
    .click();
  await expect(
    section.getByRole('link', { name: syntheticDetails.email }),
  ).toBeVisible();
  expect(tokens).toEqual(['test-token-1', 'test-token-2']);
});

test('a blocked widget script offers retry without exposing contact details', async ({
  page,
}) => {
  await page.route(
    'https://challenges.cloudflare.com/turnstile/v0/api.js*',
    (route) => route.abort(),
  );
  await page.goto('/#contact');
  const section = page.locator('[data-contact-reveal]');
  await expect(section.locator('[data-reveal-retry]')).toBeVisible();
  await expect(section.locator('[data-status]')).toContainText(
    'Verification could not connect',
  );
  await expect(section.locator('[data-contact-details]')).toBeHidden();
});

test('a contact API network failure preserves the manual retry', async ({
  page,
}) => {
  await stubRevealWidget(page);
  await page.route('**/api/contact', (route) => route.abort());
  await page.goto('/#contact');
  const section = page.locator('[data-contact-reveal]');
  await expect(section.locator('[data-reveal-retry]')).toBeVisible();
  await expect(section.locator('[data-status]')).toContainText(
    'We could not load our contact details',
  );
  await expect(section.locator('[data-contact-details]')).toBeHidden();
});

test('every URL resolves with its expected status', async ({ request }) => {
  for (const entry of urlMap) {
    const response = await request.get(entry.old || entry.new, {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(entry.status);
    if (entry.status === 301)
      expect(response.headers().location).toContain(entry.new);
  }
});

test('the homepage links to the Kincardine Google reviews without JavaScript', async ({
  browser,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  const response = await page.goto('/#reviews');
  expect(response?.headers()['content-security-policy']).not.toContain(
    'google.com/maps/embed',
  );
  const section = page.getByRole('region', { name: 'What our clients say' });
  const { googleBusiness } = site;
  const link = section.getByRole('link', {
    name: googleRating.reviewCount
      ? `${googleRating.rating.toFixed(1)} out of 5 stars. ${reviewLabel(googleRating.reviewCount)}`
      : '— No Google reviews yet. View on Google',
  });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', googleBusiness.reviewsUrl);
  await expect(section.locator('iframe')).toHaveCount(0);
  await expect(link.locator('.review-stars svg')).toHaveCount(5);
  await expect(
    link.locator('.review-stars svg[fill="currentColor"]'),
  ).toHaveCount(Math.round(googleRating.rating));
  for (const width of [320, 360, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    const bounds = await link.boundingBox();
    expect(bounds).toBeTruthy();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
  }
  const destination = new URL(googleBusiness.reviewsUrl);
  expect(destination.origin).toBe('https://www.google.com');
  expect(destination.pathname).toContain('/maps/place/RC+General+Contracting/');
  expect(destination.pathname).toContain(':0x2631f73b223ebb0!');
  expect(destination.pathname).toContain('!9m1!1b1!');
  await expect(section.locator('blockquote')).toHaveText(
    testimonials.map(({ quote }) => quote),
  );
  await expect(section).not.toContainText('previous website');
  const business = JSON.parse(
    await page.locator('script[type="application/ld+json"]').innerText(),
  );
  expect(business.sameAs).toContain(
    'https://www.google.com/maps?cid=172015792540609456',
  );
  expect(business).not.toHaveProperty('aggregateRating');
  await page.close();
});

test('the rating record must identify the right listing and contain valid figures', () => {
  for (const bad of [
    null,
    { profileId: 'wrong' },
    { rating: 5.1 },
    { reviewCount: -1 },
    { reviewCount: 2.5 },
    { rating: 0, reviewCount: 1 },
    { rating: 4, reviewCount: 0 },
    { checkedOn: 'bogus' },
    { checkedOn: '2200-01-01' },
  ]) {
    expect(
      isGoogleRating(bad === null ? null : { ...googleRating, ...bad }),
    ).toBe(false);
  }
  expect(isGoogleRating({ ...googleRating, rating: 0, reviewCount: 0 })).toBe(
    true,
  );
  expect(
    isGoogleRating({ ...googleRating, rating: 4.7, reviewCount: 39 }),
  ).toBe(true);
});

test('the star summary refreshes both figures without loading Google Maps', async ({
  page,
}) => {
  const checkedOn = new Date().toISOString().slice(0, 10);
  await page.route('**/api/google-rating', (route) =>
    route.fulfill({
      json: { ...googleRating, rating: 4, reviewCount: 1, checkedOn },
    }),
  );
  await page.goto('/#reviews');
  const link = page.locator('#reviews .google-reviews');
  await expect(link).toHaveAccessibleName(
    '4.0 out of 5 stars. Read 1 Google review',
  );
  await expect(
    link.locator('.review-stars svg[fill="currentColor"]'),
  ).toHaveCount(4);
  await expect(page.locator('.rating-date time')).toHaveAttribute(
    'datetime',
    checkedOn,
  );
  await expect(page.locator('#reviews iframe')).toHaveCount(0);
});

test('an invalid listing or an unavailable feed preserves the verified summary', async ({
  page,
}) => {
  for (const status of [200, 503]) {
    await page.route('**/api/google-rating', (route) =>
      route.fulfill({
        status,
        json: {
          ...googleRating,
          profileId: 'wrong',
          rating: 1,
          reviewCount: 2,
        },
      }),
    );
    await Promise.all([
      page.waitForResponse('**/api/google-rating'),
      page.goto(`/?case=${status}#reviews`),
    ]);
    await expect(page.locator('#reviews [data-score]')).toHaveText(
      googleRating.reviewCount ? googleRating.rating.toFixed(1) : '—',
    );
    await expect(page.locator('#reviews [data-review-label]')).toContainText(
      reviewLabel(googleRating.reviewCount),
    );
    await page.unroute('**/api/google-rating');
  }
});

test('the Saugeen Shores guide works from the menu and local area without scripts', async ({
  browser,
}) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    reducedMotion: 'reduce',
    viewport: { width: 360, height: 800 },
  });
  const title = 'Saugeen Shores Community Improvement Plan';
  const path = '/guides/saugeen-shores-community-improvement-plan/';
  await page.goto('/');
  await page.locator('#main-nav').getByRole('link', { name: 'Guides' }).click();
  await page.getByRole('link', { name: title }).click();
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  const table = page.getByRole('table', {
    name: 'Maximum ARU grant per property',
  });
  await expect(table.getByRole('row')).toHaveCount(4);
  await expect(table.getByRole('row').nth(2)).toHaveText(
    /2\s*\$7,500\s*\$15,000/,
  );
  await page
    .getByRole('navigation', { name: 'In this guide' })
    .getByRole('link', { name: 'Costs to check on site' })
    .click();
  await expect(page.locator('#costs-to-check-on-site')).toBeInViewport();
  await expect(
    page.getByRole('link', { name: /Intent to Apply/ }),
  ).toHaveAttribute('href', 'https://www.saugeenshores.ca/HousingITA');
  await expect(
    page.getByRole('link', { name: /current intake/i }),
  ).toHaveAttribute(
    'href',
    /^https:\/\/www\.saugeenshores\.ca\/.*\/community-improvement-plan\/$/,
  );
  await page.goto('/service-areas/#saugeen-shores');
  await page.locator(`#saugeen-shores a[href="${path}"]`).click();
  await expect(page).toHaveURL(path);
  await page.close();
});

test('public pages expose the same Ontario coverage without JavaScript', async ({
  browser,
}) => {
  const expectedAreas = [
    'Huron County',
    'Inverhuron',
    'Kincardine',
    'Paisley',
    'Point Clark',
    'Port Elgin',
    'Ripley',
    'Saugeen Shores',
    'Southampton',
    'Tiverton',
  ];
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const guide = await context.newPage();
  await guide.goto('/service-areas/');
  for (const { path, status } of pages) {
    await page.goto(path);
    const schema = page.locator('script[type="application/ld+json"]');
    if (status === 404) {
      await expect(schema).toHaveCount(0);
      await expect(page.locator('meta[name=robots]')).toHaveAttribute(
        'content',
        /noindex/,
      );
      continue;
    }
    const entries = (await schema.allTextContents()).map((json) =>
      JSON.parse(json),
    );
    const business = entries.find(
      (item) => item['@type'] === 'GeneralContractor',
    );
    if (path.startsWith('/guides/') && path !== '/guides/') {
      const article = entries.find((item) => item['@type'] === 'Article');
      expect(article.headline).toBe(await page.locator('h1').innerText());
      expect(article.datePublished).toBe(
        await page.locator('time').getAttribute('datetime'),
      );
      expect(article.author['@id']).toBe(business['@id']);
    }
    expect(business['@type']).toBe('GeneralContractor');
    expect(
      business.areaServed.map((area: { name: string }) => area.name).sort(),
    ).toEqual(expectedAreas);
    expect(business).not.toHaveProperty('telephone');
    expect(business).not.toHaveProperty('email');
    const coverage = page.locator(
      path === '/service-areas/' ? '.area-guide h2' : '.area-summary a',
    );
    const headings = await coverage.allInnerTexts();
    for (const name of expectedAreas)
      expect(headings.join(' ')).toContain(name);
    for (const area of business.areaServed) {
      expect(area.containedInPlace.name).toBe('Ontario');
      expect(area.containedInPlace.containedInPlace.name).toBe('Canada');
      if (area.name === 'Huron County')
        expect(area['@type']).toBe('AdministrativeArea');
    }
    if (path === '/service-areas/') continue;
    for (const link of await coverage.all()) {
      const href = (await link.getAttribute('href')) ?? '';
      expect(href).toMatch(/^\/service-areas\/#[a-z-]+$/);
      const section = guide.locator(new URL(href, guide.url()).hash);
      await expect(section.locator('h2')).toHaveText(await link.innerText());
      await expect(section.locator('a[rel=external]')).toHaveAttribute(
        'href',
        /^https:\/\//,
      );
    }
  }
  await context.close();
});

test('sitemap and search snippets match the canonical pages', async ({
  page,
  request,
}) => {
  const origin = process.env.PUBLIC_SITE_URL || 'http://localhost:8797';
  const contentPages = pages.filter(({ status }) => status === 200);
  const titles = new Set();
  const descriptions = new Set();
  const production = new URL(origin).origin === 'https://rcgcinc.ca';
  const robots = await (await request.get('/robots.txt')).text();
  if (production) {
    expect(robots).toContain('Sitemap: https://rcgcinc.ca/sitemap-index.xml');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).not.toMatch(/^Disallow: \/$/m);
  } else {
    expect(robots).not.toContain('Sitemap:');
  }
  const index = await request.get('/sitemap-index.xml');
  expect(await index.text()).toContain(new URL('/sitemap-0.xml', origin).href);
  const sitemap = await request.get('/sitemap-0.xml');
  const urls = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => match[1],
  );
  expect(urls.sort()).toEqual(
    contentPages.map(({ path }) => new URL(path, origin).href).sort(),
  );
  for (const { path } of contentPages) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const url = new URL(path, origin).href;
    const directives = page.locator('meta[name=robots]');
    if (production) await expect(directives).toHaveCount(0);
    else await expect(directives).toHaveAttribute('content', /noindex/);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      url,
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      url,
    );
    const title = await page.title();
    const description =
      (await page.locator('meta[name=description]').getAttribute('content')) ??
      '';
    expect(title).toBeTruthy();
    expect(description).toBeTruthy();
    expect(description.length).toBeLessThan(155);
    titles.add(title);
    descriptions.add(description);
  }
  expect(titles.size).toBe(contentPages.length);
  expect(descriptions.size).toBe(contentPages.length);
});

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [360, 768, 1024, 1440, 1920]) {
    test(`${colorScheme} layouts at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 800 : 1000 });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (event) => {
        if (event.type() === 'error') errors.push(event.text());
      });
      for (const entry of pages) {
        const response = await page.goto(entry.path);
        expect(response?.status()).toBe(entry.status);
        await page.evaluate(async () => {
          await document.fonts.ready;
          for (const img of document.images) {
            img.loading = 'eager';
          }
          await Promise.all(
            [...document.images].map((img) => img.decode().catch(() => {})),
          );
        });
        await expect(page.locator('h1')).toHaveCount(1);
        const navRows = await page
          .locator('#main-nav a')
          .evaluateAll(
            (links) =>
              new Set(links.map((link) => link.getBoundingClientRect().top))
                .size,
          );
        expect(navRows).toBe(1);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(await page.locator('img:not([alt])').count()).toBe(0);
        expect(
          await page
            .locator('img')
            .evaluateAll((images) =>
              images.every((img) => img.complete && img.naturalWidth > 0),
            ),
        ).toBe(true);
        const badTargets = await page
          .locator('button:visible, nav a:visible, .button:visible')
          .evaluateAll((elements) =>
            elements
              .filter((element) => {
                const rect = element.getBoundingClientRect();
                return rect.width < 43 || rect.height < 43;
              })
              .map((element) => element.textContent),
          );
        expect(badTargets).toEqual([]);
        if (process.env.CAPTURE_SCREENSHOTS) {
          await mkdir('docs/screenshots/new', { recursive: true });
          await page.screenshot({
            path: `docs/screenshots/new/${entry.name}-${colorScheme}-${width}.png`,
            fullPage: true,
          });
        }
      }
      expect(
        errors.filter((message) => !message.includes('404 (Not Found)')),
      ).toEqual([]);
    });
  }
}

test('contact reveal verifies a dummy token and returns one synthetic detail with no-store', async ({
  request,
}) => {
  for (const kind of ['email', 'phone']) {
    const response = await request.post('/api/contact', {
      headers: { Origin: 'http://localhost:8797' },
      data: { kind, token: 'XXXX.DUMMY.TOKEN.XXXX' },
    });
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toBe('no-store');
    const body = await response.json();
    expect(body.value).toBe(
      kind === 'email' ? 'contact@example.test' : '+1 202 555 0100',
    );
    expect(JSON.stringify(body)).not.toContain(
      kind === 'email' ? '+1 202 555 0100' : 'contact@example.test',
    );
  }
});

test('one verified request returns both synthetic contacts with no-store', async ({
  request,
}) => {
  const response = await request.post('/api/contact', {
    headers: { Origin: 'http://localhost:8797' },
    data: { token: 'XXXX.DUMMY.TOKEN.XXXX' },
  });
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toBe('no-store');
  expect(await response.json()).toEqual(syntheticDetails);
});

test('API rejects missing tokens, honeypots and unexpected content types', async ({
  request,
}) => {
  const headers = { Origin: 'http://localhost:8797' };
  const missing = await request.post('/api/contact', {
    headers,
    data: { kind: 'email' },
  });
  expect(missing.status()).toBe(400);
  const honey = await request.post('/api/submit', {
    headers,
    data: {
      name: 'Example',
      email: 'visitor@example.test',
      message: 'Test',
      website: 'spam',
      token: 'XXXX.DUMMY.TOKEN.XXXX',
    },
  });
  expect(honey.status()).toBe(400);
  const type = await request.post('/api/contact', {
    headers: { ...headers, 'Content-Type': 'text/plain' },
    data: '{}',
  });
  expect(type.status()).toBe(415);
});

test('visitors can reach direct contact and social links without a dead form', async ({
  page,
}) => {
  await stubRevealWidget(page);
  await page.route('**/api/contact', (route) =>
    route.fulfill({ json: syntheticDetails }),
  );
  await page.goto('/contact/');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await expect(page.locator('form, [data-form-widget]')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('cannot send messages');
  await expect(page.locator('main a[href^="tel:"]')).toBeVisible();
  await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();
  await expect(
    page.locator('[data-contact-reveal] [role=status]'),
  ).toHaveAttribute('aria-live', 'polite');
});

test('no-JavaScript visitors have working social fallbacks on both pages', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['/', '/contact/']) {
    await page.goto(path);
    await expect(page.locator('noscript').first()).toBeVisible();
    await expect(page.locator('#contact-alternatives a')).toHaveCount(2);
    for (const { label, href } of site.socials)
      await expect(
        page
          .locator('#contact-alternatives')
          .getByRole('link', { name: label }),
      ).toHaveAttribute('href', href);
    await expect(page.locator('main form')).toHaveCount(0);
  }
  await context.close();
});

test('all local answers and project links resolve without scripts', async ({
  browser,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  const targets = new Map<string, string[]>();
  const links: string[] = [];
  for (const { path } of pages) {
    await page.goto(path);
    targets.set(
      path,
      await page
        .locator('[id]')
        .evaluateAll((nodes) => nodes.map((node) => node.id)),
    );
    const hrefs = await page
      .locator('a[href]')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')!));
    links.push(
      ...hrefs
        .filter((h) => h.startsWith('#') || h.startsWith('/'))
        .map((h) => new URL(h, page.url()).href),
    );
    if (path === '/services/') {
      await expect(page.locator('#kincardine-kitchen img')).toHaveAttribute(
        'alt',
        /Kincardine/,
      );
      await expect(page.locator('.service-list article h4')).toHaveCount(3);
      await expect(page.locator('#kincardine-kitchen a')).toHaveAttribute(
        'href',
        '/service-areas/#kincardine',
      );
    }
    if (path === '/service-areas/') {
      await expect(page.locator('.area-guide h3')).toHaveCount(5);
      for (const group of site.areas.groups)
        await expect(
          page.locator(
            '#' + group.id + ' a[href="/services/#' + group.service + '"]',
          ),
        ).toHaveCount(1);
    }
  }
  for (const link of links) {
    const { pathname, hash } = new URL(link);
    if (pathname.startsWith('/_assets/')) {
      const asset = await page.request.get(link);
      expect(asset.status()).toBe(200);
      expect(asset.headers()['content-type']).toMatch(/^image\//);
      continue;
    }
    expect(targets.has(pathname), link).toBe(true);
    if (hash) expect(targets.get(pathname), link).toContain(hash.slice(1));
  }
  await page.close();
});

test('error aliases send a real 404 and the branded error page', async ({
  request,
}) => {
  for (const path of ['/404', '/404/', '/404.html', '/unknown-rcgc-page/']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(404);
    expect(await response.text()).toContain('noindex');
    expect(response.headers()['content-security-policy']).toContain(
      "default-src 'self'",
    );
  }
});

test('synthetic contact secrets are absent from all built files', async () => {
  async function scan(directory: string): Promise<void> {
    for (const item of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, item.name);
      if (item.isDirectory()) await scan(path);
      else {
        const content = await readFile(path, 'utf8');
        for (const value of [
          'contact@example.test',
          '+1 202 555 0100',
          'delivery@example.test',
        ])
          expect(content, path).not.toContain(value);
      }
    }
  }
  await scan('dist');
});

test('capture the approved comp viewport', async ({ page }) => {
  test.skip(!process.env.CAPTURE_SCREENSHOTS, 'Review evidence only');
  await page.setViewportSize({ width: 1505, height: 1045 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await document.querySelector<HTMLImageElement>('main img')?.decode();
  });
  await mkdir('.impeccable/review', { recursive: true });
  await page.screenshot({ path: '.impeccable/review/desktop.png' });
});
