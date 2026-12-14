import { Schema, type NodeSpec } from 'prosemirror-model';
import { addListNodes } from 'prosemirror-schema-list';

export const mediaPattern = /^\/media\/[a-f0-9-]{36}\.webp$/;
export function safeLink(url: string) {
  if (
    typeof url !== 'string' ||
    !url ||
    url.length > 2048 ||
    /[\s\\\p{Cc}]/u.test(url)
  )
    return false;
  if (/^(?:\/(?!\/)|#)/.test(url)) return true;
  try {
    return /^https?:\/\//i.test(url) && !!new URL(url).hostname;
  } catch {
    return false;
  }
}

function tag(name: string, content: string, group?: string): NodeSpec {
  return { content, group, parseDOM: [{ tag: name }], toDOM: () => [name, 0] };
}
function cell(name: string): NodeSpec {
  return {
    ...tag(name, 'inline*'),
    attrs: { scope: { default: null } },
    parseDOM: [
      { tag: name, getAttrs: (el) => ({ scope: el.getAttribute('scope') }) },
    ],
    toDOM: (node) => [name, { scope: node.attrs.scope }, 0],
  };
}
const base = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: tag('p', 'inline*', 'block'),
    heading: {
      content: 'inline*',
      group: 'block',
      defining: true,
      attrs: { level: { default: 2 }, id: { default: null } },
      parseDOM: [2, 3].map((level) => ({
        tag: 'h' + level,
        getAttrs: (el: HTMLElement) => ({ level, id: el.id || null }),
      })),
      toDOM: (n) => ['h' + n.attrs.level, 0],
    },
    table: {
      ...tag('table', 'caption? thead? tbody', 'block'),
      isolating: true,
    },
    caption: tag('caption', 'inline*'),
    thead: tag('thead', 'row+'),
    tbody: tag('tbody', 'row+'),
    row: tag('tr', '(th | td)+'),
    th: cell('th'),
    td: cell('td'),
    text: { group: 'inline' },
    hard_break: {
      inline: true,
      group: 'inline',
      selectable: false,
      parseDOM: [{ tag: 'br' }],
      toDOM: () => ['br'],
    },
    image: {
      group: 'block',
      draggable: true,
      attrs: { src: {}, alt: {} },
      parseDOM: [
        {
          tag: 'img',
          getAttrs: (el) => {
            const src = el.getAttribute('src') || '';
            return mediaPattern.test(src)
              ? { src, alt: el.getAttribute('alt') || '' }
              : false;
          },
        },
      ],
      toDOM: (n) => ['img', { src: n.attrs.src, alt: n.attrs.alt }],
    },
  },
  marks: {
    strong: {
      parseDOM: [{ tag: 'strong' }, { tag: 'b' }],
      toDOM: () => ['strong', 0],
    },
    em: { parseDOM: [{ tag: 'em' }, { tag: 'i' }], toDOM: () => ['em', 0] },
    link: {
      attrs: { href: {} },
      inclusive: false,
      parseDOM: [
        {
          tag: 'a[href]',
          getAttrs: (el) => {
            const href = el.getAttribute('href') || '';
            return safeLink(href) ? { href } : false;
          },
        },
      ],
      toDOM: (n) => ['a', { href: n.attrs.href }, 0],
    },
  },
});
export const schema = new Schema({
  nodes: addListNodes(base.spec.nodes, 'paragraph block*', 'block'),
  marks: base.spec.marks,
});
