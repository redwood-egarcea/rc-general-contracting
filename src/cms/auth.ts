import { timingSafeEqual } from 'node:crypto';
import { localDevelopment, RequestError } from '../lib/http';
import { store } from './store';

const ttl = 8 * 60 * 60;
const hash = async (s: string) =>
  new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)),
  );
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');

function cookie(request: Request, env: Env) {
  return localDevelopment(request, env) ? 'rc-admin-local' : '__Host-rc-admin';
}
export function allowed(request: Request, env: Env) {
  const url = new URL(request.url);
  return (
    localDevelopment(request, env) ||
    (env.APP_ENV === 'production' &&
      url.origin === env.PUBLIC_SITE_URL &&
      url.protocol === 'https:')
  );
}

export async function session(request: Request, env: Env) {
  if (!allowed(request, env) || !env.ADMIN_PASSWORD_SHA256) return null;
  const name = cookie(request, env) + '=';
  const token = request.headers
    .get('Cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(name))
    ?.slice(name.length);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const key = hex(await hash(token + env.ADMIN_PASSWORD_SHA256));
  return (await store(env).validSession(key)) ? key : null;
}
function setCookie(request: Request, env: Env, token: string) {
  return `${cookie(request, env)}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? ttl : 0}${localDevelopment(request, env) ? '' : '; Secure'}`;
}
export async function login(request: Request, env: Env, password: unknown) {
  const expected = env.ADMIN_PASSWORD_SHA256;
  if (!/^[a-f0-9]{64}$/.test(expected ?? ''))
    throw new RequestError(503, 'Admin sign-in has not been configured.');
  if (
    typeof password !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(password) ||
    !timingSafeEqual(
      new TextEncoder().encode(hex(await hash(password))),
      new TextEncoder().encode(expected),
    )
  )
    throw new RequestError(401, 'The password is incorrect.');
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await store(env).startSession(
    hex(await hash(token + expected)),
    Date.now() + ttl * 1000,
  );
  return setCookie(request, env, token);
}
export async function logout(request: Request, env: Env, key: string) {
  await store(env).logout(key);
  return setCookie(request, env, '');
}
