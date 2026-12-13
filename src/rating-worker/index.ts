import { DurableObject } from 'cloudflare:workers';
import { checkReading, type Reading } from '../lib/rating-feed';
import { refresh } from './schedule';
import { verifySite } from './verify';

interface RatingEnv {
  BROWSER: BrowserRun;
  RATINGS: DurableObjectNamespace<RatingStore>;
}

export class RatingStore extends DurableObject<RatingEnv> {
  async latest() {
    return this.ctx.storage.get<Reading>('latest');
  }

  async publish(reading: Reading) {
    if (checkReading(reading, Date.now()) !== 'cloudflare-browser')
      throw new Error('Refusing to store an expired rating');
    await this.ctx.storage.put('latest', reading);
  }
}

const store = (env: RatingEnv) => env.RATINGS.getByName('google');

export default {
  async scheduled(event, env) {
    const reading = await refresh(event.scheduledTime, env.BROWSER, store(env));
    if (reading) {
      await verifySite(env.BROWSER, reading);
      console.log(
        'Google rating and live display verified',
        reading.verifiedAt,
      );
    }
  },
  // Private service binding only. No HTTP request can launch Browser Run.
  async fetch(request, env) {
    if (request.method !== 'GET' || new URL(request.url).pathname !== '/latest')
      return new Response(null, { status: 404 });
    const reading = await store(env).latest();
    return reading
      ? Response.json(reading)
      : new Response(null, { status: 503 });
  },
} satisfies ExportedHandler<RatingEnv>;
