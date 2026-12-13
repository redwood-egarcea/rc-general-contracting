import { torontoDate, type Reading } from '../lib/rating-feed';
import { readListing } from './listing';

export async function refresh(
  time: number,
  browser: BrowserRun,
  store: {
    latest(): Promise<Reading | undefined>;
    publish(reading: Reading): Promise<void>;
  },
) {
  const day = torontoDate(time);
  const hour = Number(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(time),
  );
  const previous = await store.latest();
  // A new store can be initialized on its first event. A successful read
  // suppresses duplicate events and the second chance at 11 local time.
  if (previous && (previous.record.checkedOn >= day || hour < 10 || hour > 11))
    return;
  const record = await readListing(browser, day);
  const verifiedAt = new Date().toISOString();
  await store.publish({ record, verifiedAt });
  return { record, verifiedAt };
}
