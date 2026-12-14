// Built-in guides supply the layout even when all dashboard content is still private.
export const builtIn = Object.keys(
  import.meta.glob('/src/content/guides/*.md', { query: '?raw' }),
).map((file) => '/guides/' + file.split('/').pop()!.slice(0, -3) + '/');
