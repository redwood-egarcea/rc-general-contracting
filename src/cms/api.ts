import {
  errorResponse,
  jsonResponse,
  localDevelopment,
  readJson,
  RequestError,
} from '../lib/http';
import { allowed, login, logout, session } from './auth';
import { compile, isPage } from './content';
import { mediaPattern } from './schema';
import { store } from './store';
import { builtIn } from './catalog';

export async function adminApi(request: Request, env: Env) {
  try {
    const url = new URL(request.url);
    const action = url.pathname.slice('/admin/api/'.length);
    if (!allowed(request, env))
      throw new RequestError(403, 'Use the main site to sign in.');
    if (request.method === 'POST') {
      if (request.headers.get('Origin') !== url.origin)
        throw new RequestError(403, 'Request blocked.');
      if (
        request.headers.get('Content-Type')?.split(';')[0] !==
        'application/json'
      )
        throw new RequestError(415, 'Expected a JSON request.');
      if (action === 'login') {
        const ip =
          request.headers.get('CF-Connecting-IP') ||
          (localDevelopment(request, env) ? 'local' : '');
        if (!ip || !(await env.ADMIN_LOGIN_LIMITER.limit({ key: ip })).success)
          throw new RequestError(
            429,
            'Too many sign-in attempts. Wait a minute and try again.',
          );
        const input = (await readJson(request, 1024)) as { password?: unknown };
        const cookie = await login(request, env, input?.password);
        return jsonResponse({ ok: true }, 200, { 'Set-Cookie': cookie });
      }
    } else if (request.method !== 'GET')
      throw new RequestError(405, 'Method not allowed.');
    const key = await session(request, env);
    if (!key)
      throw new RequestError(
        401,
        'Your session ended. Sign in again in another tab, then retry.',
      );
    const db = store(env);
    if (request.method === 'GET') {
      if (action === 'list') return jsonResponse(await db.list());
      if (action === 'read') {
        const path = url.searchParams.get('path') || '';
        if (!isPage(path)) throw new RequestError(400, 'Invalid page.');
        const value = await db.read(path, true);
        return jsonResponse(value ? JSON.parse(value).data : null);
      }
    } else {
      if (action === 'logout')
        return jsonResponse({ ok: true }, 200, {
          'Set-Cookie': await logout(request, env, key),
        });
      if (action === 'image') {
        const input = (await readJson(request, 2_100_000)) as { webp?: string };
        if (
          typeof input?.webp !== 'string' ||
          !/^[a-zA-Z0-9+/]+=*$/.test(input.webp)
        )
          throw new RequestError(400, 'Invalid upload.');
        let raw: string;
        try {
          raw = atob(input.webp);
        } catch {
          throw new RequestError(400, 'Invalid image data.');
        }
        const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
        // Only still, browser-encoded WebP files. Never serve arbitrary uploads or SVG.
        if (
          raw.length < 32 ||
          raw.slice(0, 4) !== 'RIFF' ||
          raw.slice(8, 12) !== 'WEBP' ||
          !['VP8 ', 'VP8L', 'VP8X'].includes(raw.slice(12, 16)) ||
          new DataView(bytes.buffer).getUint32(4, true) !== bytes.byteLength - 8
        )
          throw new RequestError(400, 'Choose a valid photo.');
        return jsonResponse({ src: await db.upload(bytes.buffer) });
      }
      if (action === 'draft' || action === 'publish') {
        const input = (await readJson(request, 350_000)) as {
          data: unknown;
          create?: boolean;
        };
        const value = compile(input?.data, action === 'publish');
        if (input.create && builtIn.includes(value.data.path))
          throw new RequestError(
            409,
            'This address is in use. Choose a different address.',
          );
        // A row may hold both a published article and a later draft.
        const compiled = JSON.stringify(value);
        if (new TextEncoder().encode(compiled).byteLength > 900_000)
          throw new RequestError(
            413,
            'This page is too long. Split it into shorter articles.',
          );
        const result = await db.save(compiled, action === 'publish');
        if (result.error === 'conflict')
          throw new RequestError(
            409,
            'This page has changed or the address is taken. Keep a copy of your changes before reloading.',
          );
        if (result.error === 'image')
          throw new RequestError(
            400,
            'Upload the missing image before saving.',
          );
        return jsonResponse(result.summary);
      }
    }
    throw new RequestError(404, 'Unknown action.');
  } catch (error) {
    return errorResponse(error);
  }
}

export async function serveImage(request: Request, env: Env) {
  const path = new URL(request.url).pathname;
  if (!mediaPattern.test(path) || !['GET', 'HEAD'].includes(request.method))
    return new Response(null, { status: 404 });
  const image = await store(env).media(path, !!(await session(request, env)));
  if (!image)
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  return new Response(request.method === 'HEAD' ? null : image.bytes, {
    headers: {
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Cache-Control': image.published
        ? 'public, max-age=31536000, immutable'
        : 'private, no-store',
    },
  });
}
