import copy from '../content/site.json' with { type: 'json' };
export const site = copy;
const list = new Intl.ListFormat('en-CA', { type: 'conjunction' });
export const areaGroups = site.areas.groups.map((group) => ({
  ...group,
  heading: group.includes
    ? `${list.format(group.places)}, including ${list.format(group.includes)}`
    : list.format(group.places),
}));
export const serviceAreas = areaGroups.flatMap(({ places, includes }) => [
  ...places,
  ...(includes ?? []),
]);
export const siteUrl =
  import.meta.env.PUBLIC_SITE_URL || 'http://localhost:4325';
export const publicSiteReady = import.meta.env.PUBLIC_INDEXABLE === true;
