// Feature 005 (FR-005): absolute links the app builds by hand (share links). Next's <Link> and
// router add the base path themselves; anything built from window.location must go through here.

export interface SiteOptions {
  origin: string;
  /** '' for a normal server build; '/Monster-Hunter-Loadout-Manager' on GitHub Pages. */
  basePath: string;
  /** The static Pages build serves every page as `<path>/index.html`, so links end in '/'. */
  trailingSlash: boolean;
}

/** The current site's settings, from the build (see next.config.mjs) and the browser. */
export function currentSite(): SiteOptions {
  return {
    origin: typeof window === 'undefined' ? '' : window.location.origin,
    basePath: process.env.SITE_BASE_PATH ?? '',
    trailingSlash: process.env.SITE_TRAILING_SLASH === '1',
  };
}

/** Absolute URL for a site-relative `path` (e.g. '/build') plus an optional search string. */
export function appUrl(path: string, search = '', site: SiteOptions = currentSite()): string {
  if (!path.startsWith('/')) throw new Error(`appUrl needs a site-relative path, got "${path}"`);
  const base = site.basePath.replace(/\/+$/, '');
  let p = path;
  if (site.trailingSlash && !p.endsWith('/')) p += '/';
  const q = search === '' ? '' : search.startsWith('?') ? search : `?${search}`;
  return `${site.origin}${base}${p}${q}`;
}
