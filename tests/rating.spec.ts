import { test, expect } from '@playwright/test';
import snapshot from '../src/content/google-rating.json' with { type: 'json' };
import { parseListing, selectors } from '../src/rating-worker/listing';
import { verifySite } from '../src/rating-worker/verify';
import { refresh } from '../src/rating-worker/schedule';
import {
  checkReading,
  torontoDate,
  type Reading,
} from '../src/lib/rating-feed';

const day = snapshot.checkedOn;
function listing() {
  const field = (
    key: keyof typeof selectors,
    text: string,
    attr = '',
    name = 'aria-label',
  ) => ({
    selector: selectors[key],
    results: [
      {
        text,
        width: 40,
        height: 18,
        top: 1,
        left: 1,
        html: '',
        attributes: [{ name, value: attr }],
      },
    ],
  });
  return [
    field('name', 'RC General Contracting'),
    field(
      'address',
      '',
      'Address: 19 Kuehner St, Tiverton, ON N0G 2T0, Canada ',
    ),
    field('website', '', 'http://www.rcgcinc.ca/', 'href'),
    field('stars', '', '4.8 stars '),
    field('count', '(1,234)', '1,234 reviews'),
  ];
}

test('reads only a matching, visible profile summary with an exact total', () => {
  const fields = listing();
  expect(parseListing(fields, day)).toEqual({
    ...snapshot,
    rating: 4.8,
    reviewCount: 1234,
  });
  fields[4].results[0].text = '(1)';
  fields[4].results[0].attributes[0].value = '1 review';
  expect(parseListing(fields, day).reviewCount).toBe(1);
  for (const change of [
    (f: typeof fields) => f.pop(),
    (f: typeof fields) => f.push(f[3]),
    (f: typeof fields) => (f[0].results[0].text = 'Another business'),
    (f: typeof fields) =>
      (f[1].results[0].attributes[0].value = 'Address: 1 Main St'),
    (f: typeof fields) =>
      (f[2].results[0].attributes[0].value = 'https://rcgcinc.ca.example.com/'),
    (f: typeof fields) => (f[3].results[0].attributes[0].value = '5.9 stars'),
    (f: typeof fields) => (f[4].results[0].width = 0),
    (f: typeof fields) => (f[4].results[0].text = '(23)'),
    (f: typeof fields) =>
      (f[4].results[0].attributes[0].value = '1.2K reviews'),
  ]) {
    const bad = listing();
    change(bad);
    expect(() => parseListing(bad, day)).toThrow();
  }
});

const initial: Reading = {
  record: snapshot,
  verifiedAt: day + 'T15:00:00.000Z',
};
test('stale readings are labelled and impossible dates rejected', () => {
  const now = Date.parse(initial.verifiedAt);
  expect(checkReading(initial, now)).toBe('cloudflare-browser');
  expect(checkReading(initial, now + 28 * 3600000)).toBe('cloudflare-stale');
  expect(() => checkReading(initial, now - 1000)).toThrow();
  expect(() =>
    checkReading({ ...initial, verifiedAt: 'invalid' }, now),
  ).toThrow();
  expect(() =>
    checkReading(
      { ...initial, record: { ...snapshot, profileId: 'other' } },
      now,
    ),
  ).toThrow();
  expect(() =>
    checkReading({ ...initial, verifiedAt: day + 'T01:00:00.000Z' }, now),
  ).toThrow();
});

test('Toronto time gates winter and summer checks and retries without losing the last good reading', async () => {
  const attempted: number[] = [];
  const failed = {
    quickAction: async () => new Response(null, { status: 503 }),
  } as unknown as BrowserRun;
  const store = {
    latest: async () => initial,
    publish: async () => {
      throw new Error('unexpected publish');
    },
  };
  for (const date of ['2030-01-05', '2030-07-05']) {
    for (const hour of [14, 15, 16]) {
      try {
        await refresh(Date.parse(date + 'T' + hour + ':00:00Z'), failed, store);
      } catch (error) {
        expect(String(error)).toContain('Browser Run status 503');
        attempted.push(hour);
      }
    }
  }
  expect(attempted).toEqual([15, 16, 14, 15]);
});

test('a partial response never publishes and an identical event reads Google once after success', async () => {
  let current: Reading | undefined;
  const store = {
    latest: async () => current,
    publish: async (reading: Reading) => {
      current = reading;
    },
  };
  let calls = 0;
  const browser = {
    quickAction: async (_action: string, options: BrowserRunScrapeOptions) => {
      expect(options.url).toBe(
        'https://www.google.com/maps?hl=en&cid=' + snapshot.profileId,
      );
      expect(options.cacheTTL).toBe(0);
      const result = listing();
      if (++calls === 1) result.pop();
      return Response.json({ success: true, meta: { status: 200 }, result });
    },
  } as unknown as BrowserRun;
  const now = Date.now();
  await expect(refresh(now, browser, store)).rejects.toThrow(/count/);
  expect(current).toBeUndefined();
  await refresh(now, browser, store);
  await refresh(now, browser, store);
  expect(calls).toBe(2);
  expect(current).toMatchObject({
    record: {
      ...snapshot,
      checkedOn: torontoDate(now),
      rating: 4.8,
      reviewCount: 1234,
    },
  });
});

test('offline site preview reports the release fallback explicitly', async ({
  request,
}) => {
  const response = await request.get('/api/google-rating');
  expect(response.status()).toBe(200);
  expect(response.headers()['x-rating-source']).toBe('release-fallback');
  expect(response.headers()['cache-control']).toContain('no-store');
  expect(await response.json()).toEqual(snapshot);
});

test('the post-check rejects stale sources, changed counts and missing stars', async () => {
  const reading = {
    ...initial,
    record: { ...snapshot, rating: 4.2, reviewCount: 36 },
  };
  const response = (source: string) => async () =>
    Response.json(reading.record, {
      headers: {
        'X-Rating-Source': source,
        'X-Rating-Verified-At': reading.verifiedAt,
      },
    });
  const browser = (label: string, stars: number) =>
    ({
      quickAction: async (
        _action: string,
        options: BrowserRunScrapeOptions,
      ) => {
        const values = [
          ['4.2'],
          [label],
          [day],
          [''],
          Array(5).fill(null),
          Array(stars).fill(null),
        ];
        return Response.json({
          success: true,
          meta: { status: 200 },
          result: options.elements.map(({ selector }, i) => ({
            selector,
            results: values[i].map((text) => ({
              text,
              width: text === null ? null : 20,
              height: text === null ? null : 20,
            })),
          })),
        });
      },
    }) as unknown as BrowserRun;
  const correct = 'Read 36 Google reviews';
  const live = response('cloudflare-browser');
  await verifySite(browser(correct, 4), reading, live);
  await expect(
    verifySite(browser(correct, 4), reading, response('release-fallback')),
  ).rejects.toThrow(/feed/);
  await expect(
    verifySite(browser('Read 35 Google reviews', 4), reading, live),
  ).rejects.toThrow(/display/);
  await expect(verifySite(browser(correct, 3), reading, live)).rejects.toThrow(
    /display/,
  );
});
