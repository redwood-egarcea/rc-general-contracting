import { reviewLabel } from '../lib/google-rating';
import type { Reading } from '../lib/rating-feed';

// Verify the visitor path separately from publication. A broken display must
// never roll back a valid Google reading or cause a second read of the listing.
export async function verifySite(
  browser: BrowserRun,
  { record, verifiedAt }: Reading,
  request: typeof fetch = fetch,
) {
  const site = 'https://rcgcinc.ca';
  const api = await request(site + '/api/google-rating', {
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  if (
    !api.ok ||
    api.headers.get('x-rating-source') !== 'cloudflare-browser' ||
    api.headers.get('x-rating-verified-at') !== verifiedAt
  )
    throw new Error('Live rating feed has not refreshed');
  const live = await api.json<typeof record>();
  if (
    live.profileId !== record.profileId ||
    live.rating !== record.rating ||
    live.reviewCount !== record.reviewCount ||
    live.checkedOn !== record.checkedOn
  )
    throw new Error('Live feed differs from Google');

  const root = '#reviews .rating-summary ';
  const score = root + '[data-score]';
  const count = root + '[data-review-label]';
  const date = root + 'time[datetime="' + record.checkedOn + '"]';
  const stars = root + '.review-stars svg[fill="currentColor"]';
  const page = await browser.quickAction('scrape', {
    url: site + '/#reviews',
    elements: [score, count, date, stars].map((selector) => ({ selector })),
    waitForSelector: { selector: date, visible: true, timeout: 12000 },
    cacheTTL: 0,
  });
  if (!page.ok) throw new Error('Browser Run could not verify the homepage');
  const data = await page.json<BrowserRunScrapeSuccessResponse>();
  const visible = (selector: string) =>
    data.result
      .find((entry) => entry.selector === selector)
      ?.results.filter((e) => e.width > 0 && e.height > 0) ?? [];
  if (
    !data.success ||
    data.meta.status !== 200 ||
    visible(score)[0]?.text.trim() !== record.rating.toFixed(1) ||
    visible(count)[0]?.text.trim() !== reviewLabel(record.reviewCount) ||
    visible(date)[0]?.text.trim() !== record.checkedOn ||
    visible(stars).length !== Math.round(record.rating)
  )
    throw new Error('Live rating display differs from Google');
}
