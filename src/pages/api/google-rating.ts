import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import snapshot from '../../content/google-rating.json' with { type: 'json' };
import { checkReading, type Reading } from '../../lib/rating-feed';

export const prerender = false;

export const GET: APIRoute = async () => {
  // No visitor URL, cookies or headers reach the private service or Google.
  try {
    const response = await env.RATING_SERVICE.fetch(
      'https://rating.internal/latest',
      {
        signal: AbortSignal.timeout(3500),
      },
    );
    if (response.ok) {
      const data = await response.json<Reading>();
      const source = checkReading(data, Date.now());
      const { profileId, rating, reviewCount, checkedOn } = data.record;
      return Response.json(
        { profileId, rating, reviewCount, checkedOn },
        {
          headers: {
            'Cache-Control':
              source === 'cloudflare-browser'
                ? 'public, max-age=300'
                : 'no-store',
            'X-Rating-Source': source,
            'X-Rating-Verified-At': data.verifiedAt,
            'X-Content-Type-Options': 'nosniff',
          },
        },
      );
    }
  } catch {
    // The release snapshot remains available while the private service is down.
  }
  return Response.json(snapshot, {
    headers: {
      'Cache-Control': 'no-store',
      'X-Rating-Source': 'release-fallback',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
