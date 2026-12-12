// Run after a release or a rating-only change. This must fail if the Worker
// silently fell back to its release snapshot, even when the numbers match.
import assert from 'node:assert/strict';

const origin = process.argv[2] ?? 'https://rcgcinc.ca';
if (!['https://rcgcinc.ca', 'http://localhost:8797'].includes(origin))
  throw new Error('Use the production or local preview origin.');
const source =
  'https://raw.githubusercontent.com/redwood-egarcea/rc-general-contracting/main/src/content/google-rating.json';
const retrieve = async (url) => {
  const response = await globalThis.fetch(url, {
    signal: globalThis.AbortSignal.timeout(12000),
  });
  assert.equal(response.status, 200, url);
  return response;
};
const [feed, published] = await Promise.all([
  retrieve(origin + '/api/google-rating'),
  retrieve(source),
]);
assert.equal(feed.headers.get('x-rating-source'), 'published-record');
const [actual, record] = await Promise.all([feed.json(), published.json()]);
assert.equal(record.profileId, '172015792540609456');
assert.deepEqual(actual, record);
process.stdout.write(
  `Verified the published rating on ${origin}: ${record.rating.toFixed(1)} from ${record.reviewCount} Google reviews.\n`,
);
