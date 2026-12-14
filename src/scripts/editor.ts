import { DOMParser as RichParser } from 'prosemirror-model';
import { EditorState, type Command } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import {
  baseKeymap,
  chainCommands,
  setBlockType,
  toggleMark,
} from 'prosemirror-commands';
import {
  wrapInList,
  splitListItem,
  sinkListItem,
  liftListItem,
} from 'prosemirror-schema-list';
import { history, undo, redo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { safeLink, schema } from '../cms/schema';
import type { Content, Summary } from '../cms/content';
import { api, byId, fail, input } from './admin-api';
import 'prosemirror-view/style/prosemirror.css';

const form = byId<HTMLFormElement>('editor');
const root = byId('workspace');
const views = new Map<string, EditorView>();
const status = byId('status');
const buttons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-action]'),
);
const guide = !!input('slug');
let path = root.dataset.path || '';
let revision = 0,
  cover = '',
  alt = '';
function changed() {
  root.dataset.dirty = 'yes';
  status.textContent = 'Unsaved changes';
}
function notify(message: string) {
  delete root.dataset.dirty;
  status.textContent = message;
}
function section(key: string, source: unknown) {
  const box = document.createElement('section');
  const label = document.createElement('h2');
  label.textContent = key;
  box.appendChild(label);
  byId('sections').appendChild(box);
  const toolbar = document.createElement('div');
  toolbar.className = 'tools';
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', key + ' formatting');
  box.appendChild(toolbar);
  const { nodes, marks } = schema;
  const commands = {
    Bold: toggleMark(marks.strong),
    Italic: toggleMark(marks.em),
    Link: ((_state, _dispatch, view) => {
      if (view) linkDialog(view);
      return true;
    }) as Command,
  };
  const view = new EditorView(box, {
    state: EditorState.create({
      schema,
      doc:
        source instanceof Element
          ? RichParser.fromSchema(schema).parse(source)
          : schema.nodeFromJSON(source),
      plugins: [
        history(),
        keymap({
          'Mod-z': undo,
          'Mod-y': redo,
          'Mod-Shift-z': redo,
          'Mod-b': commands.Bold,
          'Mod-i': commands.Italic,
          'Mod-k': commands.Link,
          Enter: splitListItem(nodes.list_item),
          'Mod-[': liftListItem(nodes.list_item),
          'Mod-]': sinkListItem(nodes.list_item),
        }),
        keymap(baseKeymap),
      ],
    }),
    attributes: {
      'aria-label': key,
      role: 'textbox',
      'aria-multiline': 'true',
      spellcheck: 'true',
    },
    dispatchTransaction(tr) {
      view.updateState(view.state.apply(tr));
      if (tr.docChanged) changed();
      refresh();
    },
  });
  views.set(key, view);
  const active = new Map<HTMLButtonElement, string>();
  let style: HTMLSelectElement | undefined;
  function refresh() {
    const { selection, storedMarks } = view.state;
    if (style) style.value = String(selection.$from.parent.attrs.level ?? 0);
    const current = storedMarks || selection.$from.marks();
    active.forEach((mark, b) => {
      b.setAttribute(
        'aria-pressed',
        String(
          current.some((m) => m.type.name === mark) ||
            (!selection.empty &&
              view.state.doc.rangeHasMark(
                selection.from,
                selection.to,
                marks[mark],
              )),
        ),
      );
    });
  }
  function tool(name: string, action: () => void) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.onmousedown = (e) => e.preventDefault();
    b.onclick = action;
    toolbar.appendChild(b);
    return b;
  }
  const run = (command: Command) => () => {
    view.focus();
    command(view.state, view.dispatch, view);
  };
  if (guide) {
    const select = (style = document.createElement('select'));
    select.setAttribute('aria-label', 'Paragraph style');
    select.replaceChildren(
      new Option('Paragraph', '0'),
      new Option('Heading 2', '2'),
      new Option('Heading 3', '3'),
    );
    select.onchange = () => {
      const level = Number(select.value);
      run(
        level
          ? setBlockType(nodes.heading, { level })
          : setBlockType(nodes.paragraph),
      )();
    };
    toolbar.appendChild(select);
  }
  active.set(tool('Bold', run(commands.Bold)), 'strong');
  active.set(tool('Italic', run(commands.Italic)), 'em');
  active.set(tool('Link', run(commands.Link)), 'link');
  tool(
    'Bullets',
    run(
      chainCommands(
        liftListItem(nodes.list_item),
        wrapInList(nodes.bullet_list),
      ),
    ),
  );
  tool(
    'Numbered',
    run(
      chainCommands(
        liftListItem(nodes.list_item),
        wrapInList(nodes.ordered_list),
      ),
    ),
  );
  tool('Photo', () =>
    photoDialog((src, alt) => {
      view.dispatch(
        view.state.tr
          .replaceSelectionWith(nodes.image.create({ src, alt }))
          .scrollIntoView(),
      );
      view.focus();
    }),
  );
  tool('Undo', run(undo));
  tool('Redo', run(redo));
  refresh();
}

function linkDialog(view: EditorView) {
  const dialog = byId<HTMLDialogElement>('link-dialog');
  const text = input('link-text'),
    url = input('link-url');
  const { state } = view;
  const mark = schema.marks.link;
  let { from, to } = state.selection;
  const pos = state.selection.$from;
  const link =
    mark.isInSet(pos.marks()) || mark.isInSet(pos.nodeAfter?.marks ?? []);
  if (link && state.selection.empty) {
    pos.parent.forEach((child, offset) => {
      const start = pos.start() + offset,
        end = start + child.nodeSize;
      if (start <= to && end >= from && link.isInSet(child.marks)) {
        from = Math.min(from, start);
        to = Math.max(to, end);
      }
    });
  }
  const original = state.doc.textBetween(from, to, ' ');
  text.value = original;
  url.value = link?.attrs.href ?? '';
  byId('unlink').hidden = !link;
  byId('unlink').onclick = () => {
    view.dispatch(state.tr.removeMark(from, to, mark));
    dialog.close();
    view.focus();
  };
  const error = dialog.querySelector('p')!;
  error.textContent = '';
  dialog.querySelector('form')!.onsubmit = (event) => {
    event.preventDefault();
    const href = url.value.trim();
    if (!text.value.trim() || !safeLink(href)) {
      error.textContent =
        'Enter link text and an address starting with https://, http://, / or #.';
      return;
    }
    const tr = state.tr;
    if (original === text.value && from !== to) {
      tr.removeMark(from, to, mark).addMark(from, to, mark.create({ href }));
    } else {
      tr.replaceWith(
        from,
        to,
        schema.text(text.value, [mark.create({ href })]),
      );
    }
    view.dispatch(tr.scrollIntoView());
    dialog.close();
    view.focus();
  };
  dialog.showModal();
  if (original) url.focus();
}

async function convert(file: File) {
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw new Error('Choose a JPEG, PNG or WebP up to 12 MB.');
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL('image/webp', 0.82);
  if (!data.startsWith('data:image/webp;') || data.length > 2_090_000)
    throw new Error(
      'Choose a smaller photo or use a browser that supports WebP export.',
    );
  return data.split(',')[1];
}

function photoDialog(insert: (src: string, alt: string) => void) {
  const dialog = byId<HTMLDialogElement>('photo-dialog');
  const photoForm = dialog.querySelector('form')!;
  const error = dialog.querySelector<HTMLElement>('[role=alert]')!;
  const submit = photoForm.querySelector<HTMLButtonElement>('[type=submit]')!;
  photoForm.reset();
  error.textContent = '';
  photoForm.onsubmit = async (event) => {
    event.preventDefault();
    const file = input('photo').files?.[0];
    const description = input('alt').value.trim();
    if (!file || !description) {
      error.textContent = 'Select a photo and add a description.';
      return;
    }
    submit.disabled = true;
    submit.textContent = 'Uploading…';
    try {
      const image = await api<{ src: string }>('image', {
        webp: await convert(file),
      });
      if (dialog.open) {
        insert(image.src, description);
        dialog.close();
      }
    } catch (e) {
      error.textContent = e instanceof Error ? e.message : 'Upload failed.';
    } finally {
      submit.disabled = false;
      submit.textContent = 'Add photo';
    }
  };
  dialog.showModal();
}

function showCover(src: string, description: string) {
  cover = src;
  alt = description;
  const img = byId<HTMLImageElement>('cover-image');
  if (src) img.src = src;
  else img.removeAttribute('src');
  img.hidden = !src;
  img.alt = alt;
  byId('remove-cover').hidden = !cover;
}
function collect(): Content {
  const field = (id: string) => input(id)?.value.trim() || '';
  const heading = field('heading');
  return {
    path: path || '/guides/' + field('slug') + '/',
    revision,
    heading,
    title: field('title') || heading + ' | RC General Contracting',
    description: field('description') || field('intro').slice(0, 240),
    intro: field('intro'),
    topic: field('topic'),
    date: field('date') || new Date().toISOString().slice(0, 10),
    cover,
    alt,
    sections: Object.fromEntries(
      [...views].map(([key, v]) => [key, v.state.doc.toJSON()]),
    ),
  };
}

async function save(action: string) {
  if (!form.reportValidity()) return;
  const preview = action === 'preview';
  const popup = preview ? window.open('about:blank', '_blank') : null;
  if (popup) popup.opener = null;
  byId('error').textContent = '';
  buttons.forEach((b) => (b.disabled = true));
  form.inert = true;
  try {
    if (!preview || !path || root.dataset.dirty) {
      status.textContent =
        action === 'publish' ? 'Publishing…' : 'Saving draft…';
      const result = await api<Summary>(
        action === 'publish' ? 'publish' : 'draft',
        { data: collect(), create: !path },
      );
      path = result.path;
      revision = result.revision;
      historyReplace();
      if (guide) showAddress();
      notify(action === 'publish' ? 'Published. ' : 'Draft saved. ');
      const link = document.createElement('a');
      link.href = path + (action === 'publish' ? '' : '?preview=1');
      link.textContent =
        action === 'publish' ? 'View live page' : 'View private preview';
      link.target = '_blank';
      link.rel = 'noopener';
      status.appendChild(link);
    }
    if (preview) {
      if (popup) popup.location.replace(path + '?preview=1');
      else location.assign(path + '?preview=1');
    }
  } catch (error) {
    popup?.close();
    status.textContent = 'Changes were not saved.';
    fail(error);
  } finally {
    form.inert = false;
    buttons.forEach((b) => (b.disabled = false));
  }
}
function showAddress() {
  const locked = !!path;
  input('slug').readOnly = locked;
  input('slug').parentElement!.hidden = locked;
  byId('address-hint').hidden = locked;
  const saved = byId('saved-path');
  saved.hidden = !locked;
  saved.textContent = path;
}
function historyReplace() {
  window.history.replaceState(
    null,
    '',
    '/admin/?edit=' + encodeURIComponent(path),
  );
  if (guide) root.querySelector('h1')!.textContent = 'Edit article';
}

export async function openEditor() {
  const current = path
    ? await api<Content | null>('read?path=' + encodeURIComponent(path))
    : null;
  let page: Document | undefined;
  if (!current && path) {
    const response = await fetch(path, { cache: 'no-store' });
    if (!response.ok) throw new Error('This page was not found.');
    page = new DOMParser().parseFromString(await response.text(), 'text/html');
  }
  const read = (selector: string) =>
    page?.querySelector(selector)?.textContent?.trim() || '';
  input('heading').value = current?.heading ?? read('main h1');
  input('title').value = current?.title ?? read('title');
  input('description').value =
    current?.description ??
    page?.querySelector<HTMLMetaElement>('meta[name=description]')?.content ??
    '';
  revision = current?.revision ?? 0;
  if (guide) {
    input('topic').value =
      current?.topic ??
      (path ? read('.breadcrumb [aria-current]') : 'Project planning');
    input('intro').value = current?.intro ?? read('[data-guide-intro]');
    input('date').value =
      current?.date ??
      page?.querySelector('time')?.getAttribute('datetime') ??
      new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' }).format(
        new Date(),
      );
    input('slug').value = path.split('/')[2] || '';
    showAddress();
    let custom = !!path;
    input('slug').oninput = () => {
      custom = true;
    };
    input('heading').oninput = () => {
      if (!custom && !path)
        input('slug').value = input('heading')
          .value.toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .slice(0, 100)
          .replace(/^-|-$/g, '');
    };
    showCover(current?.cover ?? '', current?.alt ?? '');
    byId('cover').onclick = () =>
      photoDialog((src, alt) => {
        showCover(src, alt);
        changed();
      });
    byId('remove-cover').onclick = () => {
      showCover('', '');
      changed();
    };
    section(
      'Article',
      current?.sections.Article ??
        page?.querySelector('.prose') ??
        document.createElement('div'),
    );
  } else if (current) {
    for (const [key, value] of Object.entries(current.sections))
      section(key, value);
  } else {
    page?.querySelectorAll<HTMLElement>('[data-copy]').forEach((el) => {
      const wrapper = document.createElement('div');
      wrapper.appendChild(el.cloneNode(true));
      section(el.dataset.copy!, wrapper);
    });
  }
  form.onsubmit = (event) => event.preventDefault();
  form.oninput = changed;
  for (const close of document.querySelectorAll<HTMLButtonElement>(
    '[data-close]',
  ))
    close.onclick = () => close.closest('dialog')!.close();
  for (const button of buttons) {
    button.disabled = false;
    button.onclick = () => save(button.dataset.action!);
  }
  form.hidden = false;
  notify(
    !path
      ? 'New draft'
      : current
        ? 'Latest saved version'
        : 'Published version',
  );
  window.onbeforeunload = (event) => {
    if (root.dataset.dirty) event.preventDefault();
  };
}
