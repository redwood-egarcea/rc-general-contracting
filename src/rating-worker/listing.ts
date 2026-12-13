import snapshot from '../content/google-rating.json' with { type: 'json' };
import { isGoogleRating } from '../lib/google-rating';

const panel = '[role="main"][aria-label="RC General Contracting"]';
// Limit the labels to the title block. Individual review cards also have stars.
const header = panel + ' :has(> * > h1) ';
export const selectors = {
  name: panel + ' h1',
  address: panel + ' button[data-item-id="address"]',
  website: panel + ' a[data-item-id="authority"]',
  stars: header + '[aria-label*="stars" i]',
  count: header + ':is([aria-label$="reviews" i],[aria-label$="review" i])',
};

type Result = BrowserRunScrapeSuccessResponse['result'];
type Match = Result[number]['results'][number];
const attr = (element: Match, name: string) =>
  element.attributes
    .find((attribute) => attribute.name === name)
    ?.value.trim() ?? '';

export function parseListing(results: Result, checkedOn: string) {
  function one(key: keyof typeof selectors) {
    const matches = results
      .filter((row) => row.selector === selectors[key])
      .flatMap((row) => row.results)
      .filter((e) => e.width > 0 && e.height > 0);
    if (matches.length !== 1)
      throw new Error('Missing or ambiguous listing field: ' + key);
    return matches[0];
  }
  const site = new URL(attr(one('website'), 'href'));
  if (
    one('name').text.trim() !== 'RC General Contracting' ||
    !/^Address: 19 Kuehner St(?:reet)?, (Tiverton|Kincardine), ON N0G 2T0(?:, Canada)?$/i.test(
      attr(one('address'), 'aria-label'),
    ) ||
    !['http:', 'https:'].includes(site.protocol) ||
    !['rcgcinc.ca', 'www.rcgcinc.ca'].includes(site.hostname)
  )
    throw new Error('Unexpected Google listing');

  const stars = attr(one('stars'), 'aria-label').match(
    /^([1-5](?:\.\d)?) stars?$/i,
  );
  const count = one('count');
  const label = attr(count, 'aria-label').match(
    /^([1-9]\d{0,2}(?:,\d{3})*|[1-9]\d*) (?:Google )?reviews?$/i,
  );
  const visible = count.text.trim().match(/^\(([\d,]+)\)$/);
  if (!stars || !label || visible?.[1] !== label[1])
    throw new Error('Incomplete or inconsistent Google review summary');
  const record = {
    profileId: snapshot.profileId,
    rating: Number(stars[1]),
    reviewCount: Number(label[1].replaceAll(',', '')),
    checkedOn,
  };
  if (!isGoogleRating(record)) throw new Error('Invalid Google review summary');
  return record;
}

export async function readListing(browser: BrowserRun, checkedOn: string) {
  const response = await browser.quickAction('scrape', {
    url: 'https://www.google.com/maps?hl=en&cid=' + snapshot.profileId,
    elements: Object.values(selectors).map((selector) => ({ selector })),
    waitForSelector: {
      selector: selectors.count,
      visible: true,
      timeout: 20000,
    },
    cacheTTL: 0,
  });
  if (!response.ok) throw new Error('Browser Run status ' + response.status);
  const page = await response.json<BrowserRunScrapeSuccessResponse>();
  if (
    !page.success ||
    page.meta.status !== 200 ||
    (page.meta.finalUrl &&
      new URL(page.meta.finalUrl).origin !== 'https://www.google.com')
  )
    throw new Error('Google Maps did not return the requested page');
  return parseListing(page.result, checkedOn);
}
