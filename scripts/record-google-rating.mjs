import { readFile, writeFile } from 'node:fs/promises';

const [ratingText, countText, ...extra] = process.argv.slice(2);
if (
  extra.length ||
  !/^[0-5](\.\d)?$/.test(ratingText ?? '') ||
  !/^(0|[1-9]\d*)$/.test(countText ?? '')
) {
  throw new Error(
    'Usage: node scripts/record-google-rating.mjs RATING REVIEW_COUNT',
  );
}

const rating = Number(ratingText);
const reviewCount = Number(countText);
if (
  !Number.isSafeInteger(reviewCount) ||
  rating > 5 ||
  (reviewCount === 0 ? rating !== 0 : rating < 1)
) {
  throw new Error('Invalid Google review summary.');
}

const file = new URL('../src/content/google-rating.json', import.meta.url);
const previous = JSON.parse(await readFile(file, 'utf8'));
if (previous.profileId !== '172015792540609456')
  throw new Error('The snapshot does not belong to the Kincardine listing.');
if (previous.rating === rating && previous.reviewCount === reviewCount) {
  process.stdout.write('The published figures are unchanged.\n');
} else {
  const checkedOn = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const summary = {
    profileId: previous.profileId,
    rating,
    reviewCount,
    checkedOn,
  };
  await writeFile(file, JSON.stringify(summary, null, 2) + '\n');
  process.stdout.write(
    'Updated the Google review summary for ' + checkedOn + '.\n',
  );
}
