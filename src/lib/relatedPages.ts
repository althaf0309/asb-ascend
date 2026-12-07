/**
 * Related links that share themselves out evenly: starts after the page's own
 * position and wraps round, so every page in a group gets the same number of
 * inbound links. Mirrors backend/src/relatedPages.js.
 */
export const relatedPages = <T extends { slug: string }>(pages: T[], page: { slug: string }, matches: (item: T) => boolean, count = 8): T[] => {
  const index = pages.findIndex((item) => item.slug === page.slug);
  const ring = [...pages.slice(index + 1), ...pages.slice(0, Math.max(index, 0))];
  // Two slots always go to the next pages, so a one-page town is linked as well.
  const close = ring.filter(matches).slice(0, count - 2);
  const fill = ring.filter((item) => !close.includes(item)).slice(0, count - close.length);
  return [...close, ...fill];
};
