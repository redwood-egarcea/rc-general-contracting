export function byId<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}
export const input = (id: string) => byId<HTMLInputElement>(id);
export const fail = (error: unknown) => {
  byId('error').textContent =
    error instanceof Error ? error.message : 'Unable to connect. Try again.';
  byId('error').scrollIntoView({ block: 'nearest' });
};
export async function api<T>(action: string, payload?: unknown): Promise<T> {
  const response = await fetch('/admin/api/' + action, {
    method: payload === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(payload),
  });
  const data = await response.json<T & { message?: string }>();
  if (!response.ok)
    throw new Error(data.message || 'Unable to save. Please try again.');
  return data;
}
