import { isGoogleRating, type GoogleRating } from './google-rating';

export type Reading = { record: GoogleRating; verifiedAt: string };
export const torontoDate = (time: number) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(time);

export function checkReading(reading: Reading, now: number) {
  const { record, verifiedAt } = reading;
  const time = Date.parse(verifiedAt);
  if (
    !isGoogleRating(record) ||
    !Number.isFinite(time) ||
    time > now ||
    new Date(time).toISOString() !== verifiedAt ||
    torontoDate(time) !== record.checkedOn
  )
    throw new Error('Invalid rating record or timestamp');
  // Include the 25-hour fall DST day and the retry window.
  return now - time <= 27 * 3600000 ? 'cloudflare-browser' : 'cloudflare-stale';
}
