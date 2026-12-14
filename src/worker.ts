import astro from '@astrojs/cloudflare/entrypoints/server';
import { adminApi, serveImage } from './cms/api';
import { isPage } from './cms/content';
import { publicPage } from './cms/render';
export { SiteContent } from './cms/store';

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/admin/api/')) return adminApi(request, env);
    if (url.pathname.startsWith('/media/')) return serveImage(request, env);
    if (url.pathname === '/admin')
      return Response.redirect(new URL('/admin/', url), 301);
    if (['GET', 'HEAD'].includes(request.method)) {
      if (isPage(url.pathname) || url.pathname === '/sitemap-0.xml')
        return publicPage(request, env);
      if (url.pathname.startsWith('/guides/')) {
        const path = url.pathname.replace(/(?:\/index\.html|\/)?$/, '/');
        if (isPage(path)) {
          url.pathname = path;
          return Response.redirect(url, 301);
        }
      }
    }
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
