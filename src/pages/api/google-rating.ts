import type { APIRoute } from 'astro';
import snapshot from '../../content/google-rating.json' with { type: 'json' };
import { isGoogleRating } from '../../lib/google-rating';

export const prerender = false;

// The protected repository publishes only the two verified figures, their
// observation date and the identity of the listing. No visitor data is forwarded.
const source =
  'https://raw.githubusercontent.com/redwood-egarcea/rc-general-contracting/main/src/content/google-rating.json';

export const GET: APIRoute = async () => {
  try {
    const upstream = await fetch(source, {
      cf: {
        cacheEverything: true,
        cacheTtlByStatus: { '200': 300, '400-599': 0 },
      },
      // A redirect is returned as a non-OK response and never followed.
      redirect: 'manual',
      signal: AbortSignal.timeout(3500),
    });
    if (upstream.ok) {
      const data: unknown = await upstream.json();
      if (isGoogleRating(data)) {
        const { profileId, rating, reviewCount, checkedOn } = data;
        return Response.json(
          { profileId, rating, reviewCount, checkedOn },
          {
            headers: {
              'Cache-Control': 'public, max-age=300',
              'X-Rating-Source': 'published-record',
              'X-Content-Type-Options': 'nosniff',
            },
          },
        );
      }
    }
  } catch {
    // The prerendered page retains the last verified figures on any failure.
  }
  return Response.json(snapshot, {
    headers: {
      'Cache-Control': 'no-store',
      'X-Rating-Source': 'release-fallback',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
