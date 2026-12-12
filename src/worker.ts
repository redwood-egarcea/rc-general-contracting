import astro from '@astrojs/cloudflare/entrypoints/server';

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    // Assets treats the error document itself as a normal page. Keep its
    // branded HTML and security headers but return the correct status.
    if (['/404', '/404/', '/404.html'].includes(url.pathname)) {
      const page = await env.ASSETS.fetch(new URL('/404', url));
      return new Response(request.method === 'HEAD' ? null : page.body, {
        status: 404,
        headers: page.headers,
      });
    }
    return astro.fetch(request, env, context);
  },
} satisfies ExportedHandler<Env>;
