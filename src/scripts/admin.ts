import type { Summary } from '../cms/content';
import { api, byId, fail, input } from './admin-api';

const login = byId<HTMLFormElement>('login');
if (login) {
  const password = input('password');
  byId('show-password').onclick = (event) => {
    password.type = password.type === 'text' ? 'password' : 'text';
    (event.currentTarget as HTMLButtonElement).textContent =
      password.type === 'text' ? 'Hide' : 'Show';
  };
  login.onsubmit = async (e) => {
    e.preventDefault();
    const submit = login.querySelector(
      'button[type=submit]',
    ) as HTMLButtonElement;
    submit.disabled = true;
    try {
      await api('login', { password: password.value });
      location.reload();
    } catch (error) {
      fail(error);
      password.select();
      submit.disabled = false;
    }
  };
} else {
  // Never restore an authenticated editor from the browser's back/forward cache.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) location.reload();
  });
  byId('logout').onclick = async () => {
    if (
      byId('workspace')?.dataset.dirty &&
      !confirm('Sign out and leave unsaved changes?')
    )
      return;
    try {
      await api('logout', {});
      window.onbeforeunload = null;
      location.replace('/admin/');
    } catch (error) {
      fail(error);
    }
  };
  if (byId('dashboard')) loadIndex().catch(fail);
  if (byId('workspace'))
    import('./editor').then((m) => m.openEditor()).catch(fail);
}

async function loadIndex() {
  const items = await api<Summary[]>('list');
  const updates = new Map(items.map((item) => [item.path, item]));
  const rows = Array.from(
    document.querySelectorAll<HTMLLIElement>('li[data-path]'),
  );
  for (const item of items.sort((a, b) => b.updated.localeCompare(a.updated))) {
    if (!rows.some((r) => r.dataset.path === item.path)) {
      const row = document.createElement('li');
      row.dataset.path = item.path;
      byId('posts').appendChild(row);
      rows.push(row);
    }
  }
  for (const row of rows) {
    const path = row.dataset.path!;
    const current = updates.get(path);
    const published = current?.published || !!row.dataset.title;
    const title = current?.heading || row.dataset.title!;
    const edit = document.createElement('a');
    edit.href = '/admin/?edit=' + encodeURIComponent(path);
    edit.textContent = title;
    const label = document.createElement('span');
    label.textContent = current?.draft
      ? published
        ? 'Unpublished changes'
        : 'Draft'
      : 'Published';
    label.className = current?.draft ? 'draft' : 'live';
    const view = document.createElement('a');
    view.textContent = current?.draft ? 'Preview' : 'View';
    view.href = current?.draft ? path + '?preview=1' : path;
    view.setAttribute('aria-label', view.textContent + ' ' + title);
    const action = document.createElement('a');
    action.textContent = 'Edit';
    action.href = edit.href;
    action.setAttribute('aria-label', 'Edit ' + title);
    row.replaceChildren(edit, label, view, action);
  }
}
