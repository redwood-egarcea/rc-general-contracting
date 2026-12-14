import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
const post = '/guides/saugeen-shores-community-improvement-plan/';
const origin = 'http://localhost:8798';
const headers = { Origin: origin };
const password = async () =>
  (await readFile('.wrangler/admin-tests/admin-password.txt', 'utf8')).trim();
async function login(page: Page) {
  await page.goto('/admin/');
  await page.fill('#password', await password());
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#posts a').first()).toBeVisible();
}
test('private controls, authentication, origin and logout', async ({
  page,
  request,
}) => {
  const response = await page.goto('/admin/');
  expect(response?.headers()['cache-control']).toContain('no-store');
  expect(response?.headers()['x-robots-tag']).toContain('noindex');
  await expect(page.locator('#editor,#dashboard')).toHaveCount(0);
  await expect(page.locator('.brand img')).toHaveJSProperty('complete', true);
  expect(
    await page
      .locator('.brand img')
      .evaluate((el: HTMLImageElement) => el.naturalWidth),
  ).toBeGreaterThan(0);
  expect(await (await request.get('/sitemap-0.xml')).text()).not.toContain(
    '/admin/',
  );
  expect((await request.get('/admin/api/list')).status()).toBe(401);
  expect(
    (await request.post('/admin/api/publish', { headers, data: {} })).status(),
  ).toBe(401);
  expect(
    (
      await request.post('/admin/api/login', {
        headers,
        data: { password: 'incorrect' },
      })
    ).status(),
  ).toBe(401);
  expect((await request.get(post + '?preview=1')).status()).toBe(401);
  await login(page);
  const cookie = (await page.context().cookies()).find(
    (c) => c.name === 'rc-admin-local',
  )!;
  expect(cookie.httpOnly).toBe(true);
  expect(cookie.sameSite).toBe('Strict');
  expect(
    (
      await page.request.post('/admin/api/publish', {
        headers: { Origin: 'https://other.invalid' },
        data: {},
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await page.request.post('/admin/api/image', {
        headers,
        data: { webp: 'YWJj' },
      })
    ).status(),
  ).toBe(400);
  await page.goto(post);
  await page.getByRole('link', { name: 'Edit page' }).click();
  await expect(page.locator('.ProseMirror table')).toHaveCount(1);
  await page.click('#logout');
  await expect(page.locator('#login')).toBeVisible();
  expect(
    (
      await request.get('/admin/api/list', {
        headers: { Cookie: cookie.name + '=' + cookie.value },
      })
    ).status(),
  ).toBe(401);
  await page.goto(post);
  await expect(page.locator('.admin-bar')).toHaveCount(0);
});

test('existing guide keeps its table, links, index and dates through preview and publish', async ({
  page,
  request,
}) => {
  await login(page);
  await page.locator('#posts a').first().click();
  await expect(page.locator('.ProseMirror table')).toHaveCount(1);
  await page.fill('#heading', 'Housing & construction');
  await page.fill('#intro', 'New introduction for testing.');
  await page.click('[data-action=draft]');
  await expect(page.locator('#status')).toContainText('Draft saved');
  await page.reload();
  await expect(page.locator('#heading')).toHaveValue('Housing & construction');
  const preview = page.waitForEvent('popup');
  await page.click('[data-action=preview]');
  const draft = await preview;
  await expect(draft.locator('h1')).toHaveText('Housing & construction');
  await expect(draft.getByText('Private preview')).toBeVisible();
  const privatePage = await page.request.get(post + '?preview=1');
  expect(privatePage.headers()['cache-control']).toContain('no-store');
  expect(privatePage.headers()['x-robots-tag']).toContain('noindex');
  await expect(draft.locator('table caption')).toHaveText(
    'Maximum ARU grant per property',
  );
  await expect(draft.locator('th[scope=row]')).toHaveCount(3);
  await expect(draft.locator('.page-index a')).toHaveCount(4);
  await expect(
    draft.locator('a[href="https://www.saugeenshores.ca/HousingITA"]'),
  ).toHaveCount(1);
  await expect(draft.locator('.byline time')).toHaveAttribute(
    'datetime',
    '2026-12-14',
  );
  await expect(draft.locator('a[rel=bookmark]')).toHaveAttribute(
    'href',
    'http://localhost:8797' + post,
  );
  expect(await (await request.get(post)).text()).not.toContain(
    'New introduction for testing.',
  );
  await page.click('[data-action=publish]');
  await expect(page.locator('#status')).toContainText('Published.');
  await page.fill('#heading', 'Unfinished revision');
  await page.click('[data-action=draft]');
  await expect(page.locator('#status')).toContainText('Draft saved');
  const publicHtml = await (await request.get(post)).text();
  expect(publicHtml).toContain('New introduction for testing.');
  expect(publicHtml).not.toContain('Edit page');
  expect(publicHtml).not.toContain('Unfinished revision');
  await page.goto('/guides/');
  await expect(page.locator('.guide-list h2')).toHaveText(
    'Housing & construction',
  );
  await page.goto('/admin/');
  await expect(page.locator('#posts')).toContainText('Unpublished changes');
});

test('new guide, rich text, link and private image are published together', async ({
  page,
  request,
}) => {
  await login(page);
  await page.getByRole('link', { name: 'New article' }).click();
  await page.fill('#heading', 'A new guide');
  await page.fill('#description', 'Materials & finishes for "A new guide"');
  await page.fill('#topic', 'Design');
  await page.fill('#intro', 'Comparing project layouts');
  const body = page.locator('.ProseMirror');
  await body.click();
  await page.keyboard.type('Some text');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Link', exact: true }).click();
  await page.fill('#link-url', '/services/');
  await page.fill('#link-text', 'See services');
  await page.click('#link-dialog [type=submit]');
  await page.getByRole('button', { name: 'Photo', exact: true }).click();
  await page.setInputFiles('#photo', 'src/assets/framing.jpg');
  await page.fill('#alt', 'Interior framing');
  await page.click('#photo-dialog [type=submit]');
  await expect(body.locator('img')).toBeVisible();
  const src = await body.locator('img').getAttribute('src');
  expect((await request.get(src!)).status()).toBe(404);
  await page.click('[data-action=draft]');
  await expect(page.locator('#status')).toContainText('Draft saved');
  const path = '/guides/a-new-guide/';
  expect((await request.get(path)).status()).toBe(404);
  expect(await (await request.get('/guides/')).text()).not.toContain(path);
  const stored = await (
    await page.request.get('/admin/api/read?path=' + path)
  ).json();
  const bad = {
    ...stored,
    sections: {
      Article: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: 'Unsafe link',
                marks: [
                  { type: 'link', attrs: { href: 'javascript:void(0)' } },
                ],
              },
            ],
          },
        ],
      },
    },
  };
  expect(
    (
      await page.request.post('/admin/api/publish', {
        headers,
        data: { data: bad },
      })
    ).status(),
  ).toBe(400);
  await page.click('[data-action=publish]');
  await expect(page.locator('#status')).toContainText('Published.');
  expect(
    (
      await page.request.post('/admin/api/draft', {
        headers,
        data: { data: stored },
      })
    ).status(),
  ).toBe(409);
  expect((await request.get(src!)).headers()['content-type']).toBe(
    'image/webp',
  );
  const html = await (await request.get(path)).text();
  expect(html).toContain('See services');
  expect(html).not.toContain('What each extra suite adds');
  expect(html).not.toContain('saugeen-shores-community-improvement-plan');
  expect(await (await request.get('/guides/')).text()).toContain(path);
  expect(await (await request.get('/sitemap-0.xml')).text()).toContain(path);
  const article = await page.goto(path);
  expect(article?.headers()['content-security-policy']).toContain(
    "script-src 'self'",
  );
  await expect(page.locator('meta[name=description]')).toHaveAttribute(
    'content',
    'Materials & finishes for "A new guide"',
  );
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
    'href',
    'http://localhost:8797' + path,
  );
  expect(
    JSON.parse(await page.locator('script[data-article]').innerText()),
  ).toMatchObject({
    headline: 'A new guide',
    description: 'Materials & finishes for "A new guide"',
  });
  await expect(page.locator('.prose img')).toHaveAccessibleName(
    'Interior framing',
  );
  await expect(page.locator('.prose a')).toHaveAttribute('href', '/services/');
});

test('edit page updates copy without changing the page structure on mobile', async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await login(page);
  await page.goto('/contact/');
  await page.locator('.admin-bar a').last().click();
  await page.fill('#heading', 'Discuss a renovation');
  await page.locator('.ProseMirror').first().fill('Updated opening paragraph');
  await page.click('[data-action=publish]');
  await expect(page.locator('#status')).toContainText('Published.');
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBe(true);
  const html = await (await request.get('/contact/')).text();
  expect(html).toContain('Updated opening paragraph');
  expect(html).toContain('Discuss a renovation');
  expect(html).toContain('data-contact-reveal');
});
