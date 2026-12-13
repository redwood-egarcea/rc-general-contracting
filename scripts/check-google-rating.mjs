// Verify the public API and the actual client refresh. No request to Google is
// made by this test. Supply a pair from an independent reading when available.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import snapshot from '../src/content/google-rating.json' with { type: 'json' };
import site from '../src/content/site.json' with { type: 'json' };

const [origin = 'https://rcgcinc.ca', score, count, ...extra] =
  process.argv.slice(2);
if (!['https://rcgcinc.ca', 'http://localhost:8797'].includes(origin))
  throw new Error('Use the production or local preview origin.');
assert.ok(
  !extra.length && (score === undefined) === (count === undefined),
  'Usage: node scripts/check-google-rating.mjs [ORIGIN [RATING COUNT]]',
);
const url = origin + '/api/google-rating';
const feed = await globalThis.fetch(url, {
  redirect: 'error',
  signal: globalThis.AbortSignal.timeout(12000),
});
assert.equal(feed.status, 200);
assert.equal(feed.headers.get('x-rating-source'), 'cloudflare-browser');
const verifiedAt = feed.headers.get('x-rating-verified-at');
const timestamp = Date.parse(verifiedAt);
const age = Date.now() - timestamp;
assert.ok(
  age >= -60000 && age <= 27 * 3600000,
  'Missing or outdated Cloudflare verification',
);
const actual = await feed.json();
const { rating, reviewCount, checkedOn } = actual;
assert.equal(actual.profileId, snapshot.profileId);
assert.equal(
  checkedOn,
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(timestamp),
);
assert.ok(checkedOn >= snapshot.checkedOn);
assert.ok(Number.isFinite(rating) && rating >= 1 && rating <= 5);
assert.ok(Number.isSafeInteger(reviewCount) && reviewCount > 0);
if (score !== undefined) {
  assert.equal(rating, Number(score));
  assert.equal(reviewCount, Number(count));
}

const browser = await chromium.launch();
try {
  for (const width of [390, 1366]) {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      reducedMotion: 'reduce',
    });
    const [api, home] = await Promise.all([
      page.waitForResponse(url, { timeout: 15000 }),
      page.goto(origin + '/#reviews', { waitUntil: 'domcontentloaded' }),
    ]);
    assert.equal(home.status(), 200);
    assert.equal(api.status(), 200);
    assert.equal(
      await api.headerValue('x-rating-source'),
      'cloudflare-browser',
    );
    assert.deepEqual(await api.json(), actual);
    const summary = page.locator('#reviews .rating-summary');
    const stars = summary.locator('.review-stars svg');
    const link = summary.locator('a');
    const date = summary.locator('time');
    const scoreText = summary.locator('[data-score]');
    const label = summary.locator('[data-review-label]');
    await expect(scoreText).toHaveText(rating.toFixed(1));
    await expect(label).toHaveText(
      'Read ' +
        reviewCount +
        ' Google ' +
        (reviewCount === 1 ? 'review' : 'reviews'),
    );
    await expect(link).toHaveAttribute('href', site.googleBusiness.reviewsUrl);
    await expect(link).toHaveAttribute(
      'title',
      'Google rating checked on ' + checkedOn,
    );
    await expect(date).toHaveText(checkedOn);
    await expect(date).toHaveAttribute('datetime', checkedOn);
    await expect(stars).toHaveCount(5);
    await expect(
      summary.locator('.review-stars svg[fill="currentColor"]'),
    ).toHaveCount(Math.round(rating));
    await summary.evaluate((e) =>
      e.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    for (const element of [date, scoreText, label, ...(await stars.all())]) {
      await expect(element).toBeVisible();
      await expect(element).toBeInViewport();
    }
    await page.close();
  }
} finally {
  await browser.close();
}
process.stdout.write(
  'Verified Cloudflare and both viewports on ' +
    origin +
    ' at ' +
    verifiedAt +
    ' (' +
    rating.toFixed(1) +
    ' stars, ' +
    reviewCount +
    ' reviews).\n',
);
