import { z } from 'astro/zod';
import type { Node } from 'prosemirror-model';
import { schema, safeLink, mediaPattern } from './schema';
import { RequestError } from '../lib/http';

export const pages = [
  '/',
  '/services/',
  '/service-areas/',
  '/guides/',
  '/contact/',
];
export const guidePath = /^\/guides\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/;
export function isPage(path: string) {
  return pages.includes(path) || (path.length <= 110 && guidePath.test(path));
}
const text = (n: number) => z.string().trim().max(n);
const input = z.object({
  path: text(110).refine(isPage),
  revision: z.number().int().nonnegative(),
  heading: text(150).min(1),
  title: text(180).min(1),
  description: text(240),
  intro: text(600),
  topic: text(65),
  date: z.iso.date(),
  cover: z.union([z.literal(''), z.string().regex(mediaPattern)]),
  alt: text(250),
  sections: z.record(z.string().max(130), z.record(z.string(), z.unknown())),
});
export type Content = z.infer<typeof input>;
export type Summary = Omit<Content, 'sections'> & {
  updated: string;
  draft: boolean;
  published: boolean;
};
export type Compiled = {
  data: Content;
  html: Record<string, string>;
  headings: { id: string; text: string }[];
  images: string[];
};

export const escape = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const tags: Record<string, string> = {
  paragraph: 'p',
  bullet_list: 'ul',
  ordered_list: 'ol',
  list_item: 'li',
  row: 'tr',
  table: 'table',
  caption: 'caption',
  thead: 'thead',
  tbody: 'tbody',
  th: 'th',
  td: 'td',
};
function invalid(message: string): never {
  throw new RequestError(400, message);
}

// Only emit known elements and attributes from a checked editor document.
export function compile(raw: unknown, publish: boolean): Compiled {
  const parsed = input.safeParse(raw);
  if (!parsed.success)
    invalid('Check the title, page address and field lengths.');
  const data = parsed.data;
  const guide = guidePath.test(data.path);
  const headings: Compiled['headings'] = [];
  const images = new Set<string>();
  const ids = new Set<string>();
  const image = (src: string, alt: string) => {
    if (
      typeof src !== 'string' ||
      !mediaPattern.test(src) ||
      typeof alt !== 'string' ||
      alt.length > 250 ||
      !alt.trim()
    )
      invalid('Add a description to every image.');
    images.add(src);
    if (images.size > 25) invalid('Use at most 25 images per page.');
  };
  if (data.cover) image(data.cover, data.alt);
  if (guide && !data.sections.Article) invalid('Add an article body.');
  if (guide && publish && (!data.description || !data.intro || !data.topic))
    invalid(
      'Add a topic, introduction and search description before publishing.',
    );
  const html: Record<string, string> = Object.create(null);
  const render = (n: Node, depth = 0): string => {
    if (depth > 20) invalid('Too many nested lists.');
    if (n.isText) {
      let value = escape(n.text!);
      for (const mark of n.marks) {
        if (mark.type.name === 'link') {
          if (!safeLink(mark.attrs.href))
            invalid('Enter a valid website or local link.');
          value = `<a href="${escape(mark.attrs.href)}">${value}</a>`;
        } else if (mark.type.name === 'strong')
          value = `<strong>${value}</strong>`;
        else if (mark.type.name === 'em') value = `<em>${value}</em>`;
      }
      return value;
    }
    const key = n.type.name;
    if (key === 'hard_break') return '<br>';
    if (key === 'image') {
      image(n.attrs.src, n.attrs.alt);
      return `<img class="content-photo" loading="lazy" src="${escape(n.attrs.src)}" alt="${escape(n.attrs.alt)}">`;
    }
    let body = '';
    n.forEach((child) => {
      body += render(child, depth + 1);
    });
    if (key === 'doc') return body;
    if (key === 'heading') {
      const level = n.attrs.level === 3 ? 3 : 2;
      const seed =
        typeof n.attrs.id === 'string' && /^[a-z0-9-]{1,100}$/.test(n.attrs.id)
          ? n.attrs.id
          : 'section-' +
            n.textContent
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .slice(0, 80);
      let id = seed;
      for (let i = 2; ids.has(id); i++) id = seed + '-' + i;
      ids.add(id);
      if (level === 2 && n.textContent.trim())
        headings.push({ id, text: n.textContent });
      return `<h${level} id="${id}">${body}</h${level}>`;
    }
    const tag = tags[key];
    if (!tag) invalid('Unsupported formatting.');
    const scope = n.attrs.scope;
    const attr =
      key === 'th' && (scope === 'row' || scope === 'col')
        ? ` scope="${scope}"`
        : '';
    return `<${tag}${attr}>${body}</${tag}>`;
  };
  for (const [field, source] of Object.entries(data.sections)) {
    try {
      const doc = schema.nodeFromJSON(source);
      if (doc.type !== schema.topNodeType) invalid('Invalid content.');
      doc.check();
      if (publish && field === 'Article' && !doc.textContent.trim())
        invalid('Write the article before publishing.');
      html[field] = render(doc);
      data.sections[field] = doc.toJSON();
    } catch (error) {
      if (error instanceof RequestError) throw error;
      invalid('Please check the text and formatting in this section.');
    }
  }
  return { data, html, headings, images: [...images] };
}
