// parts.tsx fills this slot when it loads. The shell only calls it, so a page that shows no part never loads the list.
let preload: (slug: string) => void = () => {};

export function setPreloadPart(load: (slug: string) => void) {
  preload = load;
}

/** Starts loading a part's demo, on a page that already holds the list of parts. Elsewhere it does nothing. */
export function preloadPart(slug: string) {
  preload(slug);
}
